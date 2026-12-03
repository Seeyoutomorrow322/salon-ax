create table if not exists public.membership_accounts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customers(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  tier text not null default 'standard'
    check (tier in ('standard', 'silver', 'gold', 'platinum')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  phone text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_name_not_empty check (length(trim(name)) > 0),
  constraint staff_role_not_empty check (length(trim(role)) > 0)
);

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default '',
  quantity numeric(12, 2) not null default 0 check (quantity >= 0),
  unit text not null default '件',
  low_stock_threshold numeric(12, 2) not null default 1
    check (low_stock_threshold >= 0),
  unit_cost numeric(12, 2) not null default 0 check (unit_cost >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inventory_item_name_not_empty check (length(trim(name)) > 0)
);

create table if not exists public.salon_settings (
  id integer primary key check (id = 1),
  salon_name text not null default 'Salon-AX',
  currency text not null default 'CNY'
    check (currency in ('KRW', 'CNY', 'USD')),
  low_stock_threshold numeric(12, 2) not null default 1
    check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

insert into public.salon_settings (id, salon_name, currency, low_stock_threshold)
values (1, 'Salon-AX', 'CNY', 1)
on conflict (id) do nothing;

create index if not exists membership_accounts_customer_id_idx
  on public.membership_accounts(customer_id);
create index if not exists inventory_items_name_idx
  on public.inventory_items(name);

create or replace function public.get_business_report(
  p_start timestamptz,
  p_end timestamptz
)
returns table (
  revenue_by_currency jsonb,
  payment_count bigint,
  new_customer_count bigint,
  appointment_count bigint,
  visit_count bigint
)
language sql
stable
as $$
  select
    coalesce((
      select jsonb_object_agg(revenue.currency, revenue.amount)
      from (
        select t.currency, sum(t.amount) as amount
        from public.transactions t
        where t.paid_at >= p_start and t.paid_at < p_end
        group by t.currency
      ) as revenue
    ), '{}'::jsonb) as revenue_by_currency,
    (
      select count(*)
      from public.transactions t
      where t.paid_at >= p_start and t.paid_at < p_end
    ) as payment_count,
    (
      select count(*)
      from public.customers c
      where c.created_at >= p_start and c.created_at < p_end
    ) as new_customer_count,
    (
      select count(*)
      from public.appointments a
      where a.scheduled_at >= p_start and a.scheduled_at < p_end
        and a.status <> 'cancelled'
    ) as appointment_count,
    (
      select count(*)
      from public.visits v
      where v.visited_at >= p_start and v.visited_at < p_end
    ) as visit_count;
$$;
