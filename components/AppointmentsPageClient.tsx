'use client';

import { useLanguage } from '@/i18n/LanguageProvider';
import type { Appointment } from '@/types/contract';

interface Props {
  appointments: Appointment[];
  staff: Array<{ id: string; name: string }>;
  selectedDate: string;
}

export function AppointmentsPageClient({ appointments, staff, selectedDate }: Props) {
  const { t, lang } = useLanguage();
  const staffNames = new Map(staff.map((person) => [person.id, person.name]));

  const statusLabel: Record<Appointment['status'], string> = {
    pending: t('appointment.pending'),
    confirmed: t('appointment.confirmed'),
    done: t('appointment.done'),
    cancelled: t('appointment.cancelled'),
  };

  return (
    <section className="page-glass">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-stone-900">
          {t('title.appointment')}
        </h1>
        <a
          href="/appointments/new"
          className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white"
        >
          {t('common.add')}
        </a>
      </div>

      <form className="mb-5 flex max-w-sm items-end gap-2" method="get">
        <label className="flex flex-1 flex-col gap-1.5 text-sm text-stone-700">
          {t('appointment.date')}
          <input
            type="date"
            name="date"
            defaultValue={selectedDate}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5"
          />
        </label>
        <button type="submit" className="rounded-lg border border-stone-300 px-4 py-2.5 text-sm">
          {t('common.search')}
        </button>
      </form>

      {appointments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white py-16 text-center text-sm text-stone-500">
          {t('appointment.noResults')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
              <tr>
                <th className="px-4 py-3">{t('appointment.customer')}</th>
                <th className="px-4 py-3">{t('appointment.stylist')}</th>
                <th className="px-4 py-3">{t('appointment.start')}</th>
                <th className="px-4 py-3">{t('appointment.end')}</th>
                <th className="px-4 py-3">{t('appointment.status')}</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((appointment) => (
                <tr key={appointment.id} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3 font-medium">{appointment.customerId}</td>
                  <td className="px-4 py-3">
                    {staffNames.get(appointment.stylistId) || t('appointment.unknownStylist')}
                  </td>
                  <td className="px-4 py-3">
                    {new Date(appointment.scheduledAt).toLocaleString(
                      lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'en-US',
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {new Date(appointment.endsAt).toLocaleString(
                      lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'en-US',
                    )}
                  </td>
                  <td className="px-4 py-3">{statusLabel[appointment.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
