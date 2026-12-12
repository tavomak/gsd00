import sql from '@/utils/cassetica/db';
import { getAdmin } from '@/utils/cassetica/session';
import { assignCode, logChanges, newCodeString } from '@/utils/cassetica/codes';
import { sendCode, unsubscribeContact } from '@/utils/cassetica/email';
import { formatDiscount, siteOrigin } from '@/utils/cassetica/helpers';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
const UNIQUE_VIOLATION = '23505';

const fail = (res, status, error) => res.status(status).json({ error });

// Edit one field group of a registration: personal data + status, redemption, code.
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

  const verifiedAt = body.verified ? user.verified_at || new Date() : null;
  // GDPR: an admin can withdraw the news opt-in (e.g. on request) but never grant it.
  const marketingAt =
    body.marketing === false ? null : user.marketing_consent_at;

  let updated;
  try {
    [updated] = await sql`
      update users set name = ${name}, email = ${email}, phone = ${phone},
        verified_at = ${verifiedAt}, marketing_consent_at = ${marketingAt}
      where id = ${id} returning *`;
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) return fail(res, 409, 'email_taken');
    throw error;
  }

  const [code] = await sql`select code from codes where user_id = ${id}`;
  await logChanges(admin.email, id, code?.code || null, [
    ['name', user.name, name],
    ['email', user.email, email],
    ['phone', user.phone, phone],
    ['verified', Boolean(user.verified_at), Boolean(verifiedAt)],
    ['marketing', Boolean(user.marketing_consent_at), Boolean(marketingAt)],
  ]);
  if (user.marketing_consent_at && !marketingAt)
    await unsubscribeContact(user.email);
  return res.status(200).json({ ok: true, user: updated });
}

// Store staff always redeem for their own store; super admins pick it. One statement:
// a code can never be marked used twice.
async function redeem(admin, body, code, res) {
  const storeId =
    admin.role === 'store' ? admin.store_id : Number(body.storeId);
  if (!code || !Number.isInteger(storeId)) return fail(res, 422, 'invalid');
  const [row] = await sql`
    update codes set used_at = now(), used_store_id = ${storeId}, used_by = ${admin.email}
    where code = ${code} and user_id is not null and used_at is null
      and exists (select 1 from stores where id = ${storeId})
    returning user_id, used_at`;
  if (!row) {
    const [current] = await sql`select used_at from codes where code = ${code}`;
    return current?.used_at
      ? fail(res, 409, 'used')
      : fail(res, 404, 'not_found');
  }
  await logChanges(admin.email, row.user_id, code, [
    ['used_at', null, row.used_at],
    ['used_store_id', null, storeId],
  ]);
  return res.status(200).json({ ok: true });
}

async function undoRedeem(admin, code, res) {
  const [row] = await sql`select * from codes where code = ${code}`;
  if (!row?.used_at) return fail(res, 409, 'not_used');
  await sql`update codes set used_at = null, used_store_id = null, used_by = null
            where code = ${code}`;
  await logChanges(admin.email, row.user_id, code, [
    ['used_at', row.used_at, null],
    ['used_store_id', row.used_store_id, null],
  ]);
  return res.status(200).json({ ok: true });
}

async function fixRedeem(admin, body, code, res) {
  const storeId =
    admin.role === 'store' ? admin.store_id : Number(body.storeId);
  const usedAt = new Date(body.usedAt);
  if (
    !Number.isInteger(storeId) ||
    Number.isNaN(usedAt.getTime()) ||
    usedAt > new Date()
  )
    return fail(res, 422, 'invalid');
  const [row] = await sql`select * from codes where code = ${code}`;
  if (!row?.used_at) return fail(res, 409, 'not_used');
  const [updated] = await sql`
    update codes set used_at = ${usedAt}, used_store_id = ${storeId}
    where code = ${code} and exists (select 1 from stores where id = ${storeId})
    returning code`;
  if (!updated) return fail(res, 422, 'invalid');
  await logChanges(admin.email, row.user_id, code, [
    ['used_at', row.used_at, usedAt],
    ['used_store_id', row.used_store_id, storeId],
  ]);
  return res.status(200).json({ ok: true });
}

async function generate(admin, body, res, origin) {
  const id = Number(body.userId);
  const [user] = await sql`select * from users where id = ${id}`;
  if (!user) return fail(res, 404, 'not_found');
  let code;
  try {
    code = await assignCode(id);
  } catch {
    return fail(res, 409, 'has_code'); // unique(user_id)
  }
  if (!code) return fail(res, 409, 'soldout');
  await logChanges(admin.email, id, code.code, [['code', null, code.code]]);
  await sendCode(
    user.email,
    code.code,
    formatDiscount(code.discount_value, code.discount_unit),
    undefined,
    origin
  );
  return res.status(200).json({ ok: true, code: code.code });
}

