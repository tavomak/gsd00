import sql from '@/utils/cassetica/db';
import { getAdmin } from '@/utils/cassetica/session';
import { logChanges, mailCode, newCodeString } from '@/utils/cassetica/codes';
import {
  addToSegment,
  notifyTeam,
  sendReceipt,
  unsubscribeContact,
} from '@/utils/cassetica/email';
import { siteOrigin } from '@/utils/cassetica/helpers';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
const UNIQUE_VIOLATION = '23505';

const fail = (res, status, error) => res.status(status).json({ error });

// Edit one field group of a registration: personal data, redemption, code.
async function save(admin, body, res) {
  const id = Number(body.userId);
  const [user] = await sql`select * from users where id = ${id}`;
  if (!user) return fail(res, 404, 'not_found');

  const name = String(body.name || '').trim();
  const email = String(body.email || '')
    .trim()
    .toLowerCase();
  const phone = String(body.phone || '').trim();
  if (name.length < 2 || name.length > 100) return fail(res, 422, 'name');
  if (email.length > 200 || !EMAIL.test(email)) return fail(res, 422, 'email');
  if (!PHONE.test(phone)) return fail(res, 422, 'phone');

  // GDPR: an admin can withdraw the news opt-in (e.g. on request) but never grant it.
  const marketingAt =
    body.marketing === false ? null : user.marketing_consent_at;

  let updated;
  try {
    [updated] = await sql`
      update users set name = ${name}, email = ${email}, phone = ${phone},
        marketing_consent_at = ${marketingAt}
      where id = ${id} returning *`;
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) return fail(res, 409, 'email_taken');
    throw error;
  }

  await logChanges(admin.email, id, null, [
    ['name', user.name, name],
    ['email', user.email, email],
    ['phone', user.phone, phone],
    ['marketing', Boolean(user.marketing_consent_at), Boolean(marketingAt)],
  ]);
  // Resend contacts are keyed by email: a new email moves the contact, a removed opt-in drops it.
  const emailChanged = email !== user.email;
  if (user.marketing_consent_at && (!marketingAt || emailChanged))
    await unsubscribeContact(user.email);
  if (marketingAt && emailChanged) await addToSegment(email, name);
  return res.status(200).json({ ok: true, user: updated });
}

// Store staff act only for their own store (redeem, and fix/undo only their own redemptions);
// super admins pick the store. null = any store.
const ownStore = (admin) => (admin.role === 'store' ? admin.store_id : null);

// Timestamps logged as ISO strings, same as logChanges does in JS.
// Each action below updates the code and writes its audit rows in ONE statement (data-modifying
// CTE): both happen or neither, and the guards in WHERE make concurrent calls safe.

// Redeem = the store took the cassette back and hands over a benefit from the catalogue.
async function redeem(admin, body, code, res) {
  const storeId = ownStore(admin) ?? Number(body.storeId);
  const benefitId = Number(body.benefitId);
  if (!code || !Number.isInteger(storeId) || !Number.isInteger(benefitId))
    return fail(res, 422, 'invalid');
  const now = new Date();
  const [row] = await sql`
    with b as (
      select id, name, description from benefits where id = ${benefitId} and active
    ), r as (
      update codes c set used_at = ${now}::timestamptz, used_store_id = ${storeId},
        used_by = ${admin.email}, benefit_id = b.id, benefit_name = b.name
      from b
      where c.code = ${code} and c.used_at is null
        and exists (select 1 from stores where id = ${storeId})
      returning c.user_id, b.name as benefit, b.description
    ), log as (
      insert into changes (admin_email, user_id, code, field, old_value, new_value)
      select ${admin.email}::text, r.user_id, ${code}::text, f.field, null, f.val
      from r cross join lateral (values ('used_at', ${now.toISOString()}::text),
                      ('used_store_id', ${String(storeId)}::text),
                      ('benefit', r.benefit)) f(field, val)
    )
    select r.benefit, r.description, s.name as store, u.name, u.email, u.phone,
           u.locale, u.marketing_consent_at, u.qr_ref
    from r join users u on u.id = r.user_id join stores s on s.id = ${storeId}`;
  if (!row) {
    const [current] = await sql`
      select c.used_at, (select active from benefits where id = ${benefitId}) as active
      from codes c where c.code = ${code}`;
    if (!current) return fail(res, 404, 'not_found');
    if (current.used_at) return fail(res, 409, 'used');
    return fail(res, 422, current.active ? 'invalid' : 'benefit_inactive');
  }
  // Emails don't undo a redemption that happened: failures are logged, not returned.
  await Promise.allSettled([
    sendReceipt(row.email, row.locale, {
      benefit: row.benefit,
      description: row.description,
      store: row.store,
      usedAt: now,
    }),
    notifyTeam(row, { code, benefit: row.benefit, store: row.store }),
    // In person with the code from their inbox: email and person are real. Now opt them in.
    row.marketing_consent_at && addToSegment(row.email, row.name),
  ]);
  return res.status(200).json({ ok: true });
}

