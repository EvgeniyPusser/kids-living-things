import test from 'node:test';
import assert from 'node:assert/strict';
import { backend } from '../web/backend.js';

const answer = (status, body, type) => async () => new Response(body, { status, headers: { 'Content-Type': type } });

test('a page served without our server (PyCharm, a file) says "noServer", not a vague error', async t => {
  t.mock.method(globalThis, 'fetch', answer(404, '<html>Not found</html>', 'text/html'));
  await assert.rejects(backend.teacherLogin({ email: 'a@b.c', password: 'x' }), { message: 'noServer' });
});

test('a real refusal from our server keeps its own error key', async t => {
  t.mock.method(globalThis, 'fetch', answer(401, '{"error":"badLogin"}', 'application/json'));
  await assert.rejects(backend.teacherLogin({ email: 'a@b.c', password: 'x' }), { message: 'badLogin' });
});
