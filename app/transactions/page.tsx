import { createClient } from '@/lib/supabase/server';
import { TransactionsPageClient } from '@/components/TransactionsPageClient';

export const dynamic = 'force-dynamic';

export default async function TransactionsPage() {
  const supabase = await createClient();
  const [transactionsResult, customersResult, visitsResult] = await Promise.all([
    supabase
      .from('transactions')
      .select('id, customer_id, amount, paid_at, notes, visit_id')
      .order('paid_at', { ascending: false }),
    supabase
      .from('customers')
      .select('id, name_cn, name_kr, name_en')
      .order('name_cn', { ascending: true }),
    supabase
      .from('visits')
      .select('id, customer_id, visited_at, service_summary')
      .order('visited_at', { ascending: false }),
  ]);

  if (transactionsResult.error) {
    throw new Error(transactionsResult.error.message);
  }
  if (customersResult.error) throw new Error(customersResult.error.message);
  if (visitsResult.error) throw new Error(visitsResult.error.message);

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

  const transactions = (transactionsResult.data ?? []).map((transaction) => ({
    id: transaction.id,
    customerId: transaction.customer_id,
    customerName: customerNames.get(transaction.customer_id) || '-',
    amount: Number(transaction.amount ?? 0),
    paidAt: transaction.paid_at,
    notes: transaction.notes,
  }));
  const visits = (visitsResult.data ?? []).map((visit) => ({
    id: visit.id,
    customerId: visit.customer_id,
    customerName: customerNames.get(visit.customer_id) || '-',
    visitedAt: visit.visited_at,
    serviceSummary: visit.service_summary,
  }));
  const totalAmount = transactions.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  );

  return (
    <TransactionsPageClient
      transactions={transactions}
      customers={customers}
      visits={visits}
      totalAmount={totalAmount}
    />
  );
}
