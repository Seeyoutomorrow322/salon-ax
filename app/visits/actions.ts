'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

const CUSTOMER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getFormValue(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export async function createVisit(
  formData: FormData,
): Promise<{ error: string } | { success: true }> {
  const customerId = getFormValue(formData, 'customer_id');
  const serviceSummary = getFormValue(formData, 'service_summary');
  const notes = getFormValue(formData, 'notes');

  if (!CUSTOMER_ID_PATTERN.test(customerId)) {
    return { error: '请选择有效客户。' };
  }
  if (!serviceSummary) {
    return { error: '服务内容不能为空。' };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.from('visits').insert({
      customer_id: customerId,
      service_summary: serviceSummary,
      notes: notes || null,
    });

    if (error) return { error: '服务记录保存失败，请重试。' };

    revalidatePath('/visits');
    revalidatePath(`/customers/${customerId}`);
    return { success: true };
  } catch {
    return { error: '服务记录保存失败，请重试。' };
  }
}
