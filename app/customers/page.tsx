import { createClient } from '@/lib/supabase/server';
import type { LegacyCustomer } from '@/types/contract';
import { CustomersPageClient } from '@/components/CustomersPageClient';

export const dynamic = 'force-dynamic';

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from('customers')
    .select('id, name_cn, name_kr, name_en, phone, email, birthday, notes, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (q?.trim()) {
    const term = `%${q.trim()}%`;
    query = query.or(
      `name_cn.ilike.${term},name_kr.ilike.${term},name_en.ilike.${term},phone.ilike.${term},email.ilike.${term}`,
    );
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const customers: LegacyCustomer[] = (data ?? []).map((row) => ({
    id: row.id,
    name_cn: row.name_cn,
    name_kr: row.name_kr,
    name_en: row.name_en,
    phone: row.phone,
    email: row.email,
    birthday: row.birthday,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  return <CustomersPageClient customers={customers} initialQuery={q ?? ''} />;
}
