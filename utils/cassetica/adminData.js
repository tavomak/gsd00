import sql from '@/utils/cassetica/db';

// One code with its person and redemption, as AdminDetail shows it.
const DETAIL = sql`
  select c.id as code_id, c.code, c.created_at as code_created_at, c.used_at,
         c.used_store_id, c.benefit_id, c.benefit_name, s.name as store,
         u.id as user_id, u.name, u.email, u.phone, u.marketing_consent_at
  from codes c
  join users u on u.id = c.user_id
  left join stores s on s.id = c.used_store_id`;

export const detailByCode = (code) => sql`${DETAIL} where c.code = ${code}`;

// A person and all their codes (one per cycle), active first, then newest.
export const codesByUser = (id) =>
  sql`${DETAIL} where u.id = ${id} order by (c.used_at is null) desc, c.used_at desc`;

export const userById = (id) => sql`
  select id as user_id, name, email, phone, marketing_consent_at, created_at, qr_ref
  from users where id = ${id}`;

export const allStores = () =>
  sql`select id, name, city from stores order by name`;

// Catalogue for the redemption form (active only; the fix form adds the recorded one).
export const allBenefits = () =>
  sql`select id, name, description, active from benefits order by active desc, name`;
