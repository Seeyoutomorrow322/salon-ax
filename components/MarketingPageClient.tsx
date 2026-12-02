'use client';

import { useState, type FormEvent } from 'react';
import { useLanguage } from '@/i18n/LanguageProvider';

type Channel = 'moments' | 'xiaohongshu' | 'followup';

interface MarketingCustomer {
  id: string;
  name_cn: string;
  name_kr: string;
  name_en: string;
}

interface SavedDraft {
  id: string;
  customerId: string;
  channel: Channel;
  customerName: string;
  promotion: string;
  content: string;
}

interface Props {
  customers: MarketingCustomer[];
}

const channelTranslationKeys = {
  moments: 'marketing.channel.moments',
  xiaohongshu: 'marketing.channel.xiaohongshu',
  followup: 'marketing.channel.followup',
} as const;

export function MarketingPageClient({ customers }: Props) {
  const { lang, t } = useLanguage();
  const [channel, setChannel] = useState<Channel>('moments');
  const [customerId, setCustomerId] = useState('');
  const [promotion, setPromotion] = useState('');
  const [generatedCopy, setGeneratedCopy] = useState('');
  const [savedDrafts, setSavedDrafts] = useState<SavedDraft[]>([]);
  const [feedback, setFeedback] = useState('');

  function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customerId || !promotion.trim()) return;

    setGeneratedCopy('');
    setFeedback('');
    // TODO: 调用 POST /api/marketing/draft，提交 customerId、channel、promotion 并接入返回文案。
  }

  async function handleCopy() {
    if (!generatedCopy.trim()) return;

    try {
      await navigator.clipboard.writeText(generatedCopy);
      setFeedback(t('marketing.copySuccess'));
    } catch {
      setFeedback(t('marketing.copyError'));
    }
  }

  function handleSave() {
    if (!generatedCopy.trim()) return;
    const customer = customers.find((item) => item.id === customerId);
    if (!customer) return;

    const customerName =
      lang === 'ko'
        ? customer.name_kr
        : lang === 'en'
          ? customer.name_en
          : customer.name_cn;

    setSavedDrafts((drafts) => [
      {
        id: crypto.randomUUID(),
        customerId: customer.id,
        channel,
        customerName,
        promotion: promotion.trim(),
        content: generatedCopy.trim(),
      },
      ...drafts,
    ]);
    setFeedback(t('marketing.saveSuccess'));
  }

  const getChannelLabel = (draftChannel: Channel) =>
    t(channelTranslationKeys[draftChannel]);

  return (
    <section className="mx-auto max-w-6xl">
      <header className="mb-6">
        <p className="text-sm font-medium text-stone-500">Salon-AX / AI</p>
        <h1 className="mt-1 text-2xl font-semibold text-stone-900">
          {t('title.marketing')}
        </h1>
        <p className="mt-2 text-sm text-stone-600">{t('marketing.subtitle')}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleGenerate}
          className="space-y-5 rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-stone-700">
              {t('marketing.channel')}
            </span>
            <select
              value={channel}
              onChange={(event) => {
                setChannel(event.target.value as Channel);
                setFeedback('');
              }}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-200"
            >
              <option value="moments">{t('marketing.channel.moments')}</option>
              <option value="xiaohongshu">{t('marketing.channel.xiaohongshu')}</option>
              <option value="followup">{t('marketing.channel.followup')}</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-stone-700">
              {t('marketing.customer')}
            </span>
            <select
              value={customerId}
              onChange={(event) => setCustomerId(event.target.value)}
              required
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-200"
            >
              <option value="">{t('marketing.customerPlaceholder')}</option>
              {customers.map((customer) => {
                const name =
                  lang === 'ko'
                    ? customer.name_kr
                    : lang === 'en'
                      ? customer.name_en
                      : customer.name_cn;

                return (
                  <option key={customer.id} value={customer.id}>
                    {name}
                  </option>
                );
              })}
            </select>
            {customers.length === 0 && (
              <span className="mt-2 block text-xs text-stone-500">
                {t('marketing.noCustomers')}
              </span>
            )}
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-stone-700">
              {t('marketing.promotion')}
            </span>
            <textarea
              value={promotion}
              onChange={(event) => setPromotion(event.target.value)}
              placeholder={t('marketing.promotionPlaceholder')}
              required
              rows={4}
              className="w-full resize-y rounded-lg border border-stone-300 px-3 py-2.5 text-sm outline-none placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-200"
            />
          </label>

          <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            {t('marketing.noAutoSend')}
          </p>

          <button
            type="submit"
            disabled={customers.length === 0}
            className="w-full rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-700 focus:outline-none focus:ring-2 focus:ring-stone-500 focus:ring-offset-2"
          >
            {t('marketing.generate')}
          </button>
          <p className="text-xs text-stone-500">{t('marketing.apiPending')}</p>
        </form>

        <section
          aria-labelledby="marketing-result-heading"
          className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <h2
            id="marketing-result-heading"
            className="mb-3 text-base font-semibold text-stone-900"
          >
            {t('marketing.result')}
          </h2>
          <textarea
            value={generatedCopy}
            onChange={(event) => setGeneratedCopy(event.target.value)}
            placeholder={t('marketing.resultPlaceholder')}
            rows={10}
            disabled={!generatedCopy}
            className="w-full resize-y rounded-lg border border-stone-300 px-3 py-2.5 text-sm leading-6 outline-none placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-200 disabled:bg-stone-50"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!generatedCopy.trim()}
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('marketing.copy')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!generatedCopy.trim()}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('marketing.save')}
            </button>
          </div>
          {feedback && (
            <p className="mt-3 text-sm text-stone-600" role="status">
              {feedback}
            </p>
          )}
        </section>
      </div>

      <section className="mt-6" aria-labelledby="marketing-saved-heading">
        <h2
          id="marketing-saved-heading"
          className="mb-3 text-lg font-semibold text-stone-900"
        >
          {t('marketing.savedTitle')}
        </h2>
        {savedDrafts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white px-4 py-12 text-center">
            <p className="text-sm font-medium text-stone-700">
              {t('marketing.savedEmpty')}
            </p>
            <p className="mt-1 text-sm text-stone-500">
              {t('marketing.savedEmptyHint')}
            </p>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {savedDrafts.map((draft) => (
              <li
                key={draft.id}
                className="rounded-xl border border-stone-200 bg-white p-4"
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs text-stone-500">
                  <span>{getChannelLabel(draft.channel)}</span>
                  {draft.customerName && <span>{draft.customerName}</span>}
                </div>
                <p className="mt-2 text-xs text-stone-500">{draft.promotion}</p>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-stone-800">
                  {draft.content}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
