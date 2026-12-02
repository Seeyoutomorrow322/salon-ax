alter table public.consultations
  add column if not exists appointment_id uuid
    references public.appointments(id) on delete set null,
  add column if not exists preferences_json jsonb not null default '{}'::jsonb,
  add column if not exists recommendations_json jsonb not null default '[]'::jsonb,
  add column if not exists selected_style text,
  add column if not exists error_message text,
  add column if not exists request_id uuid;

update public.consultations
set
  selected_style = coalesce(selected_style, chosen_style),
  status = case when status = 'saved' then 'completed' else status end;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'consultations_status_frozen_check'
      and conrelid = 'public.consultations'::regclass
  ) then
    alter table public.consultations
      add constraint consultations_status_frozen_check
      check (status in (
        'pending',
        'recommending',
        'recommended',
        'transforming',
        'completed',
        'failed'
      ));
  end if;
end
$$;

create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  photo_consent boolean not null,
  consented_at timestamptz not null default now()
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  consultation_id uuid not null references public.consultations(id) on delete cascade,
  type text not null check (type in ('original', 'result')),
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists consultations_appointment_id_idx
  on public.consultations(appointment_id);
create index if not exists consents_customer_id_idx
  on public.consents(customer_id);
create index if not exists photos_customer_id_idx
  on public.photos(customer_id);
create index if not exists photos_consultation_id_idx
  on public.photos(consultation_id);

insert into public.photos (customer_id, consultation_id, type, storage_path)
select consultation.customer_id, consultation.id, 'original', consultation.photo_ref
from public.consultations as consultation
where consultation.photo_ref is not null
  and not exists (
    select 1
    from public.photos as photo
    where photo.consultation_id = consultation.id
      and photo.type = 'original'
      and photo.storage_path = consultation.photo_ref
  );

insert into public.photos (customer_id, consultation_id, type, storage_path)
select asset.customer_id, asset.consultation_id, 'result', asset.storage_path
from public.generated_assets as asset
where asset.kind = 'hairstyle'
  and not exists (
    select 1
    from public.photos as photo
    where photo.consultation_id = asset.consultation_id
      and photo.type = 'result'
      and photo.storage_path = asset.storage_path
  );
