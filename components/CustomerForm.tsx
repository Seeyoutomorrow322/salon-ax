'use client';

import { useLanguage } from '@/i18n/LanguageProvider';
import type { Customer } from '@/types/contract';
import { saveCustomer } from '@/app/customers/actions';

interface Props {
  customer?: (Customer & { birthday: string | null }) | null;
  cancelHref: string;
}

export function CustomerForm({ customer, cancelHref }: Props) {
  const { t } = useLanguage();

  return (
    <form action={saveCustomer} className="glass-card grid max-w-3xl grid-cols-1 gap-5 p-5 sm:p-6 md:grid-cols-2">
      {customer ? <input type="hidden" name="id" value={customer.id} /> : null}

      {([
        ['name_cn', t('customer.nameCn'), customer?.name_cn ?? '', true],
        ['name_kr', t('customer.nameKr'), customer?.name_kr ?? '', false],
        ['name_en', t('customer.nameEn'), customer?.name_en ?? '', false],
        ['phone', t('customer.phone'), customer?.phone ?? '', false],
        ['email', t('customer.email'), customer?.email ?? '', false],
        ['birthday', t('customer.birthday'), customer?.birthday ?? '', false],
      ] as const).map(([name, label, value, required]) => (
        <label key={name} className="flex flex-col gap-1.5 text-sm text-stone-700">
          {label}
          <input
            name={name}
            type={name === 'birthday' ? 'date' : name === 'email' ? 'email' : 'text'}
            defaultValue={value}
            required={required}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-stone-500"
          />
        </label>
      ))}

      <label className="flex flex-col gap-1.5 text-sm text-stone-700 md:col-span-2">
        {t('customer.notes')}
        <textarea
          name="notes"
          defaultValue={customer?.notes ?? ''}
          rows={4}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-stone-500"
        />
      </label>

      <div className="flex gap-3 md:col-span-2">
        <button type="submit" className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white">
          {t('common.save')}
        </button>
        <a href={cancelHref} className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700">
          {t('common.cancel')}
        </a>
      </div>
    </form>
  );
}
