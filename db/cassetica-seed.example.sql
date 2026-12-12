-- CASSÉTICA pilot seed. Copy, fill in the real data, run once in the Neon SQL Editor.

-- 1. Stores
insert into stores (name, city) values
  ('Disquería Ejemplo', 'Santiago');

-- 2. Admins (emails in lowercase). 'super' sees everything; 'store' only searches and redeems.
insert into admins (email, role, store_id) values
  ('admin@example.com', 'super', null),
  ('staff@example.com', 'store', (select id from stores where name = 'Disquería Ejemplo'));

-- 3. Code pool: one insert per value. Codes are handed out by ascending id (insertion order),
--    unless the assignment query in pages/[site]/cassetica/codigo.js is switched to random().
insert into codes (code, discount_value, discount_unit)
select 'CASS-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)), 20, '%'
from generate_series(1, 50);
