-- CASSÉTICA pilot seed. Copy, fill in the real data, run once in the Neon SQL Editor.

-- 1. Stores
insert into stores (name, city) values
  ('Disquería Ejemplo', 'Santiago');

-- 2. Admins (emails in lowercase). 'super' sees everything; 'store' only searches and redeems.
insert into admins (email, role, store_id) values
  ('admin@example.com', 'super', null),
  ('staff@example.com', 'store', (select id from stores where name = 'Disquería Ejemplo'));

-- 3. Benefits catalogue (also editable in /admin/cassetica/beneficios).
insert into benefits (name, description) values
  ('Vinilo de regalo', 'Elige un vinilo de la selección CASSÉTICA de la tienda.'),
  ('20% en caja', 'Descuento del 20% en tu compra de hoy.');
