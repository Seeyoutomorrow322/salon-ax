import { MarketingPageClient } from '@/components/MarketingPageClient';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function MarketingPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('customers')
    .select('id, name_cn, name_kr, name_en')
    .order('name_cn', { ascending: true });

  if (error) throw new Error(error.message);

  return <MarketingPageClient customers={data ?? []} />;
}
