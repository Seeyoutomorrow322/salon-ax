'use client';

import { deleteCustomer } from '@/app/customers/actions';
import { useLanguage } from '@/i18n/LanguageProvider';
import type { ConsultationRow } from '@/lib/supabase/consultations';
import type { Customer } from '@/types/contract';

interface Props {
  customer: Customer;
  consultations: ConsultationRow[];
}

export function CustomerDetailClient({ customer, consultations }: Props) {
  const { t } = useLanguage();

  return (
    <section className="page-glass">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-stone-900">{t('customer.details')}</h1>
        <div className="flex gap-2">
          <a href={`/customers/${customer.id}/edit`} className="rounded-lg border border-stone-300 px-4 py-2 text-sm">
            {t('common.edit')}
          </a>
          <form action={deleteCustomer}>
            <input type="hidden" name="id" value={customer.id} />
            <button
              type="submit"
              onClick={(event) => {
                if (!window.confirm(t('customer.deleteConfirm'))) event.preventDefault();
              }}
              className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-600"
            >
              {t('common.delete')}
            </button>
          </form>
        </div>
      </div>

      <dl className="mb-8 grid max-w-3xl grid-cols-1 gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 sm:grid-cols-2">
        {[
          [t('customer.nameCn'), customer.name_cn],
          [t('customer.nameKr'), customer.name_kr],
          [t('customer.nameEn'), customer.name_en],
          [t('customer.phone'), customer.phone],
          [t('customer.email'), customer.email],
          [t('customer.birthday'), customer.birthday],
        ].map(([label, value]) => (
          <div key={label} className="bg-white px-4 py-3">
            <dt className="text-xs text-stone-500">{label}</dt>
            <dd className="mt-1 text-sm text-stone-900">{value || '-'}</dd>
          </div>
        ))}
        <div className="bg-white px-4 py-3 sm:col-span-2">
          <dt className="text-xs text-stone-500">{t('customer.notes')}</dt>
          <dd className="mt-1 whitespace-pre-wrap text-sm text-stone-900">{customer.notes || '-'}</dd>
        </div>
      </dl>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-stone-900">{t('consultation.title')}</h2>
        {consultations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white py-10 text-center text-sm text-stone-500">
            {t('consultation.empty')}
          </div>
        ) : (
          <div className="grid gap-3">
            {consultations.map((consultation) => (
              <article key={consultation.id} className="rounded-xl border border-stone-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-stone-500">{consultation.status}</span>
                  <time className="text-xs text-stone-400">
                    {new Date(consultation.created_at).toLocaleDateString()}
                  </time>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-stone-500">{t('consultation.photo')}</dt>
                    <dd className="mt-1 break-all text-stone-900">{consultation.photoRef || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">{t('consultation.style')}</dt>
                    <dd className="mt-1 text-stone-900">{consultation.chosenStyle || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">{t('consultation.suggestions')}</dt>
                    <dd className="mt-1 text-stone-900">
                      {consultation.suggestions.length
                        ? consultation.suggestions.join(', ')
                        : '-'}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
