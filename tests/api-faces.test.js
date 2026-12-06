// Faces in pictures on the local server: the same rules as supabase/migrations/*_kids_faces.sql.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';
import { jpeg, draft, save } from './works-helpers.mjs';

let site;
test.beforeEach(async () => { site = await start(); });
test.afterEach(() => site.stop());

const upload = (who, id, face) => who.call('POST', '/works/' + id + '/picture', jpeg(), { 'Content-Type': 'image/jpeg', ...(face ? { 'X-Face': '1' } : {}) });

test('a picture with a face waits for the class teacher, then opens to everyone', async () => {
  const cls = await site.classroom();
  const dana = await site.student(cls);
  const omer = await site.student(cls, 'Omer');
  const saved = (await save(dana, draft())).body;
  assert.equal((await upload(dana, saved.id, true)).status, 200);
  assert.equal((await dana.post('/works/' + saved.id + '/publish')).status, 200);

  const seen = (await omer.get('/works/' + saved.id)).body;
  assert.equal(seen.work.picture, null);
  assert.equal('pictureState' in seen, false);
  assert.equal((await omer.get('/works/' + saved.id + '/picture')).status, 404);
  assert.equal((await omer.get('/gallery')).body.items[0].hasPicture, false);
  assert.equal((await dana.get('/works/' + saved.id)).body.pictureState, 'face');
  assert.equal((await dana.get('/works/mine')).body[0].pictureState, 'face');

  const other = await site.teacher('Other');
  assert.deepEqual((await other.get('/faces')).body, []);
  assert.equal((await other.post('/faces/' + saved.id, { approve: true })).status, 404);
  assert.equal((await omer.get('/faces')).status, 403);

  const queue = (await cls.owner.get('/faces')).body;
  assert.equal(queue.length, 1);
  assert.equal(queue[0].nickname, 'Dana');
  assert.equal((await cls.owner.get('/works/' + saved.id + '/picture')).status, 200);
  assert.equal((await cls.owner.post('/faces/' + saved.id, { approve: true })).status, 200);
  assert.deepEqual((await cls.owner.get('/faces')).body, []);
  assert.equal((await omer.get('/works/' + saved.id + '/picture')).status, 200);
  assert.equal((await omer.get('/gallery')).body.items[0].hasPicture, true);

  await cls.owner.post('/faces/' + saved.id, { approve: false });
  assert.equal((await omer.get('/works/' + saved.id + '/picture')).status, 404);
  assert.equal((await dana.get('/works/' + saved.id)).body.pictureState, 'rejected');
  await upload(dana, saved.id, false);
  assert.equal((await omer.get('/works/' + saved.id + '/picture')).status, 200);
});
