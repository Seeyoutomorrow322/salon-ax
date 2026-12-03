import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';

const CHANNELS = new Set(['moments', 'xiaohongshu', 'followup']);
const LANGUAGES = new Set(['zh', 'ko', 'en']);
const MAX_PROMOTION_LENGTH = 1000;

const channelInstructions = {
  moments: 'Write a friendly, natural social post suitable for WeChat Moments.',
  xiaohongshu:
    'Write an engaging Xiaohongshu-style post with a clear title and a few relevant hashtags.',
  followup:
    'Write a warm, concise one-to-one customer follow-up message. Do not imply prior conversations or purchases not provided.',
};

const languageInstructions = {
  zh: 'Write in Simplified Chinese.',
  ko: 'Write in Korean.',
  en: 'Write in English.',
};

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ code: 'INVALID_REQUEST' }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    typeof body.customerId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      body.customerId,
    ) ||
    !CHANNELS.has(body.channel) ||
    typeof body.promotion !== 'string' ||
    !body.promotion.trim() ||
    body.promotion.trim().length > MAX_PROMOTION_LENGTH ||
    !LANGUAGES.has(body.language)
  ) {
    return Response.json({ code: 'INVALID_REQUEST' }, { status: 400 });
  }

  const marketingApiUrl =
    process.env.MARKETING_AI_API_URL ||
    getDashScopeChatEndpoint(process.env.AI_API_URL);
  const marketingApiKey =
    process.env.MARKETING_AI_API_KEY || process.env.AI_API_KEY;
  const marketingModel = process.env.MARKETING_AI_MODEL || 'qwen-turbo';
  if (!marketingApiKey) {
    return Response.json({ code: 'AI_NOT_CONFIGURED' }, { status: 503 });
  }

  let endpoint;
  try {
    endpoint = new URL(marketingApiUrl);
  } catch {
    console.error('Marketing AI endpoint configuration is invalid.');
    return Response.json({ code: 'AI_NOT_CONFIGURED' }, { status: 503 });
  }
  if (endpoint.protocol !== 'https:') {
    console.error('Marketing AI endpoint must use HTTPS.');
    return Response.json({ code: 'AI_NOT_CONFIGURED' }, { status: 503 });
  }

  try {
    const supabase = await createClient();
    const { data: customer, error } = await supabase
      .from('customers')
      .select('id')
      .eq('id', body.customerId)
      .maybeSingle();

    if (error) {
      console.error('Marketing customer could not be verified.');
      return Response.json({ code: 'CUSTOMER_LOOKUP_FAILED' }, { status: 503 });
    }
    if (!customer) {
      return Response.json({ code: 'CUSTOMER_NOT_FOUND' }, { status: 404 });
    }
  } catch {
    console.error('Marketing customer could not be verified.');
    return Response.json({ code: 'CUSTOMER_LOOKUP_FAILED' }, { status: 503 });
  }

  const prompt = [
    channelInstructions[body.channel],
    languageInstructions[body.language],
    'Create one ready-to-edit marketing draft based only on the promotion below.',
    'Do not invent prices, dates, terms, guarantees, or salon details.',
    'Return only the copy, without analysis or code fences.',
    `Promotion details:\n${body.promotion.trim()}`,
  ].join('\n\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${marketingApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: marketingModel,
        messages: [
          {
            role: 'system',
            content:
              'You are a careful salon marketing copywriter. Do not claim that a message has been sent.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 500,
      }),
      signal: controller.signal,
    });

    let data;
    try {
      data = await response.json();
    } catch {
      console.error('Marketing AI returned a non-JSON response.');
      return Response.json({ code: 'AI_PROVIDER_ERROR' }, { status: 502 });
    }

    if (!response.ok) {
      console.error(`Marketing AI request failed with status ${response.status}.`);
      return Response.json({ code: 'AI_PROVIDER_ERROR' }, { status: 502 });
    }

    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      console.error('Marketing AI response did not contain generated copy.');
      return Response.json({ code: 'AI_PROVIDER_ERROR' }, { status: 502 });
    }

    return Response.json({ draftId: randomUUID(), content: content.trim() });
  } catch (error) {
    if (error?.name === 'AbortError') {
      return Response.json({ code: 'AI_TIMEOUT' }, { status: 504 });
    }
    console.error('Marketing AI request could not be completed.');
    return Response.json({ code: 'AI_PROVIDER_ERROR' }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}

function getDashScopeChatEndpoint(imageApiUrl) {
  if (imageApiUrl) {
    try {
      const imageEndpoint = new URL(imageApiUrl);
      if (imageEndpoint.hostname.endsWith('.aliyuncs.com')) {
        return `${imageEndpoint.origin}/compatible-mode/v1/chat/completions`;
      }
    } catch {
      console.warn('AI_API_URL could not be used to infer the text endpoint.');
    }
  }
  return 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
}
