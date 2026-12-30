import sql from '@/utils/cassetica/db';
import { verifyToken } from '@/utils/cassetica/token';
import { assignCode } from '@/utils/cassetica/codes';
import {
  formatDiscount,
  localePrefix,
  siteOrigin,
} from '@/utils/cassetica/helpers';
import { sendCode, notifyTeam, addToSegment } from '@/utils/cassetica/email';
import { TOAST_COOKIE } from '@/components/Molecules/CasseticaCodeToast/cookie';

// Verify the email and hand out one code from the pool. Idempotent: reopening the
// link gives the same code; emails go out only the first time.
async function claim(email, locale, origin) {
  const [user] = await sql`select * from users where email = ${email}`;
  if (!user) return null;

  const verifiedNow =
    (
      await sql`update users set verified_at = now()
                where id = ${user.id} and verified_at is null returning id`
    ).length > 0;

  let [code] =
    await sql`select code, discount_value, discount_unit from codes where user_id = ${user.id}`;
  let assignedNow = false;
  if (!code) {
    try {
      code = await assignCode(user.id);
      assignedNow = Boolean(code);
    } catch {
      // unique(user_id): a parallel request for this user already assigned one.
      [code] =
        await sql`select code, discount_value, discount_unit from codes where user_id = ${user.id}`;
    }
  }

  const value =
    code && formatDiscount(code.discount_value, code.discount_unit, locale);
  const emails = [];
  if (assignedNow)
    emails.push(sendCode(user.email, code.code, value, locale, origin));
  if (verifiedNow) {
    emails.push(notifyTeam(user, code?.code, value));
    if (user.marketing_consent_at)
      emails.push(addToSegment(user.email, user.name));
  }
  await Promise.allSettled(emails);

  return { s: code ? 'ok' : 'soldout', c: code?.code, v: value };
}

// Magic link target: verify, then land on the CASSÉTICA landing, where a persistent toast
// shows the result. It travels in a short-lived cookie (not the URL: no code in history/analytics).
export async function getServerSideProps({ query, locale, req, res }) {
  res.setHeader('Cache-Control', 'private, no-store');
  const payload = verifyToken(query.token);
  let result;
  try {
    result = (payload && (await claim(payload.e, locale, siteOrigin(req)))) || {
      s: 'invalid',
    };
  } catch (error) {
    console.error('CASSÉTICA claim failed', error);
    result = { s: 'error' };
  }
  res.setHeader(
    'Set-Cookie',
    `${TOAST_COOKIE}=${encodeURIComponent(JSON.stringify(result))}; Path=/; Max-Age=86400; SameSite=Lax${
      process.env.NODE_ENV === 'production' ? '; Secure' : ''
    }`
  );
  return {
    redirect: {
      destination: `${localePrefix(locale)}/cassetica`,
      permanent: false,
    },
  };
}

const CasseticaCode = () => null;

export default CasseticaCode;
