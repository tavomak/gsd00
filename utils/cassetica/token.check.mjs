// Self-check: node utils/cassetica/token.check.mjs
import assert from 'node:assert/strict';
import { signToken, verifyToken } from './token.js';

const secret = 'test-secret';
const token = signToken({ e: 'a@b.co' }, 60, secret);

assert.equal(verifyToken(token, secret).e, 'a@b.co');
assert.equal(verifyToken(token, 'other-secret'), null, 'wrong secret');
assert.equal(verifyToken(`${token}x`, secret), null, 'tampered signature');
assert.equal(
  verifyToken(`${token.split('.')[0]}x.${token.split('.')[1]}`, secret),
  null,
  'tampered payload'
);
assert.equal(
  verifyToken(signToken({ e: 'a@b.co' }, -1, secret), secret),
  null,
  'expired'
);
assert.equal(verifyToken('garbage', secret), null);
assert.equal(verifyToken(undefined, secret), null);

console.log('token ok');
