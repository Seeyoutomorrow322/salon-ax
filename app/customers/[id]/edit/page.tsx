import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { LegacyCustomer } from '@/types/contract';
import { CustomerEditPageClient } from '@/components/CustomerEditPageClient';

export const dynamic = 'force-dynamic';

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('customers')
    .select('id, name_cn, name_kr, name_en, phone, email, birthday, notes, created_at, updated_at')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) notFound();

  const customer: LegacyCustomer = {
    id: data.id,
    name_cn: data.name_cn,
    name_kr: data.name_kr,
    name_en: data.name_en,
    phone: data.phone,
    email: data.email,
    birthday: data.birthday,
    notes: data.notes,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };

  return <CustomerEditPageClient customer={customer} />;
}
