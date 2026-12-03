'use client';

import { CustomerForm } from '@/components/CustomerForm';
import { useLanguage } from '@/i18n/LanguageProvider';

export default function NewCustomerPage() {
  const { t } = useLanguage();

  return (
    <section className="page-glass">
      <h1 className="mb-6 text-2xl font-semibold text-stone-900">{t('customer.new')}</h1>
      <CustomerForm cancelHref="/customers" />
    </section>
  );
}
