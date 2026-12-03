'use client';

import { useEffect } from 'react';
import { createAppointment } from '@/app/appointments/actions';
import { useLanguage } from '@/i18n/LanguageProvider';

interface CustomerOption {
  id: string;
  name_cn: string;
  name_kr: string;
  name_en: string;
}

interface StaffOption {
  id: string;
  name: string;
  role: string;
}

export function AppointmentForm({
  customers,
  staff,
  hasConflict,
}: {
  customers: CustomerOption[];
  staff: StaffOption[];
  hasConflict: boolean;
}) {
  const { t, lang } = useLanguage();

  useEffect(() => {
    if (hasConflict) {
      window.alert(t('appointment.conflict'));
    }
  }, [hasConflict, t]);

  return (
    <section className="page-glass">
      <h1 className="mb-6 text-2xl font-semibold text-stone-900">
        {t('appointment.new')}
      </h1>
      <form action={createAppointment} className="glass-card grid max-w-2xl grid-cols-1 gap-5 p-5 sm:p-6 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm text-stone-700">
          {t('appointment.customer')}
          <select
            name="customerId"
            required
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5"
          >
            <option value="">-</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {lang === 'ko'
                  ? customer.name_kr
                  : lang === 'en'
                    ? customer.name_en
                    : customer.name_cn}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm text-stone-700">
          {t('appointment.stylist')}
          <select
            name="stylistId"
            required
            disabled={staff.length === 0}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 disabled:bg-stone-100"
          >
            <option value="">{t('appointment.selectStylist')}</option>
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name} · {person.role}
              </option>
            ))}
          </select>
          {staff.length === 0 && (
            <span className="text-xs text-stone-500">{t('appointment.noActiveStaff')}</span>
          )}
        </label>

        <label className="flex flex-col gap-1.5 text-sm text-stone-700">
          {t('appointment.start')}
          <input
            name="scheduledAt"
            type="datetime-local"
            required
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm text-stone-700">
          {t('appointment.end')}
          <input
            name="endsAt"
            type="datetime-local"
            required
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm text-stone-700 md:col-span-2">
          {t('customer.notes')}
          <textarea
            name="notes"
            rows={3}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5"
          />
        </label>

        <div className="flex gap-3 md:col-span-2">
          <button type="submit" className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white">
            {t('common.save')}
          </button>
          <a href="/appointments" className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700">
            {t('common.cancel')}
          </a>
        </div>
      </form>
    </section>
  );
}
