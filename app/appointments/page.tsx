import { createClient } from '@/lib/supabase/server';
import { AppointmentsPageClient } from '@/components/AppointmentsPageClient';
import type { Appointment } from '@/types/contract';

export const dynamic = 'force-dynamic';

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;
  const supabase = await createClient();
  const selectedDate =
    date && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? date
      : new Date().toISOString().slice(0, 10);
  const start = `${selectedDate}T00:00:00.000Z`;
  const end = `${selectedDate}T23:59:59.999Z`;

  const [appointmentsResult, staffResult] = await Promise.all([
    supabase
      .from('appointments')
      .select(
        'id, customer_id, stylist_id, scheduled_at, ends_at, status, notes, created_at, updated_at',
      )
      .gte('scheduled_at', start)
      .lte('scheduled_at', end)
      .order('scheduled_at', { ascending: true }),
    supabase.from('staff').select('id, name'),
  ]);

  if (appointmentsResult.error) throw new Error(appointmentsResult.error.message);
  if (staffResult.error) throw new Error(staffResult.error.message);

  const appointments: Appointment[] = (appointmentsResult.data ?? []).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    stylistId: row.stylist_id,
    scheduledAt: row.scheduled_at,
    endsAt: row.ends_at,
    status: row.status,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));

  return (
    <AppointmentsPageClient
      appointments={appointments}
      staff={staffResult.data ?? []}
      selectedDate={selectedDate}
    />
  );
}
