import { createClient } from './server';
import type { LegacyConsultation } from '@/types/contract';

export type ConsultationRow = LegacyConsultation & {
  id: string;
  customerId: string;
  photoRef: string | null;
  chosenStyle: string | null;
  suggestions: string[];
  status: string;
};

export async function getConsultationsByCustomer(
  customerId: string,
): Promise<ConsultationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('consultations')
    .select(
      'id, customer_id, photo_ref, chosen_style, suggestions, status, created_at, updated_at',
    )
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  if (error) {
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    photoRef: row.photo_ref,
    chosenStyle: row.chosen_style,
    suggestions: Array.isArray(row.suggestions)
      ? row.suggestions.filter((item): item is string => typeof item === 'string')
      : [],
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }));
}
