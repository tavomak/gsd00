import { randomInt } from 'node:crypto';
import sql from '@/utils/cassetica/db';

// Take the next free code from the pool for a user. SKIP LOCKED: concurrent claims never get
// the same code; unique(user_id) makes a parallel second claim fail. Returns null if sold out.
export async function assignCode(userId) {
  const [code] = await sql`
    update codes set user_id = ${userId}, assigned_at = now()
    where id = (select id from codes where user_id is null
                order by id limit 1 for update skip locked)
    returning code, discount_value, discount_unit`;
  return code || null;
}

// No 0/O/1/I so codes read unambiguously when dictated at a store counter.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCodeString = () =>
  `CASS-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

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
