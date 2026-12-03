'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getFormValue(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export async function createTransaction(
  formData: FormData,
): Promise<{ error: string } | { success: true }> {
  const customerId = getFormValue(formData, 'customer_id');
  const amountValue = getFormValue(formData, 'amount');
  const amount = Number(amountValue);
  const notes = getFormValue(formData, 'notes');
  const visitId = getFormValue(formData, 'visit_id') || null;

  if (!UUID_PATTERN.test(customerId)) {
    return { error: '请选择有效客户。' };
  }
  if (!amountValue || !Number.isFinite(amount) || amount < 0) {
    return { error: '请输入有效的收款金额。' };
  }
  if (visitId && !UUID_PATTERN.test(visitId)) {
    return { error: '请选择有效的服务记录。' };
  }

  try {
    const supabase = await createClient();
    if (visitId) {
      const { data: visit, error: visitError } = await supabase
        .from('visits')
        .select('id')
        .eq('id', visitId)
        .eq('customer_id', customerId)
        .maybeSingle();
      if (visitError || !visit) {
        return { error: '关联服务记录无效，请重试。' };
      }
    }

    const { data: settings, error: settingsError } = await supabase
      .from('salon_settings')
      .select('currency')
      .eq('id', 1)
      .single();
    if (
      settingsError ||
      !settings ||
      !['KRW', 'CNY', 'USD'].includes(settings.currency)
    ) {
      return { error: '收款记录保存失败，请检查系统设置后重试。' };
    }

    const { error } = await supabase.from('transactions').insert({
      customer_id: customerId,
      amount,
      currency: settings.currency,
      notes: notes || null,
      visit_id: visitId,
    });

    if (error) return { error: '收款记录保存失败，请重试。' };

    revalidatePath('/transactions');
    revalidatePath(`/customers/${customerId}`);
    revalidatePath('/');
    return { success: true };
  } catch {
    return { error: '收款记录保存失败，请重试。' };
  }
}
