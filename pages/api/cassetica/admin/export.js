import sql from '@/utils/cassetica/db';
import { getAdmin } from '@/utils/cassetica/session';
import { logChanges } from '@/utils/cassetica/codes';

const COLUMNS = [
  'name',
  'email',
  'phone',
  'created_at',
  'verified_at',
  'marketing_consent_at',
  'qr_ref',
  'code',
  'discount_value',
  'discount_unit',
  'assigned_at',
  'used_at',
  'store',
  'used_by',
];

// Quote every cell; prefix formula-like values so spreadsheets don't execute them.
const cell = (value) => {
  let s = value instanceof Date ? value.toISOString() : String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export default async function handler(req, res) {
  const admin = await getAdmin(req);
  if (admin?.role !== 'super') return res.status(403).end();

  const rows = await sql`
    select u.name, u.email, u.phone, u.created_at, u.verified_at, u.marketing_consent_at,
           u.qr_ref, c.code, c.discount_value, c.discount_unit, c.assigned_at, c.used_at,
           s.name as store, c.used_by
    from users u
    left join codes c on c.user_id = u.id
    left join stores s on s.id = c.used_store_id
    order by u.created_at`;
  // A full personal-data download: leave a trace of who took it (GDPR accountability).
  await logChanges(admin.email, null, null, [['export', null, rows.length]]);

  const csv = [COLUMNS, ...rows.map((r) => COLUMNS.map((k) => r[k]))]
    .map((r) => r.map(cell).join(','))
    .join('\r\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="cassetica-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).send(`﻿${csv}`); // BOM so Excel reads UTF-8
}
