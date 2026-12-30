import { randomInt, timingSafeEqual } from 'node:crypto';
import sql from '@/utils/cassetica/db';
import { digest, signToken } from '@/utils/cassetica/token';
import { sendAdminCode } from '@/utils/cassetica/email';
import { localePrefix } from '@/utils/cassetica/helpers';
import { ADMIN_PATH } from '@/utils/cassetica/adminPage';
import {
  SESSION_TTL,
  STORE_SESSION_TTL,
  sessionCookie,
} from '@/utils/cassetica/session';

const CODE_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_S = 60;

const hashCode = (email, code) => digest(`${email}:${code}`);

// POST {email}: email a 6-digit code (only to emails in `admins`; same response either way).
// POST {action: 'verify', email, code, next?}: check it, set the session cookie and return where
// to go (back to the page that asked for login when next is set). POST ?logout=1 (form): clear the session;
// refused cross-site so another page can't log admins out.
export default async function handler(req, res) {
  if (req.method === 'POST' && req.query.logout) {
    if (req.headers['sec-fetch-site'] === 'cross-site')
      return res.status(403).end();
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    return res.redirect(303, `${localePrefix(req.query.l)}/admin`);
  }
  if (req.method !== 'POST') return res.status(405).end();

  const body = req.body || {};
  const email = String(body.email || '')
    .trim()
    .toLowerCase();
  const locale = body.locale === 'en' ? 'en' : 'es';

  if (body.action !== 'verify') {
    const [admin] = email
      ? await sql`select email from admins where email = ${email}`
      : [];
    if (admin) {
      await sql`delete from admin_codes where expires_at < now() - interval '1 day'`;
      const code = String(randomInt(0, 1000000)).padStart(6, '0');
      // A new request replaces the pending code, but:
      // - not within RESEND_COOLDOWN_S of the last one (no email flood; the last email still works);
      // - attempts only reset once the pending code has expired, so asking for new codes
      //   never buys more guesses (max MAX_ATTEMPTS per chain of unexpired codes).
      // ponytail: someone who knows an admin email can keep that chain locked; add a per-IP
      // limit (Vercel Firewall rate limit on this route) if that ever happens.
      const [issued] = await sql`
        insert into admin_codes (email, code_hash, expires_at, attempts)
        values (${email}, ${hashCode(email, code)},
                now() + ${`${CODE_TTL_MIN} minutes`}::interval, 0)
        on conflict (email) do update set code_hash = excluded.code_hash,
          expires_at = excluded.expires_at,
          attempts = case when admin_codes.expires_at < now() then 0
                          else admin_codes.attempts end
        where admin_codes.expires_at
          < now() + ${`${CODE_TTL_MIN * 60 - RESEND_COOLDOWN_S} seconds`}::interval
        returning email`;
      if (issued) await sendAdminCode(email, code, locale);
    }
    return res.status(200).json({ ok: true });
  }

  // Count the attempt before checking, so guesses are capped even when concurrent.
  const code = String(body.code || '').replace(/\D/g, '');
  const [row] = await sql`
    update admin_codes set attempts = attempts + 1
    where email = ${email} returning code_hash, expires_at, attempts`;
  if (
    !row ||
    row.attempts > MAX_ATTEMPTS ||
    new Date(row.expires_at) < new Date()
  )
    return res.status(401).json({ error: 'code_expired' });
  const expected = Buffer.from(row.code_hash);
  const given = Buffer.from(hashCode(email, code));
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return res.status(401).json({ error: 'code_invalid' });

  // Valid: single use, and the email must still be an admin.
  await sql`delete from admin_codes where email = ${email}`;
  const [admin] =
    await sql`select email, role from admins where email = ${email}`;
  if (!admin) return res.status(401).json({ error: 'code_expired' });
  const ttl = admin.role === 'store' ? STORE_SESSION_TTL : SESSION_TTL;
  res.setHeader(
    'Set-Cookie',
    sessionCookie(signToken({ a: email, k: 'session' }, ttl), ttl)
  );
  // next: the /admin page that sent them to log in (validated: never off-site).
  const next = ADMIN_PATH.test(body.next || '') ? body.next : '/admin';
  return res
    .status(200)
    .json({ ok: true, redirect: `${localePrefix(locale)}${next}` });
}
