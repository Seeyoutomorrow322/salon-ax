'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/i18n/LanguageProvider';
import { I18nKey } from '@/i18n/dict';

interface MenuItem {
  key: I18nKey;
  href: string;
  status: 'implemented' | 'partial' | 'unimplemented';
}

const menuItems: MenuItem[] = [
  { key: 'sidebar.customer', href: '/customers', status: 'implemented' },
  { key: 'sidebar.appointment', href: '/appointments', status: 'implemented' },
  { key: 'sidebar.visit', href: '/visits', status: 'implemented' },
  { key: 'sidebar.transaction', href: '/transactions', status: 'implemented' },
  { key: 'sidebar.dashboard', href: '/', status: 'implemented' },
  { key: 'sidebar.consultation', href: '/ai-consult', status: 'partial' },
  { key: 'sidebar.marketing', href: '/marketing', status: 'partial' },
  { key: 'sidebar.membership', href: '/membership', status: 'implemented' },
  { key: 'sidebar.staff', href: '/staff', status: 'partial' },
  { key: 'sidebar.inventory', href: '/inventory', status: 'implemented' },
  { key: 'sidebar.settings', href: '/settings', status: 'implemented' },
  { key: 'sidebar.reports', href: '/reports', status: 'implemented' },
];

export function Sidebar() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const navRef = useRef<HTMLElement>(null);
  const statusLabels = {
    implemented: t('common.implemented'),
    partial: t('common.partial'),
    unimplemented: t('common.unimplemented'),
  };

  useEffect(() => {
    const scrollActiveLinkIntoView = () => {
      const nav = navRef.current;
      const activeLink = nav?.querySelector<HTMLElement>('[aria-current="page"]');
      if (nav && activeLink && window.matchMedia('(max-width: 1023px)').matches) {
        nav.scrollLeft = activeLink.offsetLeft - nav.offsetLeft - 8;
      }
    };

    scrollActiveLinkIntoView();
    window.addEventListener('resize', scrollActiveLinkIntoView);
    return () => window.removeEventListener('resize', scrollActiveLinkIntoView);
  }, [pathname]);

  return (
    <aside className="app-sidebar flex h-auto w-full shrink-0 flex-col border-b lg:h-full lg:w-64 lg:border-b-0 lg:border-r">
      <div className="border-b border-white/60 px-4 py-3 lg:px-5 lg:py-5">
        <div className="text-lg font-semibold text-stone-900">{t('brand.name')}</div>
        <div className="mt-1 text-xs text-stone-500">{t('brand.subtitle')}</div>
      </div>
      <nav ref={navRef} className="app-nav mx-3 mb-3 flex flex-nowrap gap-1 overflow-x-auto rounded-2xl border p-2 lg:mx-2 lg:mb-3 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-x-hidden lg:overflow-y-auto lg:p-2">
        {menuItems.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <a
              key={item.key}
              href={item.status === 'unimplemented' ? undefined : item.href}
              aria-disabled={item.status === 'unimplemented'}
              aria-current={isActive ? 'page' : undefined}
              tabIndex={item.status === 'unimplemented' ? -1 : undefined}
              className={`app-nav-link flex min-w-max items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition lg:min-w-0 lg:px-3 lg:py-2.5 ${
                isActive
                  ? 'is-active text-stone-900'
                  : item.status === 'implemented'
                    ? 'text-stone-800 hover:text-stone-950'
                    : item.status === 'partial'
                      ? 'text-stone-600'
                      : 'pointer-events-none text-stone-400'
              }`}
            >
              <span className="flex items-center gap-2">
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
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] ${
                  item.status === 'implemented'
                    ? 'bg-stone-200 text-stone-700'
                    : item.status === 'partial'
                      ? 'bg-stone-100 text-stone-500'
                      : 'bg-stone-50 text-stone-400'
                }`}
              >
                {statusLabels[item.status]}
              </span>
            </a>
          );
        })}
      </nav>
    </aside>
  );
}
