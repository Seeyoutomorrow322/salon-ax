'use client';

import { deleteCustomer } from '@/app/customers/actions';
import { useLanguage } from '@/i18n/LanguageProvider';
import type { CustomerAggregate } from '@/lib/supabase/consultations';
import type { LegacyCustomer } from '@/types/contract';

interface Props {
  customer: LegacyCustomer;
  aggregate: CustomerAggregate;
}

export function CustomerDetailClient({ customer, aggregate }: Props) {
  const { t } = useLanguage();

  return (
    <section>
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
        {aggregate.consultations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white py-10 text-center text-sm text-stone-500">
            {t('consultation.empty')}
          </div>
        ) : (
          <div className="grid gap-3">
            {aggregate.consultations.map((consultation) => (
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
                {consultation.photos.length ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {consultation.photos.map((photo) => (
                      <figure key={photo.id}>
                        <img
                          src={photo.publicUrl}
                          alt={photo.type === 'original' ? t('hairDesign.originalImage') : t('hairDesign.aiGenerated')}
                          className="aspect-square w-full rounded-lg bg-stone-100 object-cover"
                        />
                        <figcaption className="mt-1 text-xs text-stone-500">
                          {photo.type === 'original' ? t('hairDesign.originalImage') : t('hairDesign.aiGenerated')}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ) : null}
                {consultation.requestId ? (
                  <p className="mt-3 text-xs text-stone-500">
                    requestId: {consultation.requestId}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-lg font-semibold text-stone-900">{t('sidebar.appointment')}</h2>
          {aggregate.appointments.length ? (
            <ul className="space-y-2">
              {aggregate.appointments.map((appointment) => (
                <li key={appointment.id} className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
                  <div>{new Date(appointment.scheduledAt).toLocaleString()}</div>
                  <div className="mt-1 text-xs text-stone-500">
                    {appointment.status} · stylist {appointment.stylistId}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-lg border border-dashed border-stone-300 bg-white p-4 text-sm text-stone-500">-</p>}
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold text-stone-900">{t('sidebar.visit')}</h2>
          {aggregate.visits.length ? (
            <ul className="space-y-2">
              {aggregate.visits.map((visit) => (
                <li key={visit.id} className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
                  <div>{new Date(visit.visitedAt).toLocaleDateString()}</div>
                  <div className="mt-1">{visit.serviceSummary || visit.notes || '-'}</div>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-lg border border-dashed border-stone-300 bg-white p-4 text-sm text-stone-500">-</p>}
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold text-stone-900">{t('sidebar.transaction')}</h2>
          {aggregate.transactions.length ? (
            <ul className="space-y-2">
              {aggregate.transactions.map((transaction) => (
                <li key={transaction.id} className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
                  <div>
                    {transaction.amount.toLocaleString()} {transaction.currency}
                  </div>
                  <div className="mt-1 text-xs text-stone-500">
                    {new Date(transaction.paidAt).toLocaleString()}
                    {transaction.notes ? ` · ${transaction.notes}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-lg border border-dashed border-stone-300 bg-white p-4 text-sm text-stone-500">-</p>}
        </div>
      </section>
    </section>
  );
}