// Why a fix/undo matched nothing: unknown code, not redeemed, or another store's redemption.
async function redeemedConflict(admin, code, res) {
  const [row] =
    await sql`select used_at, used_store_id from codes where code = ${code}`;
  if (!row) return fail(res, 404, 'not_found');
  if (!row.used_at) return fail(res, 409, 'not_used');
  const own = ownStore(admin);
  if (own !== null && row.used_store_id !== own)
    return fail(res, 403, 'other_store');
  return fail(res, 422, 'invalid');
}

// Back to "not redeemed". Not if the person already has a newer active code (codes_one_active).
async function undoRedeem(admin, code, res) {
  const own = ownStore(admin);
  // FOR UPDATE: a concurrent undo waits, then sees the code no longer redeemed.
  let row;
  try {
    [row] = await sql`
    with o as (
      select id, user_id, used_at, used_store_id, benefit_name from codes
      where code = ${code} and used_at is not null
        and (${own}::int is null or used_store_id = ${own}::int)
      for update
    ), u as (
      update codes c set used_at = null, used_store_id = null, used_by = null,
        benefit_id = null, benefit_name = null
      from o where c.id = o.id
      returning o.user_id, o.used_at as old_at, o.used_store_id as old_store,
                o.benefit_name as old_benefit
    ), log as (
      insert into changes (admin_email, user_id, code, field, old_value, new_value)
      select ${admin.email}::text, u.user_id, ${code}::text, f.field, f.old, null
      from u cross join lateral (values
        ('used_at', to_char(u.old_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
        ('used_store_id', u.old_store::text),
        ('benefit', u.old_benefit)) f(field, old)
    )
    select user_id from u`;
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) return fail(res, 409, 'has_active');
    throw error;
  }
  if (!row) return redeemedConflict(admin, code, res);
  return res.status(200).json({ ok: true });
}

// Correct a redemption: benefit (any staff on their own store), store and date (store staff
// keep their store). An inactive benefit is only accepted if it's the one already recorded.
async function fixRedeem(admin, body, code, res) {
  const own = ownStore(admin);
  const storeId = own ?? Number(body.storeId);
  const benefitId = Number(body.benefitId);
  const usedAt = new Date(body.usedAt);
  if (
    !Number.isInteger(storeId) ||
    !Number.isInteger(benefitId) ||
    Number.isNaN(usedAt.getTime()) ||
    usedAt > new Date()
  )
    return fail(res, 422, 'invalid');
  const [row] = await sql`
    with o as (
      select id, user_id, used_at, used_store_id, benefit_id, benefit_name from codes
      where code = ${code} and used_at is not null
        and (${own}::int is null or used_store_id = ${own}::int)
      for update
    ), b as (
      select b.id, b.name from benefits b, o
      where b.id = ${benefitId} and (b.active or b.id = o.benefit_id)
    ), u as (
      update codes c set used_at = ${usedAt}::timestamptz, used_store_id = ${storeId},
        benefit_id = b.id, benefit_name = case when b.id = o.benefit_id
                                               then o.benefit_name else b.name end
      from o, b where c.id = o.id and exists (select 1 from stores where id = ${storeId})
      returning o.user_id, o.used_at as old_at, o.used_store_id as old_store,
                o.benefit_name as old_benefit, c.benefit_name as new_benefit
    ), log as (
      insert into changes (admin_email, user_id, code, field, old_value, new_value)
      select ${admin.email}::text, u.user_id, ${code}::text, f.field, f.old, f.new
      from u cross join lateral (values
        ('used_at', to_char(u.old_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                    ${usedAt.toISOString()}::text),
        ('used_store_id', u.old_store::text, ${String(storeId)}::text),
        ('benefit', u.old_benefit, u.new_benefit)) f(field, old, new)
      where f.old is distinct from f.new
    )
    select user_id from u`;
  if (!row) return redeemedConflict(admin, code, res);
  return res.status(200).json({ ok: true });
}