// New string for the same pool slot (value kept), e.g. if a code leaked. Not once redeemed.
async function regenerate(admin, code, res, origin) {
  const [row] = await sql`
    select c.*, u.email from codes c left join users u on u.id = c.user_id
    where c.code = ${code}`;
  if (!row) return fail(res, 404, 'not_found');
  if (row.used_at) return fail(res, 409, 'used');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const next = newCodeString();
    try {
      // eslint-disable-next-line no-await-in-loop
      await sql`update codes set code = ${next} where id = ${row.id}`;
      // eslint-disable-next-line no-await-in-loop
      await logChanges(admin.email, row.user_id, next, [['code', code, next]]);
      if (row.email)
        // eslint-disable-next-line no-await-in-loop
        await sendCode(
          row.email,
          next,
          formatDiscount(row.discount_value, row.discount_unit),
          undefined,
          origin
        );
      return res.status(200).json({ ok: true, code: next });
    } catch (error) {
      if (error.code !== UNIQUE_VIOLATION) throw error; // collision: try another string
    }
  }
  return fail(res, 500, 'server');
}

// Pool management (super only). Only free codes (no owner) can be edited or deleted, so nobody's
// benefit changes after they received it. unit: '%' (≤ 100) or an ISO currency code.
const parseValue = (body) => {
  const value = Number(body.value);
  const unit = String(body.unit || '').toUpperCase();
  const okUnit = unit === '%' || /^[A-Z]{3}$/.test(unit);
  if (!okUnit || !(value > 0) || (unit === '%' && value > 100)) return null;
  return { value, unit };
};

async function createCodes(admin, body, res) {
  const v = parseValue(body);
  const count = Number(body.count);
  if (!v || !Number.isInteger(count) || count < 1 || count > 500)
    return fail(res, 422, 'invalid');
  let created = 0;
  // Random strings: retry the rare collision with an existing code.
  for (let tries = 0; created < count && tries < count * 3; tries += 1) {
    // eslint-disable-next-line no-await-in-loop
    const [row] = await sql`
      insert into codes (code, discount_value, discount_unit)
      values (${newCodeString()}, ${v.value}, ${v.unit})
      on conflict (code) do nothing returning code`;
    if (row) created += 1;
  }
  await logChanges(admin.email, null, null, [
    ['pool_created', null, `${created} × ${v.value} ${v.unit}`],
  ]);
  return res.status(200).json({ ok: true, created });
}

async function updateCode(admin, body, code, res) {
  const v = parseValue(body);
  if (!v) return fail(res, 422, 'invalid');
  const [old] = await sql`select * from codes where code = ${code}`;
  const [row] = await sql`
    update codes set discount_value = ${v.value}, discount_unit = ${v.unit}
    where code = ${code} and user_id is null returning code`;
  if (!row) return fail(res, 409, 'not_free');
  await logChanges(admin.email, null, code, [
    [
      'value',
      `${Number(old.discount_value)} ${old.discount_unit}`,
      `${v.value} ${v.unit}`,
    ],
  ]);
  return res.status(200).json({ ok: true });
}

async function deleteCode(admin, code, res) {
  const [row] =
    await sql`delete from codes where code = ${code} and user_id is null returning code`;
  if (!row) return fail(res, 409, 'not_free');
  await logChanges(admin.email, null, code, [['code', code, null]]);
  return res.status(200).json({ ok: true });
}

// GET ?userId= → change history. POST {action, ...} → edit. Super and store staff can edit.
export default async function handler(req, res) {
  const admin = await getAdmin(req);
  if (!admin) return fail(res, 401, 'auth');

  try {
    if (req.method === 'GET') {
      const history = await sql`
        select at, admin_email, code, field, old_value, new_value from changes
        where user_id = ${Number(req.query.userId)} order by at desc, id desc limit 50`;
      return res.status(200).json({ history });
    }
    if (req.method !== 'POST') return res.status(405).end();

    const body = req.body || {};
    const code = String(body.code || '')
      .trim()
      .toUpperCase();
    const POOL = ['create_codes', 'update_code', 'delete_code'];
    if (POOL.includes(body.action) && admin.role !== 'super')
      return fail(res, 403, 'forbidden');
    switch (body.action) {
      case 'create_codes':
        return await createCodes(admin, body, res);
      case 'update_code':
        return await updateCode(admin, body, code, res);
      case 'delete_code':
        return await deleteCode(admin, code, res);
      case 'redeem':
        return await redeem(admin, body, code, res);
      case 'save':
        return await save(admin, body, res);
      case 'undo_redeem':
        return await undoRedeem(admin, code, res);
      case 'fix_redeem':
        return await fixRedeem(admin, body, code, res);
      case 'generate':
        return await generate(admin, body, res, siteOrigin(req));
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
