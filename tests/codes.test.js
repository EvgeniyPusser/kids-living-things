import test from 'node:test';
import assert from 'node:assert/strict';
import { joinCode, loginName, validNickname, nicknameKey } from '../shared/codes.js';

test('joinCode alphabet and length', () => {
  for (let i = 0; i < 100; i++) assert.match(joinCode(), /^[A-HJ-NP-Z2-9]{6}$/);
});

test('loginName alphabet and length', () => {
  for (let i = 0; i < 100; i++) assert.match(loginName(), /^[a-hj-np-z2-9]{5}$/);
});

test('nickname trims and collapses', () => {
  assert.equal(validNickname('  דנה   כהן '), 'דנה כהן');
  assert.equal(validNickname('Dan_2-x'), 'Dan_2-x');
});

test('nickname rejects 1 char, 25 chars, markup', () => {
  assert.equal(validNickname('a'), null);
  assert.equal(validNickname('a'.repeat(25)), null);
  assert.equal(validNickname('<b>'), null);
  assert.equal(validNickname(42), null);
});

test('nicknameKey ignores case and spaces', () => {
  assert.equal(nicknameKey(' Dana '), nicknameKey('dana'));
  assert.equal(nicknameKey('x'), null);
});
