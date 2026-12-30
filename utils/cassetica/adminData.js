import sql from '@/utils/cassetica/db';

// One registration with its code and redemption, as AdminDetail shows it.
// Looked up by code (redemption page) or by person (registration page).
export const detailByCode = (code) => sql`
  select c.code, c.discount_value, c.discount_unit, c.used_at, c.used_store_id,
         s.name as store, u.id as user_id, u.name, u.email, u.phone,
         u.verified_at, u.marketing_consent_at
  from codes c
  left join users u on u.id = c.user_id
  left join stores s on s.id = c.used_store_id
  where c.code = ${code}`;

export const detailByUser = (id) => sql`
  select c.code, c.discount_value, c.discount_unit, c.used_at, c.used_store_id,
         s.name as store, u.id as user_id, u.name, u.email, u.phone,
         u.verified_at, u.marketing_consent_at, u.created_at, u.qr_ref
  from users u
  left join codes c on c.user_id = u.id
  left join stores s on s.id = c.used_store_id
  where u.id = ${id}`;

export const allStores = () =>
  sql`select id, name, city from stores order by name`;
