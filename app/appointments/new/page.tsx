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
  const [customersResult, staffResult] = await Promise.all([
    supabase
      .from('customers')
      .select('id, name_cn, name_kr, name_en')
      .order('name_cn', { ascending: true }),
    supabase
      .from('staff')
      .select('id, name, role')
      .eq('active', true)
      .order('name', { ascending: true }),
  ]);

  if (customersResult.error) throw new Error(customersResult.error.message);
  if (staffResult.error) throw new Error(staffResult.error.message);

  return (
    <AppointmentForm
      customers={(customersResult.data ?? []).map((row) => ({
        id: row.id,
        name_cn: row.name_cn,
        name_kr: row.name_kr,
        name_en: row.name_en,
      }))}
      staff={staffResult.data ?? []}
      hasConflict={conflict === '1'}
    />
  );
}
