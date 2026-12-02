import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';

const CUSTOMER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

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
  if (typeof value !== 'string') return null;

  try {
    const url = new URL(value);
    const hostname = url.hostname;
    if (
      url.protocol !== 'https:' ||
      !hostname.startsWith('dashscope-result-') ||
      !hostname.endsWith('.aliyuncs.com') ||
      url.username ||
      url.password ||
      url.port
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

function isRecommendation(value) {
  return (
    value &&
    typeof value === 'object' &&
    typeof value.style === 'string' &&
    value.style.trim() &&
    typeof value.reason === 'string' &&
    value.reason.trim() &&
    typeof value.caution === 'string' &&
    value.caution.trim()
  );
}

async function removeStoredFile(supabase, storagePath) {
  const { error } = await supabase.storage
    .from('customer-photos')
    .remove([storagePath]);
  if (error) console.error('Failed to clean up consultation image.');
}

export async function POST(request) {
  const requestId = randomUUID();
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { code: 'INVALID_JSON', message: '请求内容无效。', requestId },
      { status: 400 },
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return Response.json(
      { code: 'INVALID_REQUEST', message: '请求参数无效。', requestId },
      { status: 400 },
    );
  }

  const {
    consultationId,
    customerId,
    originalPhotoPath = body.photoPath,
    generatedImagePath,
    chosenStyle,
    recommendations = body.suggestions,
    preferences = {},
    generatedImageUrl,
    requestId: aiRequestId,
  } = body;
  const parsedGeneratedImageUrl = generatedImagePath
    ? null
    : parseGeneratedImageUrl(generatedImageUrl);
  const normalizedConsultationId =
    typeof consultationId === 'string' &&
    CUSTOMER_ID_PATTERN.test(consultationId)
      ? consultationId
      : randomUUID();

  if (
    typeof customerId !== 'string' ||
    !CUSTOMER_ID_PATTERN.test(customerId) ||
    !isValidPhotoPath(originalPhotoPath) ||
    (generatedImagePath !== undefined && !isValidPhotoPath(generatedImagePath)) ||
    (!generatedImagePath && !parsedGeneratedImageUrl) ||
    typeof chosenStyle !== 'string' ||
    !chosenStyle.trim() ||
    (aiRequestId !== undefined &&
      (typeof aiRequestId !== 'string' ||
        !CUSTOMER_ID_PATTERN.test(aiRequestId))) ||
    !Array.isArray(recommendations) ||
    (recommendations.length !== 0 &&
      (recommendations.length !== 3 ||
        !recommendations.every(isRecommendation))) ||
    !preferences ||
    typeof preferences !== 'object' ||
    Array.isArray(preferences)
  ) {
    return Response.json(
      { code: 'INVALID_REQUEST', message: '咨询信息不完整或格式无效。', requestId },
      { status: 400 },
    );
  }

  let supabase;
  let uploadedResultPath = generatedImagePath || '';
  let consultationSaved = false;
  try {
    supabase = await createClient();

    if (!uploadedResultPath) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30_000);
      let imageResponse;
      try {
        imageResponse = await fetch(parsedGeneratedImageUrl, {
          signal: controller.signal,
          redirect: 'error',
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!imageResponse.ok) {
        throw new Error('生成图片下载失败，请稍后重试。');
      }
      const contentType = imageResponse.headers.get('content-type') || '';
      if (!/^image\/(png|jpeg|webp)$/.test(contentType)) {
        throw new Error('生成结果不是有效图片。');
      }
      const imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
      if (imageBytes.byteLength > MAX_IMAGE_SIZE) {
        throw new Error('生成图片超过大小限制。');
      }

      const extension = contentType === 'image/jpeg' ? 'jpg' : contentType.split('/')[1];
      uploadedResultPath = `${normalizedConsultationId}/result-${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('customer-photos')
        .upload(uploadedResultPath, imageBytes, { contentType, upsert: false });
      if (uploadError) throw new Error('生成图片保存失败，请稍后重试。');
    }

    const { error: consultationError } = await supabase
      .from('consultations')
      .insert({
        id: normalizedConsultationId,
        customer_id: customerId,
        photo_ref: originalPhotoPath,
        chosen_style: chosenStyle.trim(),
        selected_style: chosenStyle.trim(),
        suggestions: recommendations,
        recommendations_json: recommendations,
        preferences_json: preferences,
        status: 'completed',
        request_id: aiRequestId || null,
      });
    if (consultationError) throw new Error('咨询记录保存失败，请稍后重试。');
    consultationSaved = true;

    const { error: assetsError } = await supabase.from('generated_assets').insert({
      customer_id: customerId,
      consultation_id: normalizedConsultationId,
      kind: 'hairstyle',
      storage_path: uploadedResultPath,
      mime_type: uploadedResultPath.endsWith('.jpg')
        ? 'image/jpeg'
        : uploadedResultPath.endsWith('.webp')
          ? 'image/webp'
          : 'image/png',
    });
    if (assetsError) throw new Error('生成图片记录保存失败，请稍后重试。');

    const { error: photosError } = await supabase.from('photos').insert([
      {
        customer_id: customerId,
        consultation_id: normalizedConsultationId,
        type: 'original',
        storage_path: originalPhotoPath,
      },
      {
        customer_id: customerId,
        consultation_id: normalizedConsultationId,
        type: 'result',
        storage_path: uploadedResultPath,
      },
    ]);
    if (photosError) throw new Error('咨询照片记录保存失败，请稍后重试。');

    return Response.json({
      status: 'success',
      consultationId: normalizedConsultationId,
      requestId,
    });
  } catch (error) {
    if (supabase && consultationSaved) {
      const { error: deleteError } = await supabase
        .from('consultations')
        .delete()
        .eq('id', normalizedConsultationId);
      if (deleteError) console.error('Failed to roll back consultation record.');
    }
    if (supabase && uploadedResultPath && !generatedImagePath) {
      await removeStoredFile(supabase, uploadedResultPath);
    }

    return Response.json(
      {
        code: 'CONSULTATION_SAVE_FAILED',
        message:
          error instanceof Error ? error.message : '咨询结果保存失败，请稍后重试。',
        requestId,
      },
      { status: 500 },
    );
  }
}
