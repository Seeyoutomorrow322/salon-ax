'use client';

import { useLanguage } from '@/i18n/LanguageProvider';
import type { I18nKey } from '@/i18n/dict';

export function ModulePlaceholder({ titleKey }: { titleKey: I18nKey }) {
  const { t } = useLanguage();

  return (
    <section className="mx-auto max-w-4xl">
      <header className="mb-6">
        <p className="text-sm text-stone-500">Salon-AX / P2</p>
        <h1 className="mt-1 text-2xl font-semibold text-stone-900">
          {t(titleKey)}
        </h1>
      </header>

      <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8">
        <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
          {t('common.unimplemented')}
        </span>
        <p className="mt-4 text-sm leading-6 text-stone-600">
          {t('module.pendingDescription')}
        </p>
      </div>
    </section>
  );
}
