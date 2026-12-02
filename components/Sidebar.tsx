'use client';

import { useLanguage } from '@/i18n/LanguageProvider';
import { I18nKey } from '@/i18n/dict';

interface MenuItem {
  key: I18nKey;
  href: string;
  implemented: boolean;
}

const menuItems: MenuItem[] = [
  { key: 'sidebar.customer', href: '/customers', implemented: true },
  { key: 'sidebar.appointment', href: '/appointments', implemented: true },
  { key: 'sidebar.visit', href: '/visits', implemented: false },
  { key: 'sidebar.transaction', href: '/transactions', implemented: false },
  { key: 'sidebar.dashboard', href: '/', implemented: true },
  { key: 'sidebar.consultation', href: '/ai-consult', implemented: true },
  { key: 'sidebar.marketing', href: '/marketing', implemented: false },
  { key: 'sidebar.membership', href: '/membership', implemented: false },
  { key: 'sidebar.staff', href: '/staff', implemented: false },
  { key: 'sidebar.inventory', href: '/inventory', implemented: false },
  { key: 'sidebar.settings', href: '/settings', implemented: false },
  { key: 'sidebar.reports', href: '/reports', implemented: false },
];

export function Sidebar() {
  const { t } = useLanguage();

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-stone-200 bg-white">
      <div className="border-b border-stone-100 px-5 py-5">
        <div className="text-lg font-semibold text-stone-900">{t('brand.name')}</div>
        <div className="mt-1 text-xs text-stone-500">{t('brand.subtitle')}</div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {menuItems.map((item) =>
          item.implemented ? (
            <a
              key={item.key}
              href={item.href}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-stone-700 transition hover:bg-stone-100 hover:text-stone-950"
            >
              {item.key === 'sidebar.consultation' ? (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-4 w-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 3.75 13.9 9.1l5.35 1.9-5.35 1.9L12 18.25 10.1 12.9 4.75 11l5.35-1.9L12 3.75Z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"
                  />
                </svg>
              ) : null}
              {t(item.key)}
            </a>
          ) : (
            <div
              key={item.key}
              aria-disabled="true"
              className="flex cursor-not-allowed items-center justify-between rounded-lg px-3 py-2.5 text-sm text-stone-400"
            >
              <span>{t(item.key)}</span>
              <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px]">
                {t('common.unimplemented')}
              </span>
            </div>
          ),
        )}
      </nav>
    </aside>
  );
}
