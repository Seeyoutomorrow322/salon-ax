create extension if not exists pgcrypto;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name_cn text not null,
  name_kr text not null,
  name_en text not null,
  phone text,
  email text,
  birthday date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  stylist_id uuid not null,
  scheduled_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'done', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_valid_time_range check (ends_at > scheduled_at)
);

create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  appointment_id uuid references public.appointments(id) on delete set null,
  visited_at timestamptz not null default now(),
  service_summary text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  appointment_id uuid references public.appointments(id) on delete set null,
  visit_id uuid references public.visits(id) on delete set null,
  amount numeric(12, 2) not null,
  currency text not null default 'KRW',
  paid_at timestamptz not null default now(),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_amount_not_negative check (amount >= 0)
);

-- Maintained by 서주영. CRM code may reference this table but may not alter it.
create table if not exists public.consultations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  photo_ref text,
  chosen_style text,
  suggestions jsonb not null default '[]'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.generated_assets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  consultation_id uuid not null references public.consultations(id) on delete cascade,
  kind text not null,
  storage_path text not null,
  mime_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists appointments_customer_id_idx
  on public.appointments(customer_id);
create index if not exists appointments_scheduled_at_idx
  on public.appointments(scheduled_at);
create index if not exists visits_customer_id_idx
  on public.visits(customer_id);
create index if not exists visits_appointment_id_idx
  on public.visits(appointment_id);
create index if not exists transactions_customer_id_idx
  on public.transactions(customer_id);
create index if not exists consultations_customer_id_idx
  on public.consultations(customer_id);
create index if not exists generated_assets_customer_id_idx
  on public.generated_assets(customer_id);
create index if not exists generated_assets_consultation_id_idx
  on public.generated_assets(consultation_id);
