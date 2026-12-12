import { randomInt, timingSafeEqual } from 'node:crypto';
import sql from '@/utils/cassetica/db';
import { digest, signToken } from '@/utils/cassetica/token';
import { sendAdminCode } from '@/utils/cassetica/email';
import { CODE_RE, localePrefix } from '@/utils/cassetica/helpers';
import { SESSION_TTL, sessionCookie } from '@/utils/cassetica/session';

const CODE_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;

const hashCode = (email, code) => digest(`${email}:${code}`);

// POST {email}: email a 6-digit code (only to emails in `admins`; same response either way).
// POST {action: 'verify', email, code, q?}: check it, set the session cookie and return where
// to go (back to a scanned code when q is set). GET ?logout=1: clear the session.
export default async function handler(req, res) {
  if (req.method === 'GET' && req.query.logout) {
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
      const code = String(randomInt(0, 1000000)).padStart(6, '0');
      // A new request replaces any pending code (and resets its attempts).
      await sql`
        insert into admin_codes (email, code_hash, expires_at, attempts)
        values (${email}, ${hashCode(email, code)},
                now() + ${`${CODE_TTL_MIN} minutes`}::interval, 0)
        on conflict (email) do update set code_hash = excluded.code_hash,
          expires_at = excluded.expires_at, attempts = 0`;
      await sendAdminCode(email, code, locale);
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
  const [admin] = await sql`select email from admins where email = ${email}`;
  if (!admin) return res.status(401).json({ error: 'code_expired' });
  res.setHeader(
    'Set-Cookie',
    sessionCookie(
      signToken({ a: email, k: 'session' }, SESSION_TTL),
      SESSION_TTL
    )
  );
  const q = CODE_RE.test(body.q || '')
    ? `?q=${encodeURIComponent(body.q)}`
    : '';
  return res
    .status(200)
    .json({ ok: true, redirect: `${localePrefix(locale)}/admin${q}` });
}
