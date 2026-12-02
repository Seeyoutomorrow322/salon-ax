import type { LegacyAppointment } from '@/types/contract';

export type AppointmentConflictRecord = Pick<
  LegacyAppointment,
  'stylistId' | 'scheduledAt' | 'endsAt' | 'status'
>;

export function checkAppointmentConflict(
  proposed: AppointmentConflictRecord,
  existing: AppointmentConflictRecord[],
): boolean {
  const proposedStart = new Date(proposed.scheduledAt).getTime();
  const proposedEnd = new Date(proposed.endsAt).getTime();

  if (
    !Number.isFinite(proposedStart) ||
    !Number.isFinite(proposedEnd) ||
    proposedEnd <= proposedStart
  ) {
    return false;
  }

  return existing.some((appointment) => {
    if (
      appointment.status === 'cancelled' ||
      appointment.stylistId !== proposed.stylistId
    ) {
      return false;
    }

    const existingStart = new Date(appointment.scheduledAt).getTime();
    const existingEnd = new Date(appointment.endsAt).getTime();
    if (!Number.isFinite(existingStart) || !Number.isFinite(existingEnd)) {
      return false;
    }

    return proposedStart < existingEnd && proposedEnd > existingStart;
  });
}
