import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { checkAppointmentConflict } from '@/lib/appointments/conflict';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request) {
  const requestId = randomUUID();
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { code: 'INVALID_JSON', message: '请求内容无效。', requestId },
      { status: 400 },
    );
  }

  const scheduledAt = new Date(body?.scheduledAt);
  const endsAt = new Date(body?.endsAt);
  if (
    !UUID_PATTERN.test(body?.customerId || '') ||
    !UUID_PATTERN.test(body?.stylistId || '') ||
    !body?.scheduledAt ||
    !body?.endsAt ||
    Number.isNaN(scheduledAt.getTime()) ||
    Number.isNaN(endsAt.getTime()) ||
    endsAt <= scheduledAt
  ) {
    return Response.json(
      { code: 'INVALID_APPOINTMENT', message: '预约信息无效。', requestId },
      { status: 400 },
    );
  }

  try {
    const supabase = await createClient();
    const { data: existing, error: existingError } = await supabase
      .from('appointments')
      .select('stylist_id, scheduled_at, ends_at, status')
      .eq('stylist_id', body.stylistId)
      .neq('status', 'cancelled');
    if (existingError) throw existingError;

    const hasConflict = checkAppointmentConflict(
      {
        stylistId: body.stylistId,
        scheduledAt: scheduledAt.toISOString(),
        endsAt: endsAt.toISOString(),
        status: 'pending',
      },
      (existing ?? []).map((row) => ({
        stylistId: row.stylist_id,
        scheduledAt: row.scheduled_at,
        endsAt: row.ends_at,
        status: row.status,
      })),
    );
    if (hasConflict) {
      return Response.json(
        {
          code: 'TIME_CONFLICT',
          message: '该设计师在此时间段已有预约，请选择其他时间。',
          requestId,
        },
        { status: 409 },
      );
    }

    const { data, error } = await supabase
      .from('appointments')
      .insert({
        customer_id: body.customerId,
        stylist_id: body.stylistId,
        scheduled_at: scheduledAt.toISOString(),
        ends_at: endsAt.toISOString(),
        status: 'pending',
        notes: typeof body.notes === 'string' ? body.notes.trim() || null : null,
      })
      .select('id')
      .single();
    if (error || !data?.id) throw error || new Error('Appointment insert failed');

    return Response.json({ appointmentId: data.id, requestId }, { status: 201 });
  } catch (error) {
    console.error('Appointment creation failed', requestId);
    return Response.json(
      {
        code: 'APPOINTMENT_CREATE_FAILED',
        message:
          error instanceof Error ? error.message : '预约创建失败，请重试。',
        requestId,
      },
      { status: 500 },
    );
  }
}
