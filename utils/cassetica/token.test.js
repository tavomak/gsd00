import { describe, expect, it } from 'vitest';
import { signToken, verifyToken } from './token';

const secret = 'test-secret';
const token = signToken({ e: 'a@b.co' }, 60, secret);
const [data, sig] = token.split('.');

describe('signed tokens', () => {
  it('round-trips the payload', () => {
    expect(verifyToken(token, secret).e).toBe('a@b.co');
  });

  it.each([
    ['wrong secret', token, 'other-secret'],
    ['tampered signature', `${token}x`, secret],
    ['tampered payload', `${data}x.${sig}`, secret],
    ['expired', signToken({ e: 'a@b.co' }, -1, secret), secret],
    ['garbage', 'garbage', secret],
    ['missing', undefined, secret],
  ])('rejects %s', (_, value, key) => {
    expect(verifyToken(value, key)).toBeNull();
  });
});
