import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const CHANNELS = new Set(['moments', 'xiaohongshu', 'followup']);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidDraft(body) {
  return (
    body &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    typeof body.id === 'string' &&
    UUID_PATTERN.test(body.id) &&
    typeof body.customerId === 'string' &&
    UUID_PATTERN.test(body.customerId) &&
    CHANNELS.has(body.channel) &&
    typeof body.promotion === 'string' &&
    body.promotion.trim().length > 0 &&
    body.promotion.trim().length <= 1000 &&
    typeof body.content === 'string' &&
    body.content.trim().length > 0 &&
    body.content.trim().length <= 5000
  );
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('marketing_drafts')
      .select('id, customer_id, channel, promotion, content, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Marketing drafts could not be loaded.');
      return Response.json({ code: 'DRAFTS_LOAD_FAILED' }, { status: 500 });
    }

    return Response.json(
      { drafts: data ?? [] },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    console.error('Marketing drafts could not be loaded.');
    return Response.json({ code: 'DRAFTS_LOAD_FAILED' }, { status: 500 });
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ code: 'INVALID_REQUEST' }, { status: 400 });
  }

  if (!isValidDraft(body)) {
    return Response.json({ code: 'INVALID_REQUEST' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('marketing_drafts')
      .upsert(
        {
          id: body.id,
          customer_id: body.customerId,
          channel: body.channel,
          promotion: body.promotion.trim(),
          content: body.content.trim(),
        },
        { onConflict: 'id' },
      )
      .select('id, customer_id, channel, promotion, content, created_at')
      .single();

    if (error || !data) {
      console.error('Marketing draft could not be saved.');
      return Response.json({ code: 'DRAFT_SAVE_FAILED' }, { status: 500 });
    }

    return Response.json({ draft: data });
  } catch {
    console.error('Marketing draft could not be saved.');
    return Response.json({ code: 'DRAFT_SAVE_FAILED' }, { status: 500 });
  }
}
