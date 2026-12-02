import { createClient } from '@/lib/supabase/server';
import { AppointmentForm } from '@/components/AppointmentForm';

export const dynamic = 'force-dynamic';

export default async function NewAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ conflict?: string }>;
}) {
  const { conflict } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('customers')
    .select('id, name_cn, name_kr, name_en')
    .order('name_cn', { ascending: true });

  if (error) throw new Error(error.message);

  return (
    <AppointmentForm
      customers={(data ?? []).map((row) => ({
        id: row.id,
        name_cn: row.name_cn,
        name_kr: row.name_kr,
        name_en: row.name_en,
      }))}
      hasConflict={conflict === '1'}
    />
  );
}
