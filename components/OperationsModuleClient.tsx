'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLanguage } from '@/i18n/LanguageProvider';
import type { I18nKey } from '@/i18n/dict';

type Resource = 'membership' | 'staff' | 'inventory' | 'settings' | 'reports';
type Tier = 'standard' | 'silver' | 'gold' | 'platinum';

interface Customer {
  id: string;
  name_cn: string;
  name_kr: string;
  name_en: string;
}

interface MembershipAccount {
  id: string;
  customer_id: string;
  points: number;
  tier: Tier;
  joined_at: string;
}

interface StaffMember {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  active: boolean;
}

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  low_stock_threshold: number;
  unit_cost: number;
}

interface SalonSettings {
  salon_name: string;
  currency: 'KRW' | 'CNY' | 'USD';
  low_stock_threshold: number;
}

interface BusinessReport {
  revenue_by_currency: Record<string, number | string>;
  payment_count: number;
  new_customer_count: number;
  appointment_count: number;
  visit_count: number;
}

interface Props {
  resource: Resource;
}

const initialForm = {
  customerId: '',
  tier: 'standard' as Tier,
  name: '',
  role: '',
  phone: '',
  category: '',
  quantity: '0',
  unit: '个',
  lowStockThreshold: '1',
  unitCost: '0',
};

