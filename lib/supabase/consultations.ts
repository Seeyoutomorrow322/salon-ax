import { createClient } from './server';
import type { HairstyleRecommendation, LegacyConsultationView } from '@/types/contract';

export interface ConsultationPhotoRow {
  id: string;
  type: 'original' | 'result';
  storagePath: string;
  publicUrl: string;
}

export type ConsultationRow = LegacyConsultationView & {
  id: string;
  customerId: string;
  photoRef: string | null;
  chosenStyle: string | null;
  suggestions: string[];
  status: string;
  preferences: Record<string, unknown>;
  recommendations: HairstyleRecommendation[];
  requestId: string | null;
  photos: ConsultationPhotoRow[];
};

export interface CustomerAggregate {
  consultations: ConsultationRow[];
  appointments: Array<{
    id: string;
    stylistId: string;
    scheduledAt: string;
    endsAt: string;
    status: string;
  }>;
  visits: Array<{
    id: string;
    visitedAt: string;
    serviceSummary: string | null;
    notes: string | null;
  }>;
  transactions: Array<{
    id: string;
    amount: number;
    currency: string;
    paidAt: string;
    notes: string | null;
  }>;
}

export async function getCustomerAggregate(
  customerId: string,
): Promise<CustomerAggregate> {
  const supabase = await createClient();
  const [consultationsResult, photosResult, appointmentsResult, visitsResult, transactionsResult] =
    await Promise.all([
      supabase
        .from('consultations')
        .select(
          'id, customer_id, photo_ref, chosen_style, selected_style, suggestions, preferences_json, recommendations_json, status, request_id, created_at, updated_at',
        )
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false }),
      supabase
        .from('photos')
        .select('id, consultation_id, type, storage_path')
        .eq('customer_id', customerId),
      supabase
        .from('appointments')
        .select('id, stylist_id, scheduled_at, ends_at, status')
        .eq('customer_id', customerId)
        .order('scheduled_at', { ascending: false }),
      supabase
        .from('visits')
        .select('id, visited_at, service_summary, notes')
        .eq('customer_id', customerId)
        .order('visited_at', { ascending: false }),
      supabase
        .from('transactions')
        .select('id, amount, currency, paid_at, notes')
        .eq('customer_id', customerId)
        .order('paid_at', { ascending: false }),
    ]);

  const failedQuery = [
    consultationsResult.error,
    photosResult.error,
    appointmentsResult.error,
    visitsResult.error,
    transactionsResult.error,
  ].find(Boolean);
  if (failedQuery) throw new Error(failedQuery.message);

  const photosByConsultation = new Map<string, ConsultationPhotoRow[]>();
  for (const photo of photosResult.data ?? []) {
    const photos = photosByConsultation.get(photo.consultation_id) ?? [];
    const { data } = supabase.storage
      .from('customer-photos')
      .getPublicUrl(photo.storage_path);
    photos.push({
      id: photo.id,
      type: photo.type,
      storagePath: photo.storage_path,
      publicUrl: data.publicUrl,
    });
    photosByConsultation.set(photo.consultation_id, photos);
  }

  return {
    consultations: (consultationsResult.data ?? []).map((row) => {
      const recommendations = Array.isArray(row.recommendations_json)
        ? row.recommendations_json.filter(
            (item): item is HairstyleRecommendation =>
              Boolean(
                item &&
                  typeof item.style === 'string' &&
                  typeof item.reason === 'string' &&
                  typeof item.caution === 'string',
              ),
          )
        : [];
      return {
        id: row.id,
        customerId: row.customer_id,
        photoRef: row.photo_ref,
        chosenStyle: row.selected_style || row.chosen_style,
        suggestions: recommendations.map((item) => item.style),
        status: row.status,
        preferences:
          row.preferences_json &&
          typeof row.preferences_json === 'object' &&
          !Array.isArray(row.preferences_json)
            ? row.preferences_json
            : {},
        recommendations,
        requestId: row.request_id,
        photos: photosByConsultation.get(row.id) ?? [],
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    }),
    appointments: (appointmentsResult.data ?? []).map((row) => ({
      id: row.id,
      stylistId: row.stylist_id,
      scheduledAt: row.scheduled_at,
      endsAt: row.ends_at,
      status: row.status,
    })),
    visits: (visitsResult.data ?? []).map((row) => ({
      id: row.id,
      visitedAt: row.visited_at,
      serviceSummary: row.service_summary,
      notes: row.notes,
    })),
    transactions: (transactionsResult.data ?? []).map((row) => ({
      id: row.id,
      amount: Number(row.amount),
      currency: row.currency,
      paidAt: row.paid_at,
      notes: row.notes,
    })),
  };
}
