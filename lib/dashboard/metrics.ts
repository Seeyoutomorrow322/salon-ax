import { createClient } from '@/lib/supabase/server';

export async function getCustomerCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from('customers')
    .select('id', { count: 'exact', head: true });

  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function getTodayAppointmentCount(date = new Date()): Promise<number> {
  const supabase = await createClient();
  const dateKey =
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const start = `${dateKey}T00:00:00.000Z`;
  const end = `${dateKey}T23:59:59.999Z`;

  const { count, error } = await supabase
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .gte('scheduled_at', start)
    .lte('scheduled_at', end)
    .neq('status', 'cancelled');

  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function getCompletedConsultationCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from('consultations')
    .select('id', { count: 'exact', head: true })
    .in('status', ['done', 'completed', 'saved']);

  if (error) {
    if (error.code === '42P01') return 0;
    throw new Error(error.message);
  }
  return count ?? 0;
}

export async function getSimulatedRevenue(): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('transactions')
    .select('amount');

  if (error) {
    return 0;
  }

  return (data ?? []).reduce(
    (total, row) => total + Number(row.amount ?? 0),
    0,
  );
}
