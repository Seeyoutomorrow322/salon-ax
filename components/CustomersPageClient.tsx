'use client';

import { useLanguage } from '@/i18n/LanguageProvider';
import type { Customer } from '@/types/contract';

interface Props {
  customers: Customer[];
  initialQuery: string;
}

export function CustomersPageClient({ customers, initialQuery }: Props) {
  const { t } = useLanguage();

  return (
    <section className="page-glass">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900">{t('title.customer')}</h1>
        <a href="/customers/new" className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white">
          {t('common.add')}
        </a>
      </div>

      <form className="mb-5 flex max-w-xl gap-2" method="get">
        <input
          name="q"
          defaultValue={initialQuery}
          placeholder={t('common.search')}
          className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-stone-500"
        />
        <button type="submit" className="rounded-lg border border-stone-300 px-4 py-2 text-sm">
          {t('common.search')}
        </button>
      </form>

      {customers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white py-16 text-center text-sm text-stone-500">
          {t('customer.noResults')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
              <tr>
                <th className="px-4 py-3">{t('customer.nameCn')}</th>
                <th className="px-4 py-3">{t('customer.nameKr')}</th>
                <th className="px-4 py-3">{t('customer.nameEn')}</th>
                <th className="px-4 py-3">{t('customer.phone')}</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <a className="font-medium text-stone-900" href={`/customers/${customer.id}`}>
                      {customer.name_cn}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-stone-600">{customer.name_kr}</td>
                  <td className="px-4 py-3 text-stone-600">{customer.name_en}</td>
                  <td className="px-4 py-3 text-stone-600">{customer.phone ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