// New string for an active code, e.g. if it leaked; emailed again (same page link).
async function regenerate(admin, code, res, origin) {
  const [row] = await sql`
    select c.id, c.used_at, u.email, u.locale from codes c join users u on u.id = c.user_id
    where c.code = ${code}`;
  if (!row) return fail(res, 404, 'not_found');
  if (row.used_at) return fail(res, 409, 'used');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const next = newCodeString();
    let updated;
    try {
      // eslint-disable-next-line no-await-in-loop
      [updated] = await sql`
        with u as (
          update codes set code = ${next}
          where id = ${row.id} and used_at is null returning user_id
        ), log as (
          insert into changes (admin_email, user_id, code, field, old_value, new_value)
          select ${admin.email}::text, u.user_id, ${next}::text, 'code', ${code}::text,
                 ${next}::text
          from u
        )
        select user_id from u`;
    } catch (error) {
      if (error.code !== UNIQUE_VIOLATION) throw error;
      continue; // collision: try another string
    }
    if (!updated) return fail(res, 409, 'used'); // redeemed meanwhile
    // eslint-disable-next-line no-await-in-loop
    await mailCode(row, { id: row.id, code: next }, origin, { force: true });
    return res.status(200).json({ ok: true, code: next });
  }
  return fail(res, 500, 'server');
}

// Benefits catalogue (super only). A benefit already handed out can't be deleted (the record
// keeps its name anyway): deactivate it instead.
async function saveBenefit(admin, body, res) {
  const id = body.id == null ? null : Number(body.id);
  const name = String(body.name || '').trim();
  const description = String(body.description || '')
    .trim()
    .slice(0, 500);
  const active = body.active !== false;
  if (name.length < 2 || name.length > 100)
    return fail(res, 422, 'benefit_name');
  const [old] = id
    ? await sql`select name, description, active from benefits where id = ${id}`
    : [null];
  if (id && !old) return fail(res, 404, 'not_found');
  const [row] = id
    ? await sql`
        update benefits set name = ${name}, description = ${description}, active = ${active}
        where id = ${id} returning id`
    : await sql`
        insert into benefits (name, description, active)
        values (${name}, ${description}, ${active}) returning id`;
  await logChanges(admin.email, null, null, [
    ['benefit_name', old?.name ?? null, name],
    ['benefit_description', old?.description ?? null, description],
    ['benefit_active', old?.active ?? null, active],
  ]);
  return res.status(200).json({ ok: true, id: row.id });
}

async function deleteBenefit(admin, body, res) {
  const id = Number(body.id);
  const [row] = await sql`
    delete from benefits where id = ${id}
      and not exists (select 1 from codes where benefit_id = ${id})
    returning name`;
  if (!row) return fail(res, 409, 'benefit_used');
  await logChanges(admin.email, null, null, [['benefit_name', row.name, null]]);
  return res.status(200).json({ ok: true });
}

// GET ?userId= → change history. POST {action, ...} → edit. Super and store staff can edit.
export default async function handler(req, res) {
  const admin = await getAdmin(req);
  if (!admin) return fail(res, 401, 'auth');

  try {
    // ?pool=1: changes not tied to a person (benefits, exports), super only.
    if (req.method === 'GET') {
      const pool = Boolean(req.query.pool);
      if (pool && admin.role !== 'super') return fail(res, 403, 'forbidden');
      const history = pool
        ? await sql`
            select id, at, admin_email, code, field, old_value, new_value from changes
            where user_id is null order by at desc, id desc limit 100`
        : await sql`
            select id, at, admin_email, code, field, old_value, new_value from changes
            where user_id = ${Number(req.query.userId)} order by at desc, id desc limit 50`;
      return res.status(200).json({ history });
    }
    if (req.method !== 'POST') return res.status(405).end();

    const body = req.body || {};
    const code = String(body.code || '')
      .trim()
      .toUpperCase();
    const SUPER_ONLY = ['save_benefit', 'delete_benefit'];
    if (SUPER_ONLY.includes(body.action) && admin.role !== 'super')
      return fail(res, 403, 'forbidden');
    switch (body.action) {
      case 'save_benefit':
        return await saveBenefit(admin, body, res);
      case 'delete_benefit':
        return await deleteBenefit(admin, body, res);
      case 'redeem':
        return await redeem(admin, body, code, res);
      case 'save':
        return await save(admin, body, res);
      case 'undo_redeem':
        return await undoRedeem(admin, code, res);
      case 'fix_redeem':
        return await fixRedeem(admin, body, code, res);
      case 'regenerate':
        return await regenerate(admin, code, res, siteOrigin(req));
      default:
        return fail(res, 422, 'action');
    }
  } catch (error) {
    console.error('CASSÉTICA admin update failed', error);
    return fail(res, 500, 'server');
  }
}
