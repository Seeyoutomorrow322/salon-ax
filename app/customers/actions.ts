'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function saveCustomer(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  const payload = {
    name_cn: String(formData.get('name_cn') ?? '').trim(),
    name_kr: String(formData.get('name_kr') ?? '').trim(),
    name_en: String(formData.get('name_en') ?? '').trim(),
    phone: String(formData.get('phone') ?? '').trim() || null,
    email: String(formData.get('email') ?? '').trim() || null,
    birthday: String(formData.get('birthday') ?? '').trim() || null,
    notes: String(formData.get('notes') ?? '').trim() || null,
  };

  if (!payload.name_cn) {
    throw new Error('Chinese name is required');
  }

  const supabase = await createClient();
  if (id) {
    const { error } = await supabase
      .from('customers')
      .update(payload)
      .eq('id', id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('customers').insert(payload);
    if (error) throw new Error(error.message);
  }

  revalidatePath('/customers');
  redirect('/customers');
}

export async function deleteCustomer(formData: FormData) {
  const id = String(formData.get('id') ?? '');
  if (!id) return;

  const supabase = await createClient();
  const { error } = await supabase.from('customers').delete().eq('id', id);
  if (error) throw new Error(error.message);

  revalidatePath('/customers');
  redirect('/customers');
}
