import { createClient } from '@/lib/supabase/server';
import { VisitsPageClient } from '@/components/VisitsPageClient';

export const dynamic = 'force-dynamic';

export default async function VisitsPage() {
  const supabase = await createClient();
  const [visitsResult, customersResult] = await Promise.all([
    supabase
      .from('visits')
      .select('id, customer_id, visited_at, service_summary, notes')
      .order('visited_at', { ascending: false }),
    supabase
      .from('customers')
      .select('id, name_cn, name_kr, name_en')
      .order('name_cn', { ascending: true }),
  ]);

  if (visitsResult.error) throw new Error(visitsResult.error.message);
  if (customersResult.error) throw new Error(customersResult.error.message);

  const customers = (customersResult.data ?? []).map((customer) => ({
    id: customer.id,
    name_cn: customer.name_cn,
    name_kr: customer.name_kr,
    name_en: customer.name_en,
  }));
  const customerNames = new Map<string, string>();
  for (const customer of customers) {
    customerNames.set(
      customer.id,
      customer.name_cn?.trim() ||
        customer.name_kr?.trim() ||
        customer.name_en?.trim() ||
        '',
    );
  }

  const visits = (visitsResult.data ?? []).map((visit) => ({
    id: visit.id,
    customerId: visit.customer_id,
    customerName: customerNames.get(visit.customer_id) || '-',
    visitedAt: visit.visited_at,
    serviceSummary: visit.service_summary,
    notes: visit.notes,
  }));

  return <VisitsPageClient visits={visits} customers={customers} />;
}
