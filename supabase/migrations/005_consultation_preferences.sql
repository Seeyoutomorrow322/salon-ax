alter table public.consultations
  add column if not exists preferences jsonb not null default '{}'::jsonb;
