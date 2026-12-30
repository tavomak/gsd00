import sql from '@/utils/cassetica/db';
import { signToken } from '@/utils/cassetica/token';
import { sendMagicLink } from '@/utils/cassetica/email';
import { localePrefix, siteOrigin } from '@/utils/cassetica/helpers';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
const LINK_TTL = 7 * 24 * 60 * 60;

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

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const body = req.body || {};
  if (body.website) return res.status(200).json({ ok: true }); // honeypot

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

  try {
    // A verified registration is never overwritten by a new, unverified submission.
    await sql`
      insert into users (name, email, phone, consent_at, marketing_consent_at, qr_ref)
      values (${name}, ${email}, ${phone}, now(), ${body.marketing === true ? new Date() : null}, ${ref})
      on conflict (email) do update set
        name = excluded.name,
        phone = excluded.phone,
        marketing_consent_at = coalesce(users.marketing_consent_at, excluded.marketing_consent_at)
      where users.verified_at is null`;
  } catch (error) {
    console.error('CASSÉTICA register failed', error);
    return res.status(500).json({ error: 'server' });
  }

  // Same response for new and existing emails: the code is only ever shown via the link.
  const token = signToken({ e: email }, LINK_TTL);
  const url = `${siteOrigin(req)}${localePrefix(locale)}/cassetica/codigo?token=${token}`;
  const sent = await sendMagicLink(email, url, locale);
  if (!sent) return res.status(502).json({ error: 'email' });

  return res.status(200).json({ ok: true });
}
