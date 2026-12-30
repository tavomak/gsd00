import { createHmac, timingSafeEqual } from 'node:crypto';

// Stateless signed tokens for magic links and admin sessions: base64url(json).hmac
// ponytail: no revocation list; rotate CASSETICA_SECRET to invalidate every token at once.

const b64 = (value) => Buffer.from(value).toString('base64url');
const hmac = (data, secret) =>
  createHmac('sha256', secret).update(data).digest('base64url');

export function signToken(
  payload,
  ttlSeconds,
  secret = process.env.CASSETICA_SECRET
) {
  if (!secret) throw new Error('CASSETICA_SECRET is not set');
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const data = b64(JSON.stringify({ ...payload, exp }));
  return `${data}.${hmac(data, secret)}`;
}

// Keyed hash for one-time codes stored in the DB (never stored in clear).
export const digest = (data, secret = process.env.CASSETICA_SECRET) =>
  hmac(data, secret);

export function verifyToken(token, secret = process.env.CASSETICA_SECRET) {
  if (!secret || typeof token !== 'string') return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = Buffer.from(hmac(data, secret));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString());
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}
