'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/i18n/LanguageProvider';

interface CustomerOption {
  id: string;
  name_cn: string;
  name_kr: string;
  name_en: string;
}

export function AppointmentForm({
  customers,
  hasConflict,
}: {
  customers: CustomerOption[];
  hasConflict: boolean;
}) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (hasConflict) {
      window.alert(t('appointment.conflict'));
    }
  }, [hasConflict, t]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setErrorMessage('');
    const values = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: values.get('customerId'),
          stylistId: values.get('stylistId'),
          scheduledAt: values.get('scheduledAt'),
          endsAt: values.get('endsAt'),
          notes: values.get('notes'),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setErrorMessage(result?.message || t('appointment.conflict'));
        return;
      }
      router.push('/appointments');
      router.refresh();
    } catch {
      setErrorMessage(t('appointment.conflict'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold text-stone-900">
        {t('appointment.new')}
      </h1>
      <form onSubmit={handleSubmit} className="grid max-w-2xl grid-cols-1 gap-5 md:grid-cols-2">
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
          <input
            name="stylistId"
            type="text"
            required
            placeholder="UUID"
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5"
          />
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

        {errorMessage ? (
          <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 md:col-span-2" role="alert">
            {errorMessage}
          </p>
        ) : null}

        <div className="flex gap-3 md:col-span-2">
          <button type="submit" disabled={isSaving} className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-50">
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
