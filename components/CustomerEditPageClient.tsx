'use client';

import { useLanguage } from '@/i18n/LanguageProvider';
import type { LegacyCustomer } from '@/types/contract';
import { CustomerForm } from './CustomerForm';

export function CustomerEditPageClient({ customer }: { customer: LegacyCustomer }) {
  const { t } = useLanguage();

  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold text-stone-900">{t('customer.edit')}</h1>
      <CustomerForm customer={customer} cancelHref={`/customers/${customer.id}`} />
    </section>
  );
}
