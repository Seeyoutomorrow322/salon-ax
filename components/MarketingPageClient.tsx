'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useLanguage } from '@/i18n/LanguageProvider';
import type { I18nKey } from '@/i18n/dict';

type Channel = 'moments' | 'xiaohongshu' | 'followup';

interface MarketingCustomer {
  id: string;
  name_cn: string;
  name_kr: string;
  name_en: string;
}

interface SavedDraft {
  id: string;
  customer_id: string;
  channel: Channel;
  promotion: string;
  content: string;
  created_at: string;
}

interface DraftContext {
  customerId: string;
  channel: Channel;
  promotion: string;
}

interface Props {
  customers: MarketingCustomer[];
}

const channelTranslationKeys = {
  moments: 'marketing.channel.moments',
  xiaohongshu: 'marketing.channel.xiaohongshu',
  followup: 'marketing.channel.followup',
} as const;

function getErrorKey(code: unknown): I18nKey {
  switch (code) {
    case 'INVALID_REQUEST':
      return 'marketing.errorInvalid';
    case 'AI_NOT_CONFIGURED':
      return 'marketing.errorAIConfig';
    case 'AI_TIMEOUT':
      return 'marketing.errorAITimeout';
    case 'AI_PROVIDER_ERROR':
      return 'marketing.errorAIUnavailable';
    case 'DRAFT_SAVE_FAILED':
      return 'marketing.errorSave';
    case 'DRAFTS_LOAD_FAILED':
      return 'marketing.errorLoad';
    case 'CUSTOMER_NOT_FOUND':
      return 'marketing.errorCustomerNotFound';
    case 'CUSTOMER_LOOKUP_FAILED':
      return 'marketing.errorUnexpected';
    default:
      return 'marketing.errorUnexpected';
  }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await response.json();
    return data && typeof data === 'object'
      ? (data as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function MarketingPageClient({ customers }: Props) {
  const { lang, t } = useLanguage();
  const [channel, setChannel] = useState<Channel>('moments');
  const [customerId, setCustomerId] = useState('');
  const [promotion, setPromotion] = useState('');
  const [generatedCopy, setGeneratedCopy] = useState('');
  const [draftId, setDraftId] = useState('');
  const [draftContext, setDraftContext] = useState<DraftContext | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<SavedDraft[]>([]);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDrafts() {
      try {
        const response = await fetch('/api/marketing/drafts', {
          signal: controller.signal,
        });
        const data = await readJson(response);
        if (!response.ok || !Array.isArray(data.drafts)) {
          setLoadError(true);
          return;
        }
        setSavedDrafts(data.drafts as SavedDraft[]);
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') {
          setLoadError(true);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingDrafts(false);
      }
    }

    void loadDrafts();
    return () => controller.abort();
  }, []);

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customerId || !promotion.trim() || isGenerating) return;

    setIsGenerating(true);
    setFeedback('');
    setGeneratedCopy('');
    setDraftId('');
    setDraftContext(null);
    setIsSaved(false);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch('/api/marketing/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          channel,
          promotion: promotion.trim(),
          language: lang,
        }),
        signal: controller.signal,
      });
      const data = await readJson(response);

      if (!response.ok) {
        setFeedback(t(getErrorKey(data.code)));
        setFeedbackIsError(true);
        return;
      }
      if (
        typeof data.draftId !== 'string' ||
        typeof data.content !== 'string' ||
        !data.content.trim()
      ) {
        setFeedback(t('marketing.errorUnexpected'));
        setFeedbackIsError(true);
        return;
      }

      setDraftId(data.draftId);
      setDraftContext({
        customerId,
        channel,
        promotion: promotion.trim(),
      });
      setGeneratedCopy(data.content);
    } catch {
      setFeedback(
        controller.signal.aborted
          ? t('marketing.errorAITimeout')
          : t('marketing.errorAIUnavailable'),
      );
      setFeedbackIsError(true);
    } finally {
      clearTimeout(timeout);
      setIsGenerating(false);
    }
  }

  async function handleCopy() {
    if (!generatedCopy.trim()) return;

    try {
      await navigator.clipboard.writeText(generatedCopy);
      setFeedback(t('marketing.copySuccess'));
      setFeedbackIsError(false);
    } catch {
      setFeedback(t('marketing.copyError'));
      setFeedbackIsError(true);
    }
  }

  async function handleSave() {
    if (!generatedCopy.trim() || !draftId || !draftContext || isSaving) return;

    setIsSaving(true);
    setFeedback('');
    try {
      const response = await fetch('/api/marketing/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: draftId,
          customerId: draftContext.customerId,
          channel: draftContext.channel,
          promotion: draftContext.promotion,
          content: generatedCopy.trim(),
        }),
      });
      const data = await readJson(response);

      if (!response.ok || !data.draft || typeof data.draft !== 'object') {
        setFeedback(t(getErrorKey(data.code)));
        setFeedbackIsError(true);
        return;
      }

      const savedDraft = data.draft as SavedDraft;
      setSavedDrafts((drafts) => [
        savedDraft,
        ...drafts.filter((draft) => draft.id !== savedDraft.id),
      ]);
      setIsSaved(true);
      setFeedback(t('marketing.saveSuccess'));
      setFeedbackIsError(false);
    } catch {
      setFeedback(t('marketing.errorSave'));
      setFeedbackIsError(true);
    } finally {
      setIsSaving(false);
    }
  }

  const getChannelLabel = (draftChannel: Channel) =>
    t(channelTranslationKeys[draftChannel]);
  const getCustomerName = (id: string) => {
    const customer = customers.find((item) => item.id === id);
    if (!customer) return id;
    return lang === 'ko'
      ? customer.name_kr
      : lang === 'en'
        ? customer.name_en
        : customer.name_cn;
  };

  return (
    <section className="page-glass mx-auto max-w-6xl">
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
              disabled={isGenerating}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-200 disabled:bg-stone-100"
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
              disabled={isGenerating}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-200 disabled:bg-stone-100"
            >
              <option value="">{t('marketing.customerPlaceholder')}</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {getCustomerName(customer.id)}
                </option>
              ))}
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
              maxLength={1000}
              rows={4}
              disabled={isGenerating}
              className="w-full resize-y rounded-lg border border-stone-300 px-3 py-2.5 text-sm outline-none placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-200 disabled:bg-stone-100"
            />
          </label>

          <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            {t('marketing.noAutoSend')}
          </p>

          <button
            type="submit"
            disabled={
              customers.length === 0 ||
              !customerId ||
              !promotion.trim() ||
              isGenerating
            }
            className="w-full rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-700 focus:outline-none focus:ring-2 focus:ring-stone-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating ? t('marketing.generating') : t('marketing.generate')}
          </button>
          <p className="text-xs text-stone-500">{t('marketing.apiReady')}</p>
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
          {draftContext && (
            <p className="mb-2 text-xs text-stone-500">
              {getChannelLabel(draftContext.channel)} ·{' '}
              {getCustomerName(draftContext.customerId)}
            </p>
          )}
          <textarea
            value={generatedCopy}
            onChange={(event) => {
              setGeneratedCopy(event.target.value);
              setIsSaved(false);
            }}
            placeholder={t('marketing.resultPlaceholder')}
            maxLength={5000}
            rows={10}
            disabled={!generatedCopy || isGenerating}
            className="w-full resize-y rounded-lg border border-stone-300 px-3 py-2.5 text-sm leading-6 outline-none placeholder:text-stone-400 focus:border-stone-500 focus:ring-2 focus:ring-stone-200 disabled:bg-stone-50"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!generatedCopy.trim() || isGenerating}
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('marketing.copy')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!generatedCopy.trim() || !draftId || isGenerating || isSaving}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? t('marketing.saving') : t('marketing.save')}
            </button>
            {isSaved && (
              <span className="text-sm text-emerald-700" role="status">
                {t('marketing.savedStatus')}
              </span>
            )}
          </div>
          {feedback && (
            <p
              className={`mt-3 text-sm ${feedbackIsError ? 'text-red-700' : 'text-stone-600'}`}
              role={feedbackIsError ? 'alert' : 'status'}
            >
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
        {isLoadingDrafts ? (
          <p className="rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-500">
            {t('marketing.loadingDrafts')}
          </p>
        ) : loadError ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700" role="alert">
            {t('marketing.errorLoad')}
          </p>
        ) : savedDrafts.length === 0 ? (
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
                  <span>{getCustomerName(draft.customer_id)}</span>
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
