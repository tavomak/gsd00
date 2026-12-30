-- CASSÉTICA: QR → registro → código → la tienda recibe el cassette y entrega un beneficio.
-- See .agents/specs/cassetica-qr.md
-- Idempotent: safe to run again on any Neon branch (SQL Editor or a one-off script).
-- A DB created before the benefits model (2026-12-30, empty pilot tables) needs first:
--   drop table if exists changes, codes, users cascade;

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
  qr_ref text,
  locale text not null default 'es' check (locale in ('es', 'en')),  -- for emails
  created_at timestamptz not null default now()
);

-- Common catalogue: store staff pick one when they take a cassette back.
create table if not exists benefits (
  id serial primary key,
  name text not null check (length(name) between 2 and 100),
  description text not null default '',  -- what the person gets / how the store hands it over
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- One code per cycle (scan → register → return the cassette). A person may have many over
-- time, but only one active (not redeemed) at a time: codes_one_active.
create table if not exists codes (
  id serial primary key,
  code text not null unique,
  user_id int not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  sent_at timestamptz,                   -- last code email (resend cooldown)
  used_at timestamptz,
  used_store_id int references stores(id),
  used_by text,
  benefit_id int references benefits(id) on delete set null,
  benefit_name text,                     -- copy at redemption: the record survives edits
  check (used_at is null or (used_store_id is not null and benefit_name is not null))
);
create unique index if not exists codes_one_active on codes (user_id) where used_at is null;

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
