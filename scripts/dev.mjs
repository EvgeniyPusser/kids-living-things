// npm start → the site on http://localhost:4300 with data in var/kids.sqlite.
// The admin is whoever registers as a teacher with an email listed in KIDS_ADMIN_EMAIL (comma-separated).
// Every API request is printed (method, path, status, time) — never bodies, so no passwords in the log.
import { fileURLToPath } from 'node:url';
import { createServer } from '../server/app.mjs';

const port = Number(process.env.PORT || 4300);
const db = process.env.KIDS_DB || fileURLToPath(new URL('../var/kids.sqlite', import.meta.url));
const admins = (process.env.KIDS_ADMIN_EMAIL || '').split(',');
const server = createServer({ db, admins });
server.on('request', (req, res) => {
  if (!req.url.startsWith('/api/')) return;
  const started = Date.now();
  res.on('finish', () => console.log(new Date().toLocaleTimeString(), req.method, req.url.split('?')[0], res.statusCode, (Date.now() - started) + 'ms'));
});
server.listen(port, '127.0.0.1', () => {
  console.log('Future Inventors: http://localhost:' + port);
  if (!admins.some(Boolean)) console.log('Tip: set KIDS_ADMIN_EMAIL to make an admin account.');
});
