import { randomInt } from 'node:crypto';
import sql from '@/utils/cassetica/db';
import { signToken } from '@/utils/cassetica/token';
import { sendCode } from '@/utils/cassetica/email';
import { localePrefix } from '@/utils/cassetica/helpers';

// No 0/O/1/I so codes read unambiguously when dictated at a store counter.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCodeString = () =>
  `CASS-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

// The person's active code, created if they have none (new person, or last one redeemed).
// ON CONFLICT covers both a code-string collision and codes_one_active (a parallel request
// created it first, possibly not visible yet to this statement): both → retry.
export async function activeCode(userId) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const [row] = await sql`
      with ins as (
        insert into codes (code, user_id) values (${newCodeString()}, ${userId})
        on conflict do nothing returning id, code
      )
      select id, code from ins
      union all
      select id, code from codes where user_id = ${userId} and used_at is null
      limit 1`;
    if (row) return row;
  }
  throw new Error('could not create a code');
}

// "Tu código" page link: by code id, so a regenerated code keeps the same link.
export const CODE_LINK_TTL = 365 * 24 * 60 * 60;
export const codePageUrl = (origin, locale, codeId) =>
  `${origin}${localePrefix(locale)}/cassetica/codigo?token=${signToken({ k: 'code', c: codeId }, CODE_LINK_TTL)}`;

const RESEND_COOLDOWN_S = 60;

// Email the code (QR, stores, link to its page). At most once a minute per code: the claim on
// sent_at is atomic, so double submits send one email. Returns 'sent' | 'cooldown' | 'failed'.
export async function mailCode(user, code, origin, { force = false } = {}) {
  const [claimed] = await sql`
    update codes set sent_at = now()
    where id = ${code.id} and (${force} or sent_at is null
      or sent_at < now() - make_interval(secs => ${RESEND_COOLDOWN_S}))
    returning id`;
  if (!claimed) return 'cooldown';
  const stores = await sql`select name, city from stores order by name`;
  const ok = await sendCode(user.email, user.locale, {
    code: code.code,
    url: codePageUrl(origin, user.locale, code.id),
    stores,
    origin,
  });
  if (ok) return 'sent';
  await sql`update codes set sent_at = null where id = ${code.id}`; // let them retry now
  return 'failed';
}

const text = (v) =>
  v == null ? null : String(v instanceof Date ? v.toISOString() : v);

// diffs: [[field, oldValue, newValue], ...]; unchanged pairs are skipped.
export async function logChanges(adminEmail, userId, code, diffs) {
  const changed = diffs.filter(([, a, b]) => text(a) !== text(b));
  await Promise.all(
    changed.map(
      ([field, a, b]) => sql`
        insert into changes (admin_email, user_id, code, field, old_value, new_value)
        values (${adminEmail}, ${userId}, ${code}, ${field}, ${text(a)}, ${text(b)})`
    )
  );
}
