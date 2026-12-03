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

export async function getSimulatedRevenue(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_business_report', {
    p_start: '1970-01-01T00:00:00.000Z',
    p_end: '9999-01-01T00:00:00.000Z',
  });

  if (error) {
    throw new Error(error.message);
  }

  const totals = data?.[0]?.revenue_by_currency;
  return totals && typeof totals === 'object' ? totals : {};
}
