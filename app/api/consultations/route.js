import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';

const CUSTOMER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PREFERENCE_KEYS = new Set(['length', 'style', 'color', 'difficulty']);

function isValidPhotoPath(photoPath) {
  return (
    typeof photoPath === 'string' &&
    photoPath.trim() === photoPath &&
    photoPath.length > 0 &&
    !photoPath.startsWith('/') &&
    !photoPath.includes('\\') &&
    !photoPath.split('/').some((segment) => !segment || segment === '.' || segment === '..')
  );
}

function parseGeneratedImageUrl(value) {
  if (typeof value !== 'string') return { url: null, hostname: '' };

  try {
    const url = new URL(value);
    const hostname = url.hostname;
    if (
      url.protocol !== 'https:' ||
      !hostname.endsWith('.aliyuncs.com') ||
      url.username ||
      url.password ||
      url.port
    ) {
      return { url: null, hostname };
    }

    return { url, hostname };
  } catch {
    return { url: null, hostname: '' };
  }
}

async function cleanupSavedResult(supabase, storagePath, consultationId) {
  if (consultationId) {
    try {
      const { error } = await supabase
        .from('consultations')
        .delete()
        .eq('id', consultationId);
      if (error) console.warn('咨询记录清理失败。');
    } catch {
      console.warn('咨询记录清理失败。');
    }
  }

  if (storagePath) {
    try {
      const { error } = await supabase.storage
        .from('customer-photos')
        .remove([storagePath]);
      if (error) console.warn('生成图片清理失败。');
    } catch {
      console.warn('生成图片清理失败。');
    }
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: '请求内容无效，请重试。' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return Response.json({ message: '请求参数无效，请检查后重试。' }, { status: 400 });
  }

  const {
    customerId,
    photoPath,
    chosenStyle,
    suggestions,
    generatedImageUrl,
  } = body;
  const hasPreferences = Object.hasOwn(body, 'preferences');
  const preferences = hasPreferences ? body.preferences : {};
  const validPreferences =
    !hasPreferences ||
    (preferences !== null &&
      typeof preferences === 'object' &&
      !Array.isArray(preferences) &&
      Object.getPrototypeOf(preferences) === Object.prototype &&
      Object.keys(preferences).every((key) => PREFERENCE_KEYS.has(key)));
  const generatedImage = parseGeneratedImageUrl(generatedImageUrl);
  if (
    typeof customerId !== 'string' ||
    !CUSTOMER_ID_PATTERN.test(customerId) ||
    !isValidPhotoPath(photoPath) ||
    typeof chosenStyle !== 'string' ||
    !chosenStyle.trim() ||
    !Array.isArray(suggestions) ||
    (suggestions.length !== 0 && suggestions.length !== 3) ||
    !suggestions.every(
      (suggestion) =>
        typeof suggestion === 'string' && suggestion.trim().length > 0,
    ) ||
    !validPreferences ||
    !generatedImage.url
  ) {
    return Response.json(
      {
        message: !generatedImage.url
          ? `生成结果地址无效（${generatedImage.hostname}），请重新生成。`
          : '请求参数无效，请检查后重试。',
      },
      { status: 400 },
    );
  }

  let supabase;
  let storagePath;
  let consultationId;
  let failureMessage = '咨询结果保存失败，请稍后重试。';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    supabase = await createClient();

    const imageResponse = await fetch(generatedImage.url, {
      signal: controller.signal,
      redirect: 'error',
    });
    if (!imageResponse.ok) {
      failureMessage = '生成图片下载失败，请稍后重试。';
      throw new Error('Generated image download failed');
    }

    const imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
    storagePath = `generated-${Date.now()}-${randomUUID().replaceAll('-', '')}.png`;
    const { error: uploadError } = await supabase.storage
      .from('customer-photos')
      .upload(storagePath, imageBytes, {
        contentType: 'image/png',
        upsert: false,
      });
    if (uploadError) {
      failureMessage = '生成图片保存失败，请稍后重试。';
      throw new Error('Generated image upload failed');
    }

    const { data: consultation, error: consultationError } = await supabase
      .from('consultations')
      .insert({
        customer_id: customerId,
        photo_ref: photoPath,
        chosen_style: chosenStyle.trim(),
        suggestions,
        preferences,
        status: 'saved',
      })
      .select('id')
      .single();
    if (consultationError || !consultation?.id) {
      failureMessage = '咨询记录保存失败，请稍后重试。';
      throw new Error('Consultation insert failed');
    }
    consultationId = consultation.id;

    const { error: assetError } = await supabase
      .from('generated_assets')
      .insert({
        customer_id: customerId,
        consultation_id: consultationId,
        kind: 'hairstyle',
        storage_path: storagePath,
        mime_type: 'image/png',
      });
    if (assetError) {
      failureMessage = '生成图片记录保存失败，请稍后重试。';
      throw new Error('Generated asset insert failed');
    }

    return Response.json({ consultationId });
  } catch {
    if (supabase && (storagePath || consultationId)) {
      await cleanupSavedResult(supabase, storagePath, consultationId);
    }
    return Response.json({ message: failureMessage }, { status: 500 });
  } finally {
    clearTimeout(timeout);
  }
}
