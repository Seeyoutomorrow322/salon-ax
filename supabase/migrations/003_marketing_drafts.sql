create table if not exists public.marketing_drafts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  channel text not null
    check (channel in ('moments', 'xiaohongshu', 'followup')),
  promotion text not null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketing_drafts_promotion_not_empty check (length(trim(promotion)) > 0),
  constraint marketing_drafts_content_not_empty check (length(trim(content)) > 0)
);

create index if not exists marketing_drafts_customer_created_idx
  on public.marketing_drafts(customer_id, created_at desc);
