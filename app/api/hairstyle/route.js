function getErrorMessage(data, fallback) {
  return (
    data?.message ||
    data?.code ||
    data?.output?.message ||
    data?.output?.code ||
    fallback
  );
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: '请求内容无效，请重试。' }, { status: 400 });
  }

  const { imageUrl, prompt, maskImageUrl } = body ?? {};
  const hasMaskImageUrl = maskImageUrl !== undefined;
  if (typeof imageUrl !== 'string' || typeof prompt !== 'string' || !prompt.trim()) {
    return Response.json(
      { message: '请提供有效的图片地址和发型描述。' },
      { status: 400 },
    );
  }

  try {
    const parsedImageUrl = new URL(imageUrl);
    if (!['http:', 'https:'].includes(parsedImageUrl.protocol)) {
      throw new Error('Unsupported image URL protocol');
    }
  } catch {
    return Response.json({ message: '图片地址无效，请重新上传。' }, { status: 400 });
  }

  if (hasMaskImageUrl) {
    if (typeof maskImageUrl !== 'string') {
      return Response.json({ message: '蒙版地址无效，请重新上传。' }, { status: 400 });
    }

    try {
      const parsedMaskImageUrl = new URL(maskImageUrl);
      if (!['http:', 'https:'].includes(parsedMaskImageUrl.protocol)) {
        throw new Error('Unsupported mask image URL protocol');
      }
    } catch {
      return Response.json({ message: '蒙版地址无效，请重新上传。' }, { status: 400 });
    }
  }

  const { AI_API_URL, AI_API_KEY, AI_MODEL } = process.env;
  if (!AI_API_URL || !AI_API_KEY || !AI_MODEL) {
    return Response.json(
      { message: 'AI 服务暂不可用，请稍后再试。' },
      { status: 503 },
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const response = await fetch(AI_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
        'X-DashScope-Async': 'enable',
      },
      body: JSON.stringify({
        model: AI_MODEL,
        input: {
          function: hasMaskImageUrl
            ? 'description_edit_with_mask'
            : 'description_edit',
          prompt: prompt.trim(),
          base_image_url: imageUrl,
          ...(hasMaskImageUrl ? { mask_image_url: maskImageUrl } : {}),
        },
        parameters: { strength: hasMaskImageUrl ? 0.5 : 0.28 },
      }),
      signal: controller.signal,
    });

    let data;
    try {
      data = await response.json();
    } catch {
      return Response.json(
        { message: 'AI 服务返回了无法识别的响应，请稍后重试。' },
        { status: 502 },
      );
    }

    if (!response.ok) {
      return Response.json(
        { message: getErrorMessage(data, 'AI 任务提交失败，请稍后重试。') },
        { status: 502 },
      );
    }

    const taskId = data?.output?.task_id ?? data?.task_id;
    if (typeof taskId !== 'string' || !taskId) {
      return Response.json(
        { message: 'AI 服务未返回任务编号，请稍后重试。' },
        { status: 502 },
      );
    }

    return Response.json({ taskId });
  } catch (error) {
    return Response.json(
      {
        message:
          error?.name === 'AbortError'
            ? '连接 AI 服务超时，请稍后重试。'
            : '无法连接 AI 服务，请检查网络后重试。',
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
