import sql from '@/utils/cassetica/db';
import { signToken, verifyToken } from '@/utils/cassetica/token';
import { activeCode, mailCode } from '@/utils/cassetica/codes';
import { siteOrigin } from '@/utils/cassetica/helpers';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
// "Reenviar" on the confirmation screen sends this back instead of a new captcha.
const RESEND_TTL = 30 * 60;

async function verifyTurnstile(token, ip) {
  const body = new URLSearchParams({
    secret: process.env.TURNSTILE_SECRET_KEY || '',
    response: token || '',
  });
  if (ip) body.set('remoteip', ip);
  try {
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      { method: 'POST', body }
    );
    return (await res.json()).success === true;
  } catch {
    return false;
  }
}

// Email the person's active code (created if needed). Same answer whether or not the email
// was registered before: the code only ever reaches the inbox.
async function deliver(user, req, res) {
  const code = await activeCode(user.id);
  const result = await mailCode(user, code, siteOrigin(req));
  if (result === 'failed') return res.status(502).json({ error: 'email' });
  return res.status(200).json({
    ok: true,
    resend: signToken({ k: 'resend', u: user.id }, RESEND_TTL),
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const body = req.body || {};
  if (body.website) return res.status(200).json({ ok: true }); // honeypot

  try {
    if (body.resend) {
      const payload = verifyToken(body.resend);
      if (payload?.k !== 'resend')
        return res.status(422).json({ error: 'invalid' });
      const [user] =
        await sql`select id, email, locale from users where id = ${payload.u}`;
      if (!user) return res.status(422).json({ error: 'invalid' });
      return await deliver(user, req, res);
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '')
      .trim()
      .toLowerCase();
    const phone = String(body.phone || '').trim();
    const locale = body.locale === 'en' ? 'en' : 'es';
    const ref = String(body.ref || '').slice(0, 100) || null;

    const valid =
      body.t === process.env.CASSETICA_QR_TOKEN &&
      name.length >= 2 &&
      name.length <= 100 &&
      email.length <= 200 &&
      EMAIL.test(email) &&
      PHONE.test(phone) &&
      body.privacy === true;
    if (!valid) return res.status(422).json({ error: 'invalid' });

    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0];
    if (!(await verifyTurnstile(body.turnstileToken, ip)))
      return res.status(403).json({ error: 'captcha' });

    // An existing person keeps their name and phone: typing someone's email must not change
    // their data (staff fix typos in /admin). The news opt-in is only ever added.
    const [user] = await sql`
      insert into users (name, email, phone, consent_at, marketing_consent_at, qr_ref, locale)
      values (${name}, ${email}, ${phone}, now(),
              ${body.marketing === true ? new Date() : null}, ${ref}, ${locale})
      on conflict (email) do update set
        locale = excluded.locale,
        marketing_consent_at = coalesce(users.marketing_consent_at, excluded.marketing_consent_at)
      returning id, email, locale`;
    return await deliver(user, req, res);
  } catch (error) {
    console.error('CASSÉTICA register failed', error);
    return res.status(500).json({ error: 'server' });
  }
}
