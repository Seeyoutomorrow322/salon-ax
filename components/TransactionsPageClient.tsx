'use client';

import { useState, useTransition } from 'react';
import type { FormEvent } from 'react';
import { createTransaction } from '@/app/transactions/actions';
import { useLanguage } from '@/i18n/LanguageProvider';

interface CustomerOption {
  id: string;
  name_cn: string;
  name_kr: string;
  name_en: string;
}

interface VisitOption {
  id: string;
  customerId: string;
  customerName: string;
  visitedAt: string;
  serviceSummary: string | null;
}

interface TransactionRecord {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  currency: string;
  paidAt: string;
  notes: string | null;
}

interface Props {
  transactions: TransactionRecord[];
  customers: CustomerOption[];
  visits: VisitOption[];
}

export function TransactionsPageClient({
  transactions,
  customers,
  visits,
}: Props) {
  const { lang, t } = useLanguage();
  const [isPending, startTransition] = useTransition();
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const dateLocale = { zh: 'zh-CN', ko: 'ko-KR', en: 'en-US' }[lang];
  const amountFormatter = (amount: number, currency: string) =>
    new Intl.NumberFormat(dateLocale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  const totalByCurrency = transactions.reduce<Record<string, number>>(
    (totals, transaction) => {
      totals[transaction.currency] =
        (totals[transaction.currency] ?? 0) + transaction.amount;
      return totals;
    },
    {},
  );
  const customerVisits = visits.filter(
    (visit) => visit.customerId === selectedCustomerId,
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setErrorMessage('');

    startTransition(async () => {
      try {
        const result = await createTransaction(formData);
        if ('error' in result) {
          setErrorMessage(t('transactions.saveError'));
          return;
        }
        form.reset();
        setSelectedCustomerId('');
      } catch {
        setErrorMessage(t('transactions.saveError'));
      }
    });
  }

  return (
    <section className="page-glass">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900">
          {t('transactions.title')}
        </h1>
      </div>

      <div className="mb-6 rounded-xl border border-stone-200 bg-white p-5">
        <p className="text-sm font-medium text-stone-500">
          {t('transactions.total')}
        </p>
        <p className="mt-1 text-2xl font-semibold text-stone-900">
          {Object.entries(totalByCurrency)
            .map(([currency, amount]) => amountFormatter(amount, currency))
            .join(' · ') ||
            amountFormatter(0, 'CNY')}
        </p>
      </div>

      {transactions.length === 0 ? (
        <div className="mb-6 rounded-xl border border-dashed border-stone-300 bg-white py-16 text-center text-sm text-stone-500">
          {t('transactions.empty')}
        </div>
      ) : (
        <div className="mb-6 overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
              <tr>
                <th className="px-4 py-3">{t('transactions.date')}</th>
                <th className="px-4 py-3">{t('transactions.customer')}</th>
                <th className="px-4 py-3">{t('transactions.amount')}</th>
                <th className="px-4 py-3">{t('transactions.notes')}</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr
                  key={transaction.id}
                  className="border-b border-stone-100 last:border-0 hover:bg-stone-50"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-stone-600">
                    {new Date(transaction.paidAt).toLocaleDateString(dateLocale)}
                  </td>
                  <td className="px-4 py-3 font-medium text-stone-900">
                    {transaction.customerName}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-stone-900">
                    {amountFormatter(transaction.amount, transaction.currency)}
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {transaction.notes || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="glass-card rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="mb-5 text-lg font-semibold text-stone-900">
          {t('transactions.add')}
        </h2>
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
          <div>
            <label
              htmlFor="transaction-customer"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              {t('transactions.customer')}
            </label>
            <select
              id="transaction-customer"
              name="customer_id"
              required
              disabled={isPending || customers.length === 0}
              defaultValue=""
              onChange={(event) => setSelectedCustomerId(event.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800 outline-none focus:border-stone-500 disabled:bg-stone-100"
            >
              <option value="" disabled>
                {t('transactions.selectCustomer')}
              </option>
              {customers.map((customer) => {
                const customerName =
                  customer.name_cn?.trim() ||
                  customer.name_kr?.trim() ||
                  customer.name_en?.trim() ||
                  '-';
                return (
                  <option key={customer.id} value={customer.id}>
                    {customerName}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor="transaction-amount"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              {t('transactions.amount')}
            </label>
            <input
              id="transaction-amount"
              name="amount"
              type="number"
              min="0"
              step="0.01"
              required
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800 outline-none focus:border-stone-500"
            />
          </div>

          <div>
            <label
              htmlFor="transaction-visit"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              {t('transactions.visit')}
            </label>
            <select
              key={selectedCustomerId}
              id="transaction-visit"
              name="visit_id"
              defaultValue=""
              disabled={isPending || !selectedCustomerId}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800 outline-none focus:border-stone-500 disabled:bg-stone-100"
            >
              <option value="">{t('transactions.noLinkedVisit')}</option>
              {customerVisits.map((visit) => (
                <option key={visit.id} value={visit.id}>
                  {visit.serviceSummary || t('transactions.visit')} ·{' '}
                  {new Date(visit.visitedAt).toLocaleDateString(dateLocale)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="transaction-notes"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              {t('transactions.notes')}
            </label>
            <textarea
              id="transaction-notes"
              name="notes"
              rows={3}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800 outline-none focus:border-stone-500"
            />
          </div>

          {errorMessage ? (
            <p className="text-sm text-red-700" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending || customers.length === 0}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? t('transactions.saving') : t('transactions.save')}
          </button>
        </form>
      </section>
    </section>
  );
}
