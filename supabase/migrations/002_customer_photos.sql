insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'customer-photos',
  'customer-photos',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Allow anonymous uploads to customer photos"
on storage.objects;

create policy "Allow anonymous uploads to customer photos"
on storage.objects
for insert
to anon
with check (bucket_id = 'customer-photos');
