'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { checkAppointmentConflict } from '@/lib/appointments/conflict';

export async function createAppointment(formData: FormData) {
  const payload = {
    customer_id: String(formData.get('customerId') ?? ''),
    stylist_id: String(formData.get('stylistId') ?? ''),
    scheduled_at: String(formData.get('scheduledAt') ?? ''),
    ends_at: String(formData.get('endsAt') ?? ''),
    status: 'pending',
    notes: String(formData.get('notes') ?? '').trim() || null,
  };

  if (!payload.customer_id || !payload.stylist_id) {
    throw new Error('Customer and stylist are required');
  }

  const proposedStart = new Date(payload.scheduled_at);
  const proposedEnd = new Date(payload.ends_at);
  if (
    !payload.scheduled_at ||
    !payload.ends_at ||
    Number.isNaN(proposedStart.getTime()) ||
    Number.isNaN(proposedEnd.getTime()) ||
    proposedEnd <= proposedStart
  ) {
    throw new Error('Invalid appointment time range');
  }

  const supabase = await createClient();
  const { data: stylist, error: stylistError } = await supabase
    .from('staff')
    .select('id')
    .eq('id', payload.stylist_id)
    .eq('active', true)
    .maybeSingle();
  if (stylistError) throw new Error(stylistError.message);
  if (!stylist) throw new Error('An active stylist is required');

  const { data: existing, error } = await supabase
    .from('appointments')
    .select('stylist_id, scheduled_at, ends_at, status')
    .eq('stylist_id', payload.stylist_id)
    .neq('status', 'cancelled');

  if (error) throw new Error(error.message);

  const hasConflict = checkAppointmentConflict(
    {
      stylistId: payload.stylist_id,
      scheduledAt: payload.scheduled_at,
      endsAt: payload.ends_at,
      status: 'pending',
    },
    (existing ?? []).map((row) => ({
      stylistId: row.stylist_id,
      scheduledAt: row.scheduled_at,
      endsAt: row.ends_at,
      status: row.status as 'pending' | 'confirmed' | 'done' | 'cancelled',
    })),
  );

  if (hasConflict) {
    redirect('/appointments/new?conflict=1');
  }

  const { error: insertError } = await supabase
    .from('appointments')
    .insert(payload);
  if (insertError) throw new Error(insertError.message);

  revalidatePath('/appointments');
  redirect('/appointments');
}
