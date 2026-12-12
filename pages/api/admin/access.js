import sql from '@/utils/cassetica/db';
import { getAdmin } from '@/utils/cassetica/session';

// Panel-wide access management (all projects), super admins only.
// POST {action, ...}: save_admin {email, role, storeId?} (create or update), remove_admin {email},
// add_store {name, city?}, remove_store {id}.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FK_VIOLATION = '23503';

const fail = (res, status, error) => res.status(status).json({ error });

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const admin = await getAdmin(req);
  if (admin?.role !== 'super') return fail(res, 403, 'forbidden');

  const body = req.body || {};
  const email = String(body.email || '')
    .trim()
    .toLowerCase();
  // Never let a super lock themselves out (removing or demoting their own access).
  const isSelf = email === admin.email;

  try {
    switch (body.action) {
      case 'save_admin': {
        const role = body.role === 'store' ? 'store' : 'super';
        const storeId = role === 'store' ? Number(body.storeId) : null;
        if (!EMAIL.test(email) || email.length > 200)
          return fail(res, 422, 'email');
        if (role === 'store' && !Number.isInteger(storeId))
          return fail(res, 422, 'store');
        if (isSelf && role !== 'super') return fail(res, 409, 'self');
        const [row] = await sql`
          insert into admins (email, role, store_id)
          select ${email}, ${role}, ${storeId}
          where ${storeId}::int is null or exists (select 1 from stores where id = ${storeId})
          on conflict (email) do update set role = excluded.role, store_id = excluded.store_id
          returning email`;
        if (!row) return fail(res, 422, 'store');
        return res.status(200).json({ ok: true });
      }
      case 'remove_admin':
        if (isSelf) return fail(res, 409, 'self');
        await sql`delete from admins where email = ${email}`;
        return res.status(200).json({ ok: true });
      case 'add_store': {
        const name = String(body.name || '').trim();
        const city = String(body.city || '').trim() || null;
        if (name.length < 2 || name.length > 100)
          return fail(res, 422, 'store_name');
        await sql`insert into stores (name, city) values (${name}, ${city})`;
        return res.status(200).json({ ok: true });
      }
      case 'remove_store':
        // FK: a store with staff or redemptions can't be deleted (history must stay intact).
        await sql`delete from stores where id = ${Number(body.id)}`;
        return res.status(200).json({ ok: true });
      default:
        return fail(res, 422, 'action');
    }
  } catch (error) {
    if (error.code === FK_VIOLATION) return fail(res, 409, 'store_in_use');
    console.error('Admin access update failed', error);
    return fail(res, 500, 'server');
  }
}
