// Starts a fresh server with an in-memory database for each test and gives "agents" — browsers with their own cookies.
import { createServer } from '../server/app.mjs';

export async function start({ admins = ['admin@test.local'] } = {}) {
  const server = createServer({ db: ':memory:', admins });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;

  function agent() {
    let cookie = '';
    async function call(method, path, body, headers = {}) {
      const init = { method, headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}) } };
      if (body instanceof Uint8Array || body instanceof Blob) init.body = body;
      else if (body !== undefined) { init.body = JSON.stringify(body); init.headers['Content-Type'] ??= 'application/json'; }
      const res = await fetch(url + '/api' + path, init);
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
      const type = res.headers.get('content-type') || '';
      const data = type.includes('json') ? await res.json().catch(() => null) : Buffer.from(await res.arrayBuffer());
      return { status: res.status, body: data };
    }
    return { call, get: path => call('GET', path), post: (path, body = {}) => call('POST', path, body), del: path => call('DELETE', path) };
  }

  const anonymous = agent();
  const admin = agent();
  await admin.post('/teacher/register', { name: 'Admin', email: 'admin@test.local', password: 'admin-pass-1', school: 'LT', city: 'TA' });

  async function teacher(name = 'Rina', email = name.toLowerCase() + '@school.test') {
    const a = agent();
    const res = await a.post('/teacher/register', { name, email, password: 'teacher-pass', school: 'School ' + name, city: 'Haifa' });
    a.id = res.body.user.id;
    await admin.post('/admin/teachers/' + a.id + '/approve');
    return a;
  }

  async function classroom(owner) {
    owner ??= await teacher();
    const res = await owner.post('/classes', { name: 'Grade 10', school: 'Ort', age: 'teen' });
    return { owner, ...res.body };
  }

  async function student(cls, nickname = 'Dana', { consent = true } = {}) {
    const a = agent();
    const res = await a.post('/student/join', { joinCode: cls.joinCode, nickname, password: 'kid-pass' });
    if (res.status !== 200) throw new Error('join failed: ' + JSON.stringify(res.body));
    a.id = res.body.user.id;
    a.nickname = nickname;
    if (consent) await cls.owner.post('/classes/' + cls.id + '/students/' + a.id + '/consent', { consent: true });
    return a;
  }

  return { url, server, agent, anonymous, admin, teacher, classroom, student, db: server.db, stop: () => new Promise(r => server.close(r)) };
}
