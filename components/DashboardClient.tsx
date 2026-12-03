'use client';

import { useLanguage } from '@/i18n/LanguageProvider';

interface Props {
  customerCount: number;
  todayAppointments: number;
  completedConsultations: number;
  simulatedRevenue: Record<string, number>;
}

export function DashboardClient({
  customerCount,
  todayAppointments,
  completedConsultations,
  simulatedRevenue,
}: Props) {
  const { t, lang } = useLanguage();
  const locale = lang === 'ko' ? 'ko-KR' : lang === 'zh' ? 'zh-CN' : 'en-US';
  const metrics = [
    {
      label: t('dashboard.customerCount'),
      value: customerCount.toLocaleString(locale),
    },
    {
      label: t('dashboard.todayAppointments'),
      value: todayAppointments.toLocaleString(locale),
    },
    {
      label: t('dashboard.completedConsultations'),
      value: completedConsultations.toLocaleString(locale),
    },
    {
      label: t('dashboard.revenue'),
      value:
        Object.entries(simulatedRevenue)
          .map(([currency, amount]) =>
            new Intl.NumberFormat(locale, {
              style: 'currency',
              currency,
              maximumFractionDigits: 0,
            }).format(amount),
          )
          .join(' · ') ||
        new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: 'CNY',
          maximumFractionDigits: 0,
        }).format(0),
    },
  ];

  return (
    <section className="page-glass">
      <h1 className="mb-6 text-2xl font-semibold text-stone-900">
        {t('title.dashboard')}
      </h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <article
            key={metric.label}
            className="rounded-xl border border-stone-200 bg-white p-5"
          >
            <div className="text-sm text-stone-500">{metric.label}</div>
            <div className="mt-3 text-2xl font-semibold text-stone-900">
              {metric.value}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
