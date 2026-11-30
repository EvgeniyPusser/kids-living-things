// Teachers, admin approval, classes with codes, students, sessions, parental consent.
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { joinCode, loginName, validNickname, nicknameKey } from '../shared/codes.js';
import { fail, require, readJson, status, text } from './http.mjs';

const hashPassword = promisify(scrypt);
const week = 7 * 24 * 60 * 60;
const failWindow = 15 * 60 * 1000;
const sha = value => createHash('sha256').update(value).digest('hex');
const now = () => new Date().toISOString();

async function protect(password) {
  const salt = randomBytes(16);
  return salt.toString('hex') + ':' + (await hashPassword(password, salt, 32)).toString('hex');
}
async function matches(password, stored) {
  const [salt, hash] = (stored || ':').split(':');
  if (!salt || !hash) return false;
  const actual = await hashPassword(password, Buffer.from(salt, 'hex'), 32);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}

function cookieToken(req) {
  const match = /(?:^|;\s*)kids_session=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return match?.[1];
}

export function accounts({ db, admins, limits }) {
  const adminSet = new Set(admins.map(e => e.trim().toLowerCase()).filter(Boolean));

  const currentUser = req => userByToken(cookieToken(req));
  function userByToken(token) {
    if (!token) return null;
    const row = db.get(`SELECT a.id, a.role, a.status, a.must_change, a.name, a.school AS teacherSchool, s.nickname, s.class AS classId,
        s.consent, c.school AS classSchool, c.name AS className
      FROM sessions x JOIN accounts a ON a.id = x.account LEFT JOIN students s ON s.id = a.id LEFT JOIN classes c ON c.id = s.class
      WHERE x.token = ? AND x.expires > ? AND a.status <> 'deleted'`, sha(token), Date.now());
    if (!row) return null;
    const user = { id: row.id, role: row.role, status: row.status };
    if (row.must_change) user.mustChange = true;
    if (row.role === 'student') Object.assign(user, { nickname: row.nickname, classId: row.classId, className: row.className, school: row.classSchool, consent: !!row.consent });
    else Object.assign(user, { name: row.name, school: row.teacherSchool });
    return user;
  }

  function startSession(res, accountId) {
    const token = randomBytes(32).toString('hex');
    db.run('DELETE FROM sessions WHERE expires < ?', Date.now());
    db.run('INSERT INTO sessions (token, account, expires) VALUES (?, ?, ?)', sha(token), accountId, Date.now() + week * 1000);
    res.setHeader('Set-Cookie', 'kids_session=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + week);
    return token;
  }
  function endSession(req, res) {
    const token = cookieToken(req);
    if (token) db.run('DELETE FROM sessions WHERE token = ?', sha(token));
    res.setHeader('Set-Cookie', 'kids_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  }
  const sessionUser = (req, res, id) => userByToken(startSession(res, id));

  function guard(req) {
    const address = req.socket.remoteAddress;
    require(!limits.over('fail:' + address, 10, failWindow), 429, 'rate');
    return () => limits.record('fail:' + address);
  }

  const signedIn = user => { require(user, 401, 'signIn'); return user; };
  const teacherOnly = user => {
    signedIn(user);
    require(user.role === 'teacher' || user.role === 'admin', 403, 'forbidden');
    require(user.status === 'approved', 403, 'teacherPending');
    return user;
  };
  const adminOnly = user => { signedIn(user); require(user.role === 'admin', 403, 'forbidden'); return user; };

  // The class of this teacher (or any class for admin); others get 404, as if it did not exist.
  function ownClass(user, id) {
    teacherOnly(user);
    const row = db.get('SELECT * FROM classes WHERE id = ?', id);
    require(row && (row.teacher === user.id || user.role === 'admin'), 404, 'missing');
    return row;
  }
  function classStudent(cls, sid) {
    const row = db.get("SELECT s.*, a.status FROM students s JOIN accounts a ON a.id = s.id WHERE s.id = ? AND s.class = ? AND a.status <> 'deleted'", sid, cls.id);
    require(row, 404, 'missing');
    return row;
  }
  const classView = row => ({ id: row.id, name: row.name, school: row.school, age: row.age, loginName: row.login_name,
    joinCode: row.join_code, joinOpen: !!row.join_open && !row.closed, closed: !!row.closed });

  function unique(column, make) {
    for (;;) { const value = make(); if (!db.get('SELECT 1 FROM classes WHERE ' + column + ' = ?', value)) return value; }
  }

  const routes = [
    ['GET', '/api/session', ({ user }) => ({ user })],

    ['POST', '/api/logout', ({ req, res }) => { endSession(req, res); return {}; }],

    ['POST', '/api/teacher/register', async ({ req, res }) => {
      const body = await readJson(req);
      const [name, school, city] = [text(body.name), text(body.school), text(body.city)];
      const email = text(body.email).toLowerCase();
      require(name && school && city && email, 400, 'fieldsRequired');
      require(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200, 400, 'emailInvalid');
      require([name, school, city].every(v => v.length <= 120), 400, 'tooLong');
      require(typeof body.password === 'string' && body.password.length >= 8 && body.password.length <= 200, 400, 'passwordShort');
      require(!db.get('SELECT 1 FROM accounts WHERE email = ?', email), 409, 'emailTaken');
      const id = randomUUID();
      const admin = adminSet.has(email);
      db.run('INSERT INTO accounts (id, role, status, email, name, school, city, password, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, admin ? 'admin' : 'teacher', admin ? 'approved' : 'pending', email, name, school, city, await protect(body.password), now());
      return status(201, { user: sessionUser(req, res, id) });
    }],

    ['POST', '/api/teacher/login', async ({ req, res }) => {
      const body = await readJson(req);
      const failed = guard(req);
      const row = db.get("SELECT * FROM accounts WHERE email = ? AND role <> 'student' AND status <> 'deleted'", text(body.email).toLowerCase());
      if (!row || typeof body.password !== 'string' || !(await matches(body.password, row.password))) { failed(); fail(401, 'wrongPassword'); }
      return { user: sessionUser(req, res, row.id) };
    }],

    ['GET', '/api/admin/teachers', ({ user, url }) => {
      adminOnly(user);
      const status = url.searchParams.get('status') || 'pending';
      return db.all("SELECT id, name, email, school, city, status, created FROM accounts WHERE role = 'teacher' AND status = ? ORDER BY created", status);
    }],

    ['POST', '/api/admin/teachers/:id/approve', ({ user, params }) => {
      adminOnly(user);
      const result = db.run("UPDATE accounts SET status = 'approved' WHERE id = ? AND role = 'teacher' AND status = 'pending'", params.id);
      require(result.changes === 1, 404, 'missing');
      return {};
    }],

    ['POST', '/api/classes', async ({ req, user }) => {
      teacherOnly(user);
      const body = await readJson(req);
      const [name, school] = [text(body.name), text(body.school)];
      require(name && school, 400, 'fieldsRequired');
      require(name.length <= 80 && school.length <= 120, 400, 'tooLong');
      require(['teen', 'young'].includes(body.age), 400, 'invalid');
      const id = randomUUID();
      db.run('INSERT INTO classes (id, teacher, name, school, age, login_name, join_code, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, user.id, name, school, body.age, unique('login_name', loginName), unique('join_code', joinCode), now());
      return status(201, classView(db.get('SELECT * FROM classes WHERE id = ?', id)));
    }],

    ['GET', '/api/classes', ({ user }) => {
      teacherOnly(user);
      return db.all('SELECT * FROM classes WHERE teacher = ? ORDER BY closed, created', user.id).map(classView);
    }],

    ['GET', '/api/classes/:id', ({ user, params }) => classView(ownClass(user, params.id))],

    ['POST', '/api/classes/:id/code', ({ user, params }) => {
      const cls = ownClass(user, params.id);
      require(!cls.closed, 409, 'classClosed');
      db.run('UPDATE classes SET join_code = ? WHERE id = ?', unique('join_code', joinCode), cls.id);
      return classView(db.get('SELECT * FROM classes WHERE id = ?', cls.id));
    }],

    ['POST', '/api/classes/:id/join', async ({ req, user, params }) => {
      const cls = ownClass(user, params.id);
      const body = await readJson(req);
      require(!cls.closed, 409, 'classClosed');
      db.run('UPDATE classes SET join_open = ? WHERE id = ?', body.open ? 1 : 0, cls.id);
      return classView(db.get('SELECT * FROM classes WHERE id = ?', cls.id));
    }],

    ['POST', '/api/classes/:id/close', ({ user, params }) => {
      const cls = ownClass(user, params.id);
      db.run('UPDATE classes SET closed = 1, join_open = 0 WHERE id = ?', cls.id);
      return {};
    }],

    ['GET', '/api/classes/:id/students', ({ user, params }) => {
      const cls = ownClass(user, params.id);
      return db.all(`SELECT s.id, s.nickname, s.consent,
          (SELECT COUNT(*) FROM works w WHERE w.author = s.id AND w.status = 'published') AS published,
          (SELECT COUNT(*) FROM works w WHERE w.author = s.id AND w.status <> 'deleted' AND w.help = 1) AS helpRequests
        FROM students s JOIN accounts a ON a.id = s.id WHERE s.class = ? AND a.status <> 'deleted' ORDER BY s.nickname_key`, cls.id)
        .map(s => ({ ...s, consent: !!s.consent,
          helpWorks: db.all("SELECT id, data FROM works WHERE author = ? AND status <> 'deleted' AND help = 1 ORDER BY updated DESC", s.id)
            .map(w => ({ id: w.id, title: JSON.parse(w.data).title })) }));
    }],

    ['POST', '/api/classes/:id/students/:sid/consent', async ({ req, user, params }) => {
      const cls = ownClass(user, params.id);
      const student = classStudent(cls, params.sid);
      const body = await readJson(req);
      if (!body.consent && user.role !== 'admin') {
        require(!db.get("SELECT 1 FROM works WHERE author = ? AND status = 'published'", student.id), 409, 'consentLocked');
      }
      db.run('UPDATE students SET consent = ? WHERE id = ?', body.consent ? 1 : 0, student.id);
      if (!body.consent) db.run("UPDATE works SET status = 'draft' WHERE author = ? AND status = 'published'", student.id);
      return {};
    }],

    ['POST', '/api/classes/:id/students/:sid/password', async ({ req, user, params }) => {
      const cls = ownClass(user, params.id);
      const student = classStudent(cls, params.sid);
      const body = await readJson(req);
      require(typeof body.password === 'string' && body.password.length >= 6 && body.password.length <= 200, 400, 'passwordShort');
      // Temporary: the child must choose their own password before seeing anything, and is told it was reset.
      db.run('UPDATE accounts SET password = ?, must_change = 1 WHERE id = ?', await protect(body.password), student.id);
      db.run('DELETE FROM sessions WHERE account = ?', student.id);
      db.run("INSERT INTO notifications (id, account, kind, created) VALUES (?, ?, 'passwordReset', ?)", randomUUID(), student.id, now());
      return {};
    }],

    ['POST', '/api/student/join', async ({ req, res }) => {
      const body = await readJson(req);
      const failed = guard(req);
      const cls = db.get('SELECT * FROM classes WHERE join_code = ?', text(body.joinCode).toUpperCase());
      if (!cls) { failed(); fail(404, 'codeUnknown'); }
      require(cls.join_open && !cls.closed, 403, 'joinClosed');
      const nickname = validNickname(body.nickname);
      require(nickname, 400, 'nicknameInvalid');
      require(typeof body.password === 'string' && body.password.length >= 6 && body.password.length <= 200, 400, 'passwordShort');
      require(!db.get('SELECT 1 FROM students WHERE class = ? AND nickname_key = ?', cls.id, nicknameKey(nickname)), 409, 'nicknameTaken');
      const id = randomUUID();
      const password = await protect(body.password);
      db.transaction(() => {
        db.run("INSERT INTO accounts (id, role, status, password, created) VALUES (?, 'student', 'approved', ?, ?)", id, password, now());
        db.run('INSERT INTO students (id, class, nickname, nickname_key) VALUES (?, ?, ?, ?)', id, cls.id, nickname, nicknameKey(nickname));
      });
      return { user: sessionUser(req, res, id) };
    }],

    ['POST', '/api/student/password', async ({ req, user }) => {
      signedIn(user);
      require(user.role === 'student', 403, 'forbidden');
      const body = await readJson(req);
      require(typeof body.password === 'string' && body.password.length >= 6 && body.password.length <= 200, 400, 'passwordShort');
      const stored = db.get('SELECT password FROM accounts WHERE id = ?', user.id).password;
      if (user.mustChange) require(!(await matches(body.password, stored)), 400, 'samePassword');
      else require(typeof body.current === 'string' && await matches(body.current, stored), 400, 'wrongPassword');
      db.run('UPDATE accounts SET password = ?, must_change = 0 WHERE id = ?', await protect(body.password), user.id);
      return {};
    }],

    ['POST', '/api/student/login', async ({ req, res }) => {
      const body = await readJson(req);
      const failed = guard(req);
      const row = db.get(`SELECT a.id, a.password FROM classes c JOIN students s ON s.class = c.id JOIN accounts a ON a.id = s.id
        WHERE c.login_name = ? AND s.nickname_key = ? AND a.status <> 'deleted'`, text(body.loginName).toLowerCase(), nicknameKey(body.nickname) ?? '');
      if (!row || typeof body.password !== 'string' || !(await matches(body.password, row.password))) { failed(); fail(401, 'wrongPassword'); }
      return { user: sessionUser(req, res, row.id) };
    }]
  ];

  // Teachers and admin; students are deleted by works.mjs, which also removes their works.
  function deleteStaff(req, res, user) {
    require(!db.get('SELECT 1 FROM classes WHERE teacher = ?', user.id), 409, 'hasClasses');
    db.run('DELETE FROM sessions WHERE account = ?', user.id);
    db.run("UPDATE accounts SET status = 'deleted', email = NULL, name = NULL, school = NULL, city = NULL, password = '' WHERE id = ?", user.id);
    endSession(req, res);
    return {};
  }

  return { routes, currentUser, endSession, deleteStaff, signedIn, teacherOnly, adminOnly };
}
