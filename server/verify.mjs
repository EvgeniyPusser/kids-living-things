// Public check of a certificate by its number. Numbers are random, so they cannot be listed one by one.
// The title is shown only for a work that is published and not hidden (its current title, so a name the
// child removed later does not stay visible); the author always sees their own. Nickname and school only
// to signed-in members, and only for published works.
import { require } from './http.mjs';

export function verify(ctx) {
  const { db, limits } = ctx;
  const routes = [
    ['GET', '/api/verify/:number', ({ req, user, params }) => {
      const key = 'verify:' + req.socket.remoteAddress;
      require(!limits.over(key, 60, 60 * 1000), 429, 'rate');
      limits.record(key);
      const row = db.get(`SELECT v.certificate, v.saved_at, v.fingerprint, v.data AS versionData, w.data AS workData, w.status, w.hidden,
          w.author, s.nickname, c.school
        FROM versions v JOIN works w ON w.id = v.work JOIN students s ON s.id = w.author JOIN classes c ON c.id = w.class
        WHERE v.certificate = ?`, params.number.toUpperCase());
      require(row, 404, 'missing');
      const result = { number: row.certificate, savedAt: row.saved_at, fingerprint: row.fingerprint, state: 'private', title: null };
      if (row.status === 'deleted') return { ...result, state: 'removed' };
      if (user && row.author === user.id) return { ...result, state: 'ok', title: JSON.parse(row.versionData).title, nickname: row.nickname, school: row.school };
      if (row.status === 'published' && !row.hidden) {
        Object.assign(result, { state: 'ok', title: JSON.parse(row.workData).title });
        if (ctx.member(user)) Object.assign(result, { nickname: row.nickname, school: row.school });
      }
      return result;
    }]
  ];
  return { routes };
}
