-- CASSÉTICA: QR → registro → código de descuento. See .agents/specs/cassetica-qr.md
-- Idempotent: safe to run again on any Neon branch (SQL Editor or a one-off script).

create table if not exists stores (
  id serial primary key,
  name text not null,
  city text,
  created_at timestamptz not null default now()
);

create table if not exists admins (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('super', 'store')),
  store_id int references stores(id),
  check (role = 'super' or store_id is not null)
);

create table if not exists users (
  id serial primary key,
  name text not null,
  email text not null unique check (email = lower(email)),
  phone text not null,
  consent_at timestamptz not null,       -- privacy accepted (required)
  marketing_consent_at timestamptz,      -- news opt-in (optional)
  verified_at timestamptz,
  qr_ref text,
  created_at timestamptz not null default now()
);

create table if not exists codes (
  id serial primary key,
  code text not null unique,
  discount_value numeric not null check (discount_value > 0),
  discount_unit text not null,
  user_id int unique references users(id),
  assigned_at timestamptz,
  used_at timestamptz,
  used_store_id int references stores(id),
  used_by text,
  check (used_at is null or user_id is not null)
);

-- Admin edit history (who changed what, when). Values stored as text.
create table if not exists changes (
  id serial primary key,
  at timestamptz not null default now(),
  admin_email text not null,
  user_id int references users(id) on delete set null,
  code text,
  field text not null,
  old_value text,
  new_value text
);
create index if not exists changes_user_id_idx on changes (user_id);

-- Admin login one-time codes (hashed). One pending code per email; max 5 attempts.
create table if not exists admin_codes (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0
);
