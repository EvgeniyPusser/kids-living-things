// Gallery, lineage ("grew from"), public reviews, notifications, complaints, admin moderation, research export.
import { randomUUID } from 'node:crypto';
import { portalProperty } from '../shared/model.js';
import { require, readJson, status, text } from './http.mjs';

const pageSize = 24;
const reasons = ['rude', 'personal', 'copied', 'other'];
const now = () => new Date().toISOString();

export function gallery(ctx) {
  const { db, people, limits } = ctx;

  function member(user) {
    people.signedIn(user);
    require(ctx.member(user), 403, 'teacherPending');
    return user;
  }
  function visible(user, id) {
    member(user);
    const row = db.get('SELECT * FROM works WHERE id = ?', id);
    const level = ctx.access(user, row);
    require(level, 404, 'missing');
    return { row, level };
  }
  const nickname = id => db.get('SELECT nickname FROM students WHERE id = ?', id)?.nickname ?? null;

  function node(user, row) {
    if (row.status === 'deleted') return { id: row.id, state: 'deleted' };
    if (!ctx.access(user, row)) return { id: row.id, state: 'hidden' };
    return { id: row.id, title: JSON.parse(row.data).title, nickname: nickname(row.author) };
  }

  function notify(account, kind, work, review) {
    db.run('INSERT INTO notifications (id, account, kind, work, review, created) VALUES (?, ?, ?, ?, ?, ?)', randomUUID(), account, kind, work, review, now());
  }

  function reviewTarget(user, id) {
    const { row, level } = visible(user, id);
    // Adults outside the child's class do not write to children: a teacher reviews only own-class works.
    if (user.role === 'teacher') require(db.get('SELECT 1 FROM classes WHERE id = ? AND teacher = ?', row.class, user.id), 403, 'forbidden');
    const teacherHelp = row.help && user.role === 'teacher' && level === 'open';
    require(row.status === 'published' || teacherHelp, 404, 'missing');
    return row;
  }

  const admin = user => people.adminOnly(user);

  const routes = [
    ['GET', '/api/gallery', ({ user, url }) => {
      member(user);
      const p = url.searchParams;
      const page = Math.max(1, Number.parseInt(p.get('page'), 10) || 1);
      const where = ["w.status = 'published'", 'w.hidden = 0'];
      const args = [];
      if (p.get('area')) { where.push("json_extract(w.data, '$.area') = ?"); args.push(p.get('area')); }
      if (p.get('property')) { where.push("EXISTS (SELECT 1 FROM json_each(w.data, '$.properties') WHERE value = ?)"); args.push(p.get('property')); }
      const q = text(p.get('q')).toLowerCase().slice(0, 100);
      if (q) {
        where.push("(lower(json_extract(w.data, '$.title')) LIKE ? ESCAPE '\\' OR lower(json_extract(w.data, '$.idea')) LIKE ? ESCAPE '\\')");
        const like = '%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%';
        args.push(like, like);
      }
      const rows = db.all(`SELECT w.id, w.data, w.picture_sha, w.picture_state, w.author, w.class, s.nickname, c.school,
          (SELECT COUNT(*) FROM lineage l JOIN works k ON k.id = l.child WHERE l.parent = w.id AND k.status = 'published' AND k.hidden = 0) AS children
        FROM works w JOIN students s ON s.id = w.author JOIN classes c ON c.id = w.class
        WHERE ${where.join(' AND ')} ORDER BY w.updated DESC, w.seq DESC LIMIT ? OFFSET ?`, ...args, pageSize + 1, (page - 1) * pageSize);
      const items = rows.slice(0, pageSize).map(row => {
        const data = JSON.parse(row.data);
        return { id: row.id, title: data.title, idea: data.idea, area: data.area, properties: data.properties,
          nickname: row.nickname, school: row.school, hasPicture: !!row.picture_sha && ctx.pictureOpen(user, row), children: row.children };
      });
      return { items, page, more: rows.length > pageSize };
    }],

    ['GET', '/api/works/:id/lineage', ({ user, params }) => {
      const { row } = visible(user, params.id);
      const parents = db.all('SELECT w.* FROM lineage l JOIN works w ON w.id = l.parent WHERE l.child = ? ORDER BY w.seq', row.id);
      const children = db.all('SELECT w.* FROM lineage l JOIN works w ON w.id = l.child WHERE l.parent = ? ORDER BY w.seq', row.id);
      return { parents: parents.map(r => node(user, r)), children: children.map(r => node(user, r)) };
    }],

    ['GET', '/api/works/:id/reviews', ({ user, params }) => {
      const { row } = visible(user, params.id);
      return db.all(`SELECT r.id, r.text, r.created, r.author AS account, a.role, a.name, s.nickname
        FROM reviews r JOIN accounts a ON a.id = r.author LEFT JOIN students s ON s.id = r.author
        WHERE r.work = ? AND r.hidden = 0 ORDER BY r.created, r.rowid`, row.id)
        .map(r => ({ id: r.id, text: r.text, created: r.created, role: r.role, author: r.nickname ?? r.name, mine: r.account === user.id }));
    }],

    ['POST', '/api/works/:id/reviews', async ({ req, user, params }) => {
      const row = reviewTarget(user, params.id);
      const body = await readJson(req);
      const value = text(body.text);
      require(value.length >= 1 && value.length <= 1000, 400, 'reviewLength');
      const key = 'review:' + user.id;
      require(!limits.over(key, 10, 10 * 60 * 1000), 429, 'rate');
      limits.record(key);
      const id = randomUUID();
      db.run('INSERT INTO reviews (id, work, author, text, created) VALUES (?, ?, ?, ?, ?)', id, row.id, user.id, value, now());
      if (row.author !== user.id) notify(row.author, row.status === 'published' ? 'review' : 'help', row.id, id);
      return status(201, { id });
    }],

    ['DELETE', '/api/reviews/:id', ({ user, params }) => {
      people.signedIn(user);
      const review = db.get('SELECT * FROM reviews WHERE id = ?', params.id);
      require(review && (review.author === user.id || user.role === 'admin'), 404, 'missing');
      db.transaction(() => {
        db.run('DELETE FROM notifications WHERE review = ?', review.id);
        db.run('UPDATE reports SET review = NULL, resolved = 1 WHERE review = ?', review.id);
        db.run('DELETE FROM reviews WHERE id = ?', review.id);
      });
      return {};
    }],

    ['GET', '/api/notifications', ({ user }) => {
      people.signedIn(user);
      return db.all(`SELECT n.id, n.kind, n.work, n.created, n.read, w.data, r.text FROM notifications n
        LEFT JOIN works w ON w.id = n.work LEFT JOIN reviews r ON r.id = n.review
        WHERE n.account = ? AND (n.review IS NULL OR r.hidden = 0) ORDER BY n.created DESC, n.rowid DESC LIMIT 50`, user.id)
        .map(n => ({ id: n.id, kind: n.kind, work: n.work, created: n.created, read: !!n.read,
          workTitle: n.data ? JSON.parse(n.data).title : null, text: n.text ? n.text.slice(0, 200) : null }));
    }],

    ['POST', '/api/notifications/read', ({ user }) => {
      people.signedIn(user);
      db.run('UPDATE notifications SET read = 1 WHERE account = ?', user.id);
      return {};
    }],

    ['POST', '/api/reports', async ({ req, user }) => {
      member(user);
      const body = await readJson(req);
      require(reasons.includes(body.reason), 400, 'invalid');
      const note = text(body.note).slice(0, 500);
      let work = null, review = null;
      if (body.review) {
        const row = db.get('SELECT * FROM reviews WHERE id = ? AND hidden = 0', String(body.review));
        require(row, 404, 'missing');
        visible(user, row.work);
        review = row.id;
        work = row.work;
      } else {
        work = visible(user, String(body.work ?? '')).row.id;
      }
      const key = 'report:' + user.id;
      require(!limits.over(key, 20, 60 * 60 * 1000), 429, 'rate');
      limits.record(key);
      db.run('INSERT INTO reports (id, reporter, work, review, reason, note, created) VALUES (?, ?, ?, ?, ?, ?, ?)',
        randomUUID(), user.id, work, review, body.reason, note, now());
      return status(201, {});
    }],

    ['GET', '/api/admin/reports', ({ user }) => {
      admin(user);
      return db.all(`SELECT p.id, p.reason, p.note, p.created, p.work, p.review, w.data, w.status, w.hidden, r.text, r.hidden AS reviewHidden
        FROM reports p LEFT JOIN works w ON w.id = p.work LEFT JOIN reviews r ON r.id = p.review
        WHERE p.resolved = 0 ORDER BY p.created`).map(p => ({
        id: p.id, reason: p.reason, note: p.note, created: p.created,
        work: p.work ? { id: p.work, title: p.data ? JSON.parse(p.data).title : null, status: p.status, hidden: !!p.hidden } : null,
        review: p.review ? { id: p.review, text: p.text, hidden: !!p.reviewHidden } : null
      }));
    }],

    ['POST', '/api/admin/reports/:id/resolve', ({ user, params }) => {
      admin(user);
      db.run('UPDATE reports SET resolved = 1 WHERE id = ?', params.id);
      return {};
    }],

    ['POST', '/api/admin/works/:id/hide', async ({ req, user, params }) => {
      admin(user);
      const body = await readJson(req);
      const result = db.run("UPDATE works SET hidden = ? WHERE id = ? AND status <> 'deleted'", body.hidden ? 1 : 0, params.id);
      require(result.changes === 1, 404, 'missing');
      if (body.hidden) db.run('UPDATE reports SET resolved = 1 WHERE work = ? AND review IS NULL', params.id);
      return {};
    }],

    ['POST', '/api/admin/reviews/:id/hide', async ({ req, user, params }) => {
      admin(user);
      const body = await readJson(req);
      const result = db.run('UPDATE reviews SET hidden = ? WHERE id = ?', body.hidden ? 1 : 0, params.id);
      require(result.changes === 1, 404, 'missing');
      if (body.hidden) db.run('UPDATE reports SET resolved = 1 WHERE review = ?', params.id);
      return {};
    }],

    // For research on inheritance and collective memory: structure only — no names, schools, texts or pictures.
    ['GET', '/api/admin/export', ({ user }) => {
      admin(user);
      const lineage = db.all('SELECT child, parent FROM lineage');
      const exported = db.all('SELECT id, status, data, facts, created FROM works ORDER BY seq').map(row => {
        const facts = row.data ? JSON.parse(row.data) : JSON.parse(row.facts || '{}');
        const props = facts.properties ?? [];
        return {
          id: row.id, status: row.status, area: facts.area || null, properties: props,
          portalProperties: [...new Set(props.flatMap(p => portalProperty[p] ?? []))],
          created: row.created,
          versions: db.all('SELECT saved_at AS savedAt, fingerprint FROM versions WHERE work = ? ORDER BY version', row.id),
          parents: lineage.filter(l => l.child === row.id).map(l => l.parent)
        };
      });
      return { exportedAt: now(), works: exported };
    }]
  ];

  return { routes };
}