function currentMonthRange() {
  const today = new Date();
  const date = (value: Date) => {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  return {
    from: date(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: date(today),
  };
}

async function requestJson(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  let data: Record<string, unknown> = {};
  try {
    const result: unknown = await response.json();
    if (result && typeof result === 'object') {
      data = result as Record<string, unknown>;
    }
  } catch {
    data = {};
  }
  if (!response.ok) {
    throw new Error(typeof data.code === 'string' ? data.code : 'UNKNOWN');
  }
  return data;
}

function feedbackKey(code: string): I18nKey {
  switch (code) {
    case 'INVALID_INPUT':
    case 'INVALID_DATE_RANGE':
      return 'operations.validation';
    case 'MEMBER_EXISTS':
      return 'operations.memberExists';
    case 'POINTS_TOO_LOW':
      return 'operations.pointsTooLow';
    case 'RETRY_UPDATE':
      return 'operations.retryUpdate';
    case 'REPORT_FAILED':
      return 'operations.reportError';
    case 'DELETE_FAILED':
      return 'operations.deleteError';
    case 'NOT_FOUND':
      return 'operations.notFound';
    case 'LOAD_FAILED':
      return 'operations.loadError';
    default:
      return 'operations.saveError';
  }
}

const fieldClass =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800 outline-none focus:border-stone-500 disabled:bg-stone-100';
const buttonClass =
  'rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass =
  'rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700 hover:bg-stone-50 disabled:opacity-50';

export function OperationsModuleClient({ resource }: Props) {
  const { lang, t } = useLanguage();
  const monthRange = useMemo(currentMonthRange, []);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [members, setMembers] = useState<MembershipAccount[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [settings, setSettings] = useState<SalonSettings>({
    salon_name: '',
    currency: 'KRW',
    low_stock_threshold: 1,
  });
  const [report, setReport] = useState<BusinessReport | null>(null);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState('');
  const [from, setFrom] = useState(monthRange.from);
  const [to, setTo] = useState(monthRange.to);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query =
        resource === 'reports'
          ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
          : '';
      const data = await requestJson(`/api/operations/${resource}${query}`);
      if (resource === 'membership') {
        setMembers(data.accounts as MembershipAccount[]);
        setCustomers(data.customers as Customer[]);
      } else if (resource === 'staff') {
        setStaff(data.items as StaffMember[]);
      } else if (resource === 'inventory') {
        setItems(data.items as InventoryItem[]);
        setSettings((current) => ({
          ...current,
          currency: data.currency as SalonSettings['currency'],
        }));
        setForm((current) => ({
          ...current,
          lowStockThreshold: String(data.defaultLowStockThreshold),
        }));
      } else if (resource === 'settings') {
        setSettings(data.settings as SalonSettings);
      } else {
        setReport(data.report as BusinessReport | null);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? t(feedbackKey(requestError.message))
          : t('operations.loadError'),
      );
    } finally {
      setLoading(false);
    }
  }, [from, resource, t, to]);

  useEffect(() => {
    void loadData();
  }, [loadData, resource]);

  function setField<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function customerName(customer: Customer) {
    return lang === 'ko'
      ? customer.name_kr || customer.name_cn || customer.name_en
      : lang === 'en'
        ? customer.name_en || customer.name_cn || customer.name_kr
        : customer.name_cn || customer.name_kr || customer.name_en;
  }

  async function sendMutation(
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: Record<string, unknown>,
    query = '',
  ) {
    const data = await requestJson(`/api/operations/${resource}${query}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    return data;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      let payload: Record<string, unknown>;
      if (resource === 'membership') {
        payload = { customerId: form.customerId, tier: form.tier };
      } else if (resource === 'staff') {
        payload = {
          name: form.name,
          role: form.role,
          phone: form.phone,
          ...(editingId
            ? {
                id: editingId,
                active:
                  staff.find((person) => person.id === editingId)?.active ?? true,
              }
            : {}),
        };
      } else {
        payload = {
          name: form.name,
          category: form.category,
          quantity: Number(form.quantity),
          unit: form.unit,
          lowStockThreshold: Number(form.lowStockThreshold),
          unitCost: Number(form.unitCost),
          ...(editingId ? { id: editingId } : {}),
        };
      }
      await sendMutation(editingId ? 'PATCH' : 'POST', payload);
      setForm(initialForm);
      setEditingId('');
      setNotice(t('operations.saveSuccess'));
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? t(feedbackKey(requestError.message))
          : t('operations.saveError'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function adjustPoints(account: MembershipAccount, pointsDelta: number) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await sendMutation('PATCH', { id: account.id, pointsDelta });
      setNotice(t('operations.saveSuccess'));
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? t(feedbackKey(requestError.message))
          : t('operations.saveError'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateTier(account: MembershipAccount, tier: Tier) {
    setSaving(true);
    setError('');
    try {
      await sendMutation('PATCH', { id: account.id, tier });
      setNotice(t('operations.saveSuccess'));
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? t(feedbackKey(requestError.message))
          : t('operations.saveError'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await sendMutation('POST', {
        salonName: settings.salon_name,
        currency: settings.currency,
        lowStockThreshold: Number(settings.low_stock_threshold),
      });
      setNotice(t('operations.saveSuccess'));
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? t(feedbackKey(requestError.message))
          : t('operations.saveError'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteInventoryItem(item: InventoryItem) {
    if (!window.confirm(t('operations.confirmDelete'))) return;
    setSaving(true);
    setError('');
    try {
      await sendMutation('DELETE', undefined, `?id=${encodeURIComponent(item.id)}`);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setNotice(t('operations.deleteSuccess'));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? t(feedbackKey(requestError.message))
          : t('operations.deleteError'),
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStaff(person: StaffMember) {
    setSaving(true);
    setError('');
    try {
      await sendMutation('PATCH', {
        id: person.id,
        name: person.name,
        role: person.role,
        phone: person.phone ?? '',
        active: !person.active,
      });
      await loadData();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? t(feedbackKey(requestError.message))
          : t('operations.saveError'),
      );
    } finally {
      setSaving(false);
    }
  }

  function editStaff(person: StaffMember) {
    setEditingId(person.id);
    setForm({
      ...initialForm,
      name: person.name,
      role: person.role,
      phone: person.phone ?? '',
    });
  }

  function editInventory(item: InventoryItem) {
    setEditingId(item.id);
    setForm({
      ...initialForm,
      name: item.name,
      category: item.category ?? '',
      quantity: String(item.quantity),
      unit: item.unit,
      lowStockThreshold: String(item.low_stock_threshold),
      unitCost: String(item.unit_cost),
    });
  }

  const dateLocale = { zh: 'zh-CN', ko: 'ko-KR', en: 'en-US' }[lang];
  const amountFormatter = new Intl.NumberFormat(dateLocale, {
    style: 'currency',
    currency: settings.currency,
    maximumFractionDigits: 0,
  });
  const revenueSummary = report
    ? Object.entries(report.revenue_by_currency ?? {})
        .map(([currency, value]) =>
          new Intl.NumberFormat(dateLocale, {
            style: 'currency',
            currency,
            maximumFractionDigits: 0,
          }).format(Number(value)),
        )
        .join(' · ') || amountFormatter.format(0)
    : '';
  const memberCustomerIds = new Set(members.map((member) => member.customer_id));
  const eligibleCustomers = customers.filter(
    (customer) => !memberCustomerIds.has(customer.id),
  );
  const memberNames = new Map(
    customers.map((customer) => [customer.id, customerName(customer)]),
  );

  return (
    <section className="page-glass mx-auto max-w-6xl">
      <header className="mb-6">
        <p className="text-sm font-medium text-stone-500">Salon-AX / Operations</p>
        <h1 className="mt-1 text-2xl font-semibold text-stone-900">
          {t(`title.${resource}` as I18nKey)}
        </h1>
      </header>

      {(error || notice) && (
        <p
          className={`mb-4 rounded-lg px-4 py-3 text-sm ${
            error
              ? 'border border-red-200 bg-red-50 text-red-700'
              : 'border border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
          role={error ? 'alert' : 'status'}
        >
          {error || notice}
        </p>
      )}

      {loading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-sm text-stone-500">
          {t('operations.loading')}
        </div>
      ) : resource === 'membership' ? (
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold">{t('operations.addMember')}</h2>
            <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
              <select
                value={form.customerId}
                onChange={(event) => setField('customerId', event.target.value)}
                required
                disabled={!eligibleCustomers.length || saving}
                className={fieldClass}
              >
                <option value="">{t('operations.selectCustomer')}</option>
                {eligibleCustomers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customerName(customer)}
                  </option>
                ))}
              </select>
              <select
                value={form.tier}
                onChange={(event) => setField('tier', event.target.value as Tier)}
                className={fieldClass}
              >
                {(['standard', 'silver', 'gold', 'platinum'] as const).map((tier) => (
                  <option key={tier} value={tier}>{t(`operations.tier.${tier}` as I18nKey)}</option>
                ))}
              </select>
              <button className={buttonClass} disabled={saving || !eligibleCustomers.length}>
                {t('operations.addMember')}
              </button>
            </div>
            {!eligibleCustomers.length && (
              <p className="mt-3 text-sm text-stone-500">{t('operations.noEligibleCustomers')}</p>
            )}
          </form>

          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-stone-50 text-stone-500">
                <tr>
                  <th className="px-4 py-3">{t('operations.member')}</th>
                  <th className="px-4 py-3">{t('operations.tier')}</th>
                  <th className="px-4 py-3">{t('operations.points')}</th>
                  <th className="px-4 py-3">{t('operations.joined')}</th>
                  <th className="px-4 py-3">{t('operations.adjust')}</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id} className="border-t border-stone-100">
                    <td className="px-4 py-3 font-medium">{memberNames.get(member.customer_id) ?? '-'}</td>
                    <td className="px-4 py-3">
                      <select
                        value={member.tier}
                        disabled={saving}
                        onChange={(event) => void updateTier(member, event.target.value as Tier)}
                        className="rounded border border-stone-300 bg-white px-2 py-1"
                      >
                        {(['standard', 'silver', 'gold', 'platinum'] as const).map((tier) => (
                          <option key={tier} value={tier}>{t(`operations.tier.${tier}` as I18nKey)}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">{member.points}</td>
                    <td className="px-4 py-3">{new Date(member.joined_at).toLocaleDateString(dateLocale)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          disabled={saving}
                          onClick={() => void adjustPoints(member, 10)}
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          disabled={saving || member.points < 10}
                          onClick={() => void adjustPoints(member, -10)}
                        >
                          -10
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!members.length && <EmptyRow colSpan={5} text={t('operations.empty')} />}
              </tbody>
            </table>
          </div>
        </div>
      ) : resource === 'staff' ? (
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold">
              {editingId ? t('operations.editStaff') : t('operations.addStaff')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                className={fieldClass}
                placeholder={t('operations.staffName')}
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                required
                maxLength={80}
              />
              <input
                className={fieldClass}
                placeholder={t('operations.role')}
                value={form.role}
                onChange={(event) => setField('role', event.target.value)}
                required
                maxLength={60}
              />
              <input
                className={fieldClass}
                placeholder={t('operations.phone')}
                value={form.phone}
                onChange={(event) => setField('phone', event.target.value)}
                maxLength={40}
              />
              <button className={buttonClass} disabled={saving}>{editingId ? t('common.save') : t('operations.addStaff')}</button>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId('');
                  setForm(initialForm);
                }}
                className="mt-3 text-sm text-stone-500"
              >
                {t('common.cancel')}
              </button>
            )}
          </form>
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full min-w-[580px] text-left text-sm">
              <thead className="bg-stone-50 text-stone-500">
                <tr>
                  <th className="px-4 py-3">{t('operations.staffName')}</th>
                  <th className="px-4 py-3">{t('operations.role')}</th>
                  <th className="px-4 py-3">{t('operations.phone')}</th>
                  <th className="px-4 py-3">{t('operations.status')}</th>
                  <th className="px-4 py-3">{t('common.edit')}</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((person) => (
                  <tr key={person.id} className="border-t border-stone-100">
                    <td className="px-4 py-3 font-medium">{person.name}</td>
                    <td className="px-4 py-3">{person.role}</td>
                    <td className="px-4 py-3">{person.phone || '-'}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void toggleStaff(person)}
                        className="rounded-full bg-stone-100 px-3 py-1 text-xs"
                      >
                        {t(person.active ? 'operations.active' : 'operations.inactive')}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className={secondaryButtonClass}
                        onClick={() => editStaff(person)}
                      >
                        {t('common.edit')}
                      </button>
                    </td>
                  </tr>
                ))}
                {!staff.length && <EmptyRow colSpan={5} text={t('operations.empty')} />}
              </tbody>
            </table>
          </div>
        </div>
      ) : resource === 'inventory' ? (
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-semibold">{editingId ? t('operations.editItem') : t('operations.addItem')}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                className={fieldClass}
                placeholder={t('operations.itemName')}
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                required
                maxLength={100}
              />
              <input
                className={fieldClass}
                placeholder={t('operations.category')}
                value={form.category}
                onChange={(event) => setField('category', event.target.value)}
                maxLength={60}
              />
              <input
                className={fieldClass}
                aria-label={t('operations.quantity')}
                type="number"
                min="0"
                step="0.01"
                value={form.quantity}
                onChange={(event) => setField('quantity', event.target.value)}
                required
              />
              <input
                className={fieldClass}
                aria-label={t('operations.unit')}
                value={form.unit}
                onChange={(event) => setField('unit', event.target.value)}
                required
                maxLength={20}
              />
              <input
                className={fieldClass}
                aria-label={t('operations.lowStockThreshold')}
                type="number"
                min="0"
                step="0.01"
                value={form.lowStockThreshold}
                onChange={(event) => setField('lowStockThreshold', event.target.value)}
                required
              />
              <input
                className={fieldClass}
                aria-label={t('operations.unitCost')}
                type="number"
                min="0"
                step="0.01"
                value={form.unitCost}
                onChange={(event) => setField('unitCost', event.target.value)}
                required
              />
              <button className={buttonClass} disabled={saving}>{editingId ? t('common.save') : t('operations.addItem')}</button>
              {editingId && (
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={() => {
                    setEditingId('');
                    setForm(initialForm);
                  }}
                >
                  {t('common.cancel')}
                </button>
              )}
            </div>
          </form>
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-stone-50 text-stone-500">
                <tr>
                  <th className="px-4 py-3">{t('operations.itemName')}</th>
                  <th className="px-4 py-3">{t('operations.category')}</th>
                  <th className="px-4 py-3">{t('operations.quantity')}</th>
                  <th className="px-4 py-3">{t('operations.lowStockThreshold')}</th>
                  <th className="px-4 py-3">{t('operations.unitCost')}</th>
                  <th className="px-4 py-3">{t('common.edit')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const low = Number(item.quantity) <= Number(item.low_stock_threshold);
                  return (
                    <tr key={item.id} className="border-t border-stone-100">
                      <td className="px-4 py-3 font-medium">
                        {item.name}
                        {low && (
                          <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
                            {t('operations.lowStock')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">{item.category || '-'}</td>
                      <td className="px-4 py-3">{item.quantity} {item.unit}</td>
                      <td className="px-4 py-3">{item.low_stock_threshold} {item.unit}</td>
                      <td className="px-4 py-3">{amountFormatter.format(Number(item.unit_cost))}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className={secondaryButtonClass}
                            onClick={() => editInventory(item)}
                          >
                            {t('common.edit')}
                          </button>
                          <button
                            type="button"
                            className={secondaryButtonClass}
                            disabled={saving}
                            onClick={() => void deleteInventoryItem(item)}
                          >
                            {t('common.delete')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!items.length && <EmptyRow colSpan={6} text={t('operations.empty')} />}
              </tbody>
            </table>
          </div>
        </div>
      ) : resource === 'settings' ? (
        <form onSubmit={saveSettings} className="max-w-2xl space-y-5 rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
          <label className="block">
            <span className="mb-2 block text-sm font-medium">{t('operations.salonName')}</span>
            <input
              className={fieldClass}
              value={settings.salon_name}
              onChange={(event) => setSettings({ ...settings, salon_name: event.target.value })}
              required
              maxLength={100}
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium">{t('operations.currency')}</span>
            <select
              className={fieldClass}
              value={settings.currency}
              onChange={(event) => setSettings({
                ...settings,
                currency: event.target.value as SalonSettings['currency'],
              })}
            >
              <option value="KRW">KRW</option>
              <option value="CNY">CNY</option>
              <option value="USD">USD</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium">{t('operations.lowStockThreshold')}</span>
            <input
              className={fieldClass}
              type="number"
              min="0"
              step="0.01"
              value={settings.low_stock_threshold}
              onChange={(event) => setSettings({
                ...settings,
                low_stock_threshold: Number(event.target.value),
              })}
              required
            />
          </label>
          <button className={buttonClass} disabled={saving}>{saving ? t('operations.saving') : t('common.save')}</button>
        </form>
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={(event) => { event.preventDefault(); void loadData(); }}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-stone-200 bg-white p-5"
          >
            <label className="text-sm">
              <span className="mb-1 block text-stone-600">{t('operations.from')}</span>
              <input
                className={fieldClass}
                type="date"
                value={from}
                max={to}
                onChange={(event) => setFrom(event.target.value)}
                required
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-stone-600">{t('operations.to')}</span>
              <input
                className={fieldClass}
                type="date"
                value={to}
                min={from}
                onChange={(event) => setTo(event.target.value)}
                required
              />
            </label>
            <button className={buttonClass} disabled={loading}>{t('operations.runReport')}</button>
          </form>
          {report && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <ReportCard label={t('operations.revenue')} value={revenueSummary} />
              <ReportCard label={t('operations.payments')} value={String(report.payment_count)} />
              <ReportCard label={t('operations.newCustomers')} value={String(report.new_customer_count)} />
              <ReportCard
                label={t('operations.appointments')}
                value={String(report.appointment_count)}
                detail={`${t('operations.visits')}: ${report.visit_count}`}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return <tr><td className="px-4 py-10 text-center text-stone-500" colSpan={colSpan}>{text}</td></tr>;
}

function ReportCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <article className="rounded-xl border border-stone-200 bg-white p-5">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-stone-900">{value}</p>
      {detail && <p className="mt-1 text-sm text-stone-500">{detail}</p>}
    </article>
  );
}
