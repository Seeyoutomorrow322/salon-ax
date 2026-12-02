import { randomUUID } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const CUSTOMER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONSULTATION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POLL_INTERVAL_MS = 2_000;
const MAX_POLL_ATTEMPTS = 45;

function failure(requestId, errorMessage, status) {
  return Response.json(
    { status: 'failed', requestId, errorMessage },
    { status },
  );
}

function extensionForType(type) {
  return type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
}

function getPublicUrl(supabase, path) {
  const { data } = supabase.storage.from('customer-photos').getPublicUrl(path);
  if (!data?.publicUrl) throw new Error('无法获取图片存储地址。');
  return data.publicUrl;
}

async function uploadImage(supabase, consultationId, prefix, file, contentType) {
  const path = `${consultationId}/${prefix}-${randomUUID()}.${extensionForType(contentType)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error } = await supabase.storage
    .from('customer-photos')
    .upload(path, bytes, { contentType, upsert: false });
  if (error) throw new Error('原图上传失败，请稍后重试。');
  return path;
}

async function removeStoredFiles(supabase, paths) {
  const nonEmptyPaths = paths.filter(Boolean);
  if (!nonEmptyPaths.length) return;
  const { error } = await supabase.storage
    .from('customer-photos')
    .remove(nonEmptyPaths);
  if (error) console.error('Failed to clean up failed transformation images.');
}

export async function POST(request) {
  const requestId = randomUUID();
  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return failure(requestId, '请重新选择照片并重试。', 400);
  }

  const consultationId = String(formData.get('consultationId') || '');
  const customerId = String(formData.get('customerId') || '');
  const stylePrompt = String(formData.get('stylePrompt') || '').trim();
  const photo = formData.get('photo');
  const mask = formData.get('mask');
  const consent = String(formData.get('photoConsent') || '');
  if (
    !CONSULTATION_ID_PATTERN.test(consultationId) ||
    !CUSTOMER_ID_PATTERN.test(customerId) ||
    !stylePrompt ||
    stylePrompt.length > 1000 ||
    consent !== 'true' ||
    !(photo instanceof File) ||
    !ALLOWED_FILE_TYPES.has(photo.type) ||
    photo.size === 0 ||
    photo.size > MAX_FILE_SIZE ||
    (mask !== null &&
      (!(mask instanceof File) ||
        mask.type !== 'image/png' ||
        mask.size === 0 ||
        mask.size > MAX_FILE_SIZE))
  ) {
    return failure(requestId, '照片、授权或发型描述无效。', 400);
  }

  const { AI_API_URL, AI_API_KEY, AI_MODEL } = process.env;
  if (!AI_API_URL || !AI_API_KEY || !AI_MODEL) {
    return failure(requestId, 'AI 图像服务尚未配置。', 503);
  }

  let endpoint;
  try {
    endpoint = new URL(AI_API_URL);
    if (!['https:', 'http:'].includes(endpoint.protocol)) throw new Error();
  } catch {
    return failure(requestId, 'AI 图像服务地址配置无效。', 503);
  }

  let supabase;
  const uploadedPaths = [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    supabase = await createClient();
    const { error: consentError } = await supabase.from('consents').insert({
      customer_id: customerId,
      photo_consent: true,
    });
    if (consentError) throw new Error('照片授权记录保存失败，未上传照片。');

    const originalPath = await uploadImage(
      supabase,
      consultationId,
      'original',
      photo,
      photo.type,
    );
    uploadedPaths.push(originalPath);
    const originalImageUrl = getPublicUrl(supabase, originalPath);
    let maskImageUrl;
    if (mask instanceof File) {
      const maskPath = await uploadImage(
        supabase,
        consultationId,
        'mask',
        mask,
        'image/png',
      );
      uploadedPaths.push(maskPath);
      maskImageUrl = getPublicUrl(supabase, maskPath);
    }

    const submitResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
        'X-DashScope-Async': 'enable',
      },
      body: JSON.stringify({
        model: AI_MODEL,
        input: {
          function: maskImageUrl
            ? 'description_edit_with_mask'
            : 'description_edit',
          prompt: stylePrompt,
          base_image_url: originalImageUrl,
          ...(maskImageUrl ? { mask_image_url: maskImageUrl } : {}),
        },
        parameters: { strength: maskImageUrl ? 0.5 : 0.28 },
      }),
      signal: controller.signal,
      cache: 'no-store',
    });
    const submitBody = await submitResponse.json().catch(() => null);
    const taskId = submitBody?.output?.task_id ?? submitBody?.task_id;
    if (!submitResponse.ok || typeof taskId !== 'string' || !taskId) {
      console.error('AI image provider rejected transformation', requestId);
      throw new Error('AI 图像任务提交失败，请重试。');
    }

    const tasksEndpoint =
      process.env.AI_TASKS_API_URL ||
      'https://dashscope.aliyuncs.com/api/v1/tasks';
    let resultImageUrl = '';
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      const pollResponse = await fetch(
        `${tasksEndpoint.replace(/\/$/, '')}/${encodeURIComponent(taskId)}`,
        {
          headers: { Authorization: `Bearer ${AI_API_KEY}` },
          signal: controller.signal,
          cache: 'no-store',
        },
      );
      const task = await pollResponse.json().catch(() => null);
      if (!pollResponse.ok) {
        throw new Error('AI 图像任务状态查询失败。');
      }

      const taskStatus = task?.output?.task_status;
      if (taskStatus === 'FAILED') {
        throw new Error('AI 图像生成失败，请重试。');
      }
      if (taskStatus === 'SUCCEEDED') {
        resultImageUrl = task?.output?.results?.[0]?.url || '';
        break;
      }
      if (!['PENDING', 'RUNNING'].includes(taskStatus)) {
        throw new Error('AI 服务返回了未知任务状态。');
      }
    }
    if (!resultImageUrl) throw new Error('AI 图像生成超时，请重试。');

    const parsedResultUrl = new URL(resultImageUrl);
    if (
      parsedResultUrl.protocol !== 'https:' ||
      parsedResultUrl.username ||
      parsedResultUrl.password ||
      parsedResultUrl.port
    ) {
      throw new Error('AI 返回了无效的结果图片地址。');
    }

    const imageResponse = await fetch(parsedResultUrl, {
      signal: controller.signal,
      redirect: 'error',
    });
    if (!imageResponse.ok) throw new Error('AI 结果图片下载失败，请重试。');
    const contentType = imageResponse.headers.get('content-type')?.split(';')[0];
    if (!ALLOWED_FILE_TYPES.has(contentType)) {
      throw new Error('AI 返回的结果不是支持的图片格式。');
    }
    const resultBytes = new Uint8Array(await imageResponse.arrayBuffer());
    if (resultBytes.byteLength === 0 || resultBytes.byteLength > MAX_FILE_SIZE) {
      throw new Error('AI 结果图片大小无效。');
    }
    const resultPath = `${consultationId}/result-${randomUUID()}.${extensionForType(contentType)}`;
    const { error: resultUploadError } = await supabase.storage
      .from('customer-photos')
      .upload(resultPath, resultBytes, {
        contentType,
        upsert: false,
      });
    if (resultUploadError) throw new Error('AI 结果图片保存失败，请重试。');
    uploadedPaths.push(resultPath);

    return Response.json({
      status: 'success',
      resultUrl: getPublicUrl(supabase, resultPath),
      originalImagePath: originalPath,
      resultImagePath: resultPath,
      requestId,
    });
  } catch (error) {
    if (supabase) await removeStoredFiles(supabase, uploadedPaths);
    const timedOut = error?.name === 'AbortError';
    console.error('AI image transformation failed', requestId);
    return failure(
      requestId,
      timedOut
        ? 'AI 图像生成超时，请重试。'
        : error instanceof Error
          ? error.message
          : 'AI 图像生成失败，请重试。',
      502,
    );
  } finally {
    clearTimeout(timeout);
  }
}
