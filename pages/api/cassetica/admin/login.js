import sql from '@/utils/cassetica/db';
import { signToken, verifyToken } from '@/utils/cassetica/token';
import { sendAdminLink } from '@/utils/cassetica/email';
import { localePrefix, siteOrigin } from '@/utils/cassetica/helpers';
import { SESSION_TTL, sessionCookie } from '@/utils/cassetica/session';

const LINK_TTL = 15 * 60;
const panel = (locale, query = '') => `${localePrefix(locale)}/admin${query}`;

// POST {email}: email a login link (only to emails in `admins`; same response either way).
// GET ?token=: exchange the link for a session cookie. GET ?logout=1: clear it.
export default async function handler(req, res) {
  if (req.method === 'POST') {
    const email = String(req.body?.email || '')
      .trim()
      .toLowerCase();
    const locale = req.body?.locale === 'en' ? 'en' : 'es';
    // A scanned code (/admin?q=CODE) survives the login round trip.
    const q = /^[A-Z0-9-]{4,20}$/.test(req.body?.q || '')
      ? req.body.q
      : undefined;
    const [admin] = email
      ? await sql`select email from admins where email = ${email}`
      : [];
    if (admin) {
      const token = signToken({ a: email, k: 'login', l: locale, q }, LINK_TTL);
      await sendAdminLink(
        email,
        `${siteOrigin(req)}/api/cassetica/admin/login?token=${token}`,
        locale
      );
    }
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'GET') {
    if (req.query.logout) {
      res.setHeader('Set-Cookie', sessionCookie('', 0));
      return res.redirect(303, panel(req.query.l));
    }
    const payload = verifyToken(req.query.token);
    const [admin] =
      payload?.k === 'login'
        ? await sql`select email from admins where email = ${payload.a}`
        : [];
    if (!admin) return res.redirect(303, panel(payload?.l, '?error=link'));
    res.setHeader(
      'Set-Cookie',
      sessionCookie(
        signToken({ a: admin.email, k: 'session' }, SESSION_TTL),
        SESSION_TTL
      )
    );
    return res.redirect(
      303,
      panel(payload.l, payload.q ? `?q=${encodeURIComponent(payload.q)}` : '')
    );
  }

  return res.status(405).end();
}
