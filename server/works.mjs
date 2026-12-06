// Inventions: drafts, versions with fingerprints and certificate numbers, publishing, pictures, help requests, deletion.
import { createHash, randomUUID } from 'node:crypto';
import { validateWork, cleanWork, openPart } from '../shared/model.js';
import { canonical, certificateNumber } from '../shared/fingerprint.js';
import { fail, require, readBody, readJson, status } from './http.mjs';

export const pictureLimit = 400 * 1024;
const pictureTypes = {
  'image/jpeg': bytes => bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF,
  'image/webp': bytes => bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP'
};
const sha = value => createHash('sha256').update(value).digest('hex');
const now = () => new Date().toISOString();

export function works(ctx) {
  const { db, people } = ctx;

  const student = user => { people.signedIn(user); require(user.role === 'student', 403, 'forbidden'); return user; };
  const mine = (user, id) => {
    const row = db.get("SELECT * FROM works WHERE id = ? AND author = ? AND status <> 'deleted'", id, user.id);
    require(row, 404, 'missing');
    return row;
  };
  // May this signed-in person see published works at all? (pending teachers may not)
  const member = user => user && (user.role === 'student' || user.status === 'approved');

  // 'author' | 'open' | null — what this person may see of the work.
  function access(user, row) {
    if (!row || row.status === 'deleted' || !user) return null;
    if (row.author === user.id) return 'author';
    if (!member(user)) return null;
    const published = row.status === 'published';
    if (user.role === 'admin') return published ? 'open' : null;
    if (user.role === 'teacher') {
      const own = db.get('SELECT 1 FROM classes WHERE id = ? AND teacher = ?', row.class, user.id);
      if (own && (published || row.help)) return 'open';
    }
    return published && !row.hidden ? 'open' : null;
  }
  ctx.access = access;
  ctx.member = member;

  // The picture of a work with a face is open only to the author, the class teacher and the admin until approved.
  const ownTeacher = (user, row) => user?.role === 'teacher' && !!db.get('SELECT 1 FROM classes WHERE id = ? AND teacher = ?', row.class, user.id);
  function pictureOpen(user, row) {
    if (row.picture_state === 'clear' || row.picture_state === 'approved') return true;
    if (!user) return false;
    return row.author === user.id || user.role === 'admin' || ownTeacher(user, row);
  }
  ctx.pictureOpen = pictureOpen;

  function visible(user, id) {
    people.signedIn(user);
    const row = db.get('SELECT * FROM works WHERE id = ?', id);
    const level = access(user, row);
    require(level, 404, 'missing');
    return { row, level };
  }

  function addVersion(row, data) {
    const version = row.version + 1;
    const savedAt = now();
    const fingerprint = sha(canonical({ work: data, version, savedAt }));
    let certificate;
    do certificate = certificateNumber(); while (db.get('SELECT 1 FROM versions WHERE certificate = ?', certificate));
    db.run('INSERT INTO versions (work, version, saved_at, data, fingerprint, certificate) VALUES (?, ?, ?, ?, ?, ?)',
      row.id, version, savedAt, JSON.stringify(data), fingerprint, certificate);
    db.run('UPDATE works SET version = ?, data = ?, updated = ? WHERE id = ?', version, JSON.stringify(data), savedAt, row.id);
    return { id: row.id, version, fingerprint, certificate, savedAt };
  }

  function checkParents(user, row, parents, seq) {
    const old = new Set(row ? JSON.parse(row.data).parents : []);
    for (const id of parents) {
      if (old.has(id)) continue;
      const parent = db.get('SELECT * FROM works WHERE id = ?', id);
      const ok = parent && parent.id !== row?.id && parent.status !== 'deleted' && parent.seq < seq
        && (parent.author === user.id || (parent.status === 'published' && !parent.hidden));
      require(ok, 400, 'invalidParent');
    }
    return [...new Set([...old, ...parents])];
  }

  const latest = id => db.get('SELECT certificate, fingerprint, saved_at AS savedAt FROM versions WHERE work = ? ORDER BY version DESC LIMIT 1', id);

  function view(row, level, user) {
    const data = JSON.parse(row.data);
    const who = db.get('SELECT s.nickname, c.school, c.name AS className FROM students s JOIN classes c ON c.id = s.class WHERE s.id = ?', row.author);
    const result = { id: row.id, status: row.status, help: !!row.help, hidden: !!row.hidden, version: row.version,
      created: row.created, updated: row.updated, mine: level === 'author',
      author: { nickname: who.nickname, school: who.school, className: who.className },
      work: level === 'author' ? data : openPart(data), certificate: latest(row.id).certificate };
    if (row.picture_sha && !pictureOpen(user, row)) result.work = { ...result.work, picture: null };
    else if (row.picture_sha && row.picture_state !== 'clear' && (level === 'author' || user.role === 'admin' || ownTeacher(user, row)))
      result.pictureState = row.picture_state;
    if (level === 'author') {
      result.versions = db.all('SELECT version, saved_at AS savedAt, fingerprint, certificate FROM versions WHERE work = ? ORDER BY version DESC', row.id);
      result.consent = !!db.get('SELECT consent FROM students WHERE id = ?', row.author).consent;
    }
    return result;
  }

  // Keeps only area and properties (for the research export); everything the child wrote or drew is removed.
  function deleteWork(id) {
    const data = JSON.parse(db.get('SELECT data FROM works WHERE id = ?', id).data);
    db.run('UPDATE works SET facts = ? WHERE id = ?', JSON.stringify({ area: data.area, properties: data.properties }), id);
    db.run("UPDATE works SET status = 'deleted', data = NULL, picture = NULL, picture_type = NULL, picture_sha = NULL, help = 0 WHERE id = ?", id);
    db.run('UPDATE versions SET data = NULL WHERE work = ?', id);
    db.run('DELETE FROM notifications WHERE work = ? OR review IN (SELECT id FROM reviews WHERE work = ?)', id, id);
    db.run('UPDATE reports SET review = NULL WHERE review IN (SELECT id FROM reviews WHERE work = ?)', id);
    db.run('DELETE FROM reviews WHERE work = ?', id);
  }

  ctx.deleteStudent = (req, res, user) => {
    db.transaction(() => {
      for (const { id } of db.all("SELECT id FROM works WHERE author = ? AND status <> 'deleted'", user.id)) deleteWork(id);
      db.run('DELETE FROM notifications WHERE account = ? OR review IN (SELECT id FROM reviews WHERE author = ?)', user.id, user.id);
      db.run('UPDATE reports SET review = NULL WHERE review IN (SELECT id FROM reviews WHERE author = ?)', user.id);
      db.run('DELETE FROM reviews WHERE author = ?', user.id);
      db.run('UPDATE students SET nickname = NULL, nickname_key = NULL WHERE id = ?', user.id);
      db.run("UPDATE accounts SET status = 'deleted', password = '' WHERE id = ?", user.id);
      db.run('DELETE FROM sessions WHERE account = ?', user.id);
    });
    people.endSession(req, res);
    return {};
  };

  const routes = [
    ['GET', '/api/works/mine', ({ user }) => {
      student(user);
      return db.all("SELECT id, status, help, hidden, data, picture_sha, picture_state, updated FROM works WHERE author = ? AND status <> 'deleted' ORDER BY updated DESC", user.id)
        .map(row => ({ id: row.id, status: row.status, help: !!row.help, hidden: !!row.hidden, title: JSON.parse(row.data).title,
          hasPicture: !!row.picture_sha, pictureState: row.picture_state, updated: row.updated, certificate: latest(row.id).certificate }));
    }],

    ['POST', '/api/works', async ({ req, user }) => {
      student(user);
      const body = await readJson(req);
      const work = body.work;
      const errors = validateWork(work, { publish: false });
      require(!errors.length, 400, errors[0]);
      return db.transaction(() => {
        let row = null;
        if (body.id) {
          row = mine(user, String(body.id));
          require(row.version === body.version, 409, 'stale');
        }
        const seq = row ? row.seq : db.next('work');
        const parents = checkParents(user, row, work.parents ?? [], seq);
        const data = cleanWork({ ...work, parents, picture: row?.picture_sha ?? null });
        if (row?.status === 'published') {
          const problems = validateWork(data, { publish: true });
          require(!problems.length, 400, problems[0]);
        }
        if (!row) {
          const id = randomUUID();
          const created = now();
          db.run("INSERT INTO works (id, author, class, status, version, seq, data, created, updated) VALUES (?, ?, ?, 'draft', 0, ?, '{}', ?, ?)",
            id, user.id, user.classId, seq, created, created);
          row = db.get('SELECT * FROM works WHERE id = ?', id);
        }
        db.run('DELETE FROM lineage WHERE child = ?', row.id);
        for (const parent of parents) db.run('INSERT INTO lineage (child, parent) VALUES (?, ?)', row.id, parent);
        const saved = addVersion(row, data);
        return body.id ? saved : status(201, saved);
      });
    }],

    ['GET', '/api/works/:id', ({ user, params }) => {
      const { row, level } = visible(user, params.id);
      return view(row, level, user);
    }],

    ['POST', '/api/works/:id/picture', async ({ req, user, params }) => {
      student(user);
      mine(user, params.id);
      const type = (req.headers['content-type'] || '').split(';')[0].trim();
      require(pictureTypes[type], 400, 'pictureInvalid');
      const bytes = await readBody(req, pictureLimit);
      require(bytes.length > 12 && pictureTypes[type](bytes), 400, 'pictureInvalid');
      return db.transaction(() => {
        const row = mine(user, params.id);
        const hash = sha(bytes);
        // The browser looked for a face before upload (web/face.js) and says so in X-Face.
        const state = req.headers['x-face'] === '1' ? 'face' : 'clear';
        db.run('UPDATE works SET picture = ?, picture_type = ?, picture_sha = ?, picture_state = ?, picture_at = ? WHERE id = ?',
          bytes, type, hash, state, now(), row.id);
        return addVersion(row, { ...JSON.parse(row.data), picture: hash });
      });
    }],

    ['GET', '/api/works/:id/picture', ({ res, user, params }) => {
      const { row } = visible(user, params.id);
      require(row.picture && pictureOpen(user, row), 404, 'missing');
      res.writeHead(200, { 'Content-Type': row.picture_type, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'" });
      res.end(Buffer.from(row.picture));
    }],

    // The teacher's queue: published works of their classes whose picture has a face (the admin: all classes).
    ['GET', '/api/faces', ({ user }) => {
      people.teacherOnly(user);
      return db.all(`SELECT w.id, w.data, w.picture_sha, w.picture_at, s.nickname, c.name AS className
          FROM works w JOIN students s ON s.id = w.author JOIN classes c ON c.id = w.class
          WHERE w.picture_state = 'face' AND w.status = 'published' AND w.picture_sha IS NOT NULL AND (? = 'admin' OR c.teacher = ?)
          ORDER BY w.picture_at`, user.role, user.id)
        .map(row => ({ id: row.id, title: JSON.parse(row.data).title, nickname: row.nickname, className: row.className,
          picture: row.picture_sha, at: row.picture_at }));
    }],

    ['POST', '/api/faces/:id', async ({ req, user, params }) => {
      people.teacherOnly(user);
      const body = await readJson(req);
      const row = db.get("SELECT * FROM works WHERE id = ? AND status <> 'deleted' AND picture_state IN ('face', 'approved', 'rejected')", params.id);
      require(row && (user.role === 'admin' || ownTeacher(user, row)), 404, 'missing');
      db.run('UPDATE works SET picture_state = ? WHERE id = ?', body.approve ? 'approved' : 'rejected', row.id);
      return {};
    }],

    ['POST', '/api/works/:id/publish', ({ user, params }) => {
      student(user);
      const row = mine(user, params.id);
      require(db.get('SELECT consent FROM students WHERE id = ?', user.id).consent, 403, 'consentMissing');
      const problems = validateWork(JSON.parse(row.data), { publish: true });
      require(!problems.length, 400, problems[0]);
      db.run("UPDATE works SET status = 'published', updated = ? WHERE id = ?", now(), row.id);
      return {};
    }],

    ['POST', '/api/works/:id/unpublish', ({ user, params }) => {
      student(user);
      const row = mine(user, params.id);
      db.run("UPDATE works SET status = 'draft' WHERE id = ?", row.id);
      return {};
    }],

    ['POST', '/api/works/:id/help', async ({ req, user, params }) => {
      student(user);
      const row = mine(user, params.id);
      const body = await readJson(req);
      db.run('UPDATE works SET help = ? WHERE id = ?', body.on ? 1 : 0, row.id);
      return {};
    }],

    ['DELETE', '/api/works/:id', ({ user, params }) => {
      student(user);
      const row = mine(user, params.id);
      db.transaction(() => deleteWork(row.id));
      return {};
    }]
  ];

  return { routes, view, latest };
}
