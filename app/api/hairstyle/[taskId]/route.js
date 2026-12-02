function getErrorMessage(data, fallback) {
  return (
    data?.output?.message ||
    data?.output?.code ||
    data?.message ||
    data?.code ||
    fallback
  );
}

export async function GET(_request, { params }) {
  const { taskId } = await params;
  if (typeof taskId !== 'string' || !/^[\w-]+$/.test(taskId)) {
    return Response.json({ message: '任务编号无效。' }, { status: 400 });
  }

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    return Response.json(
      { message: 'AI 服务暂不可用，请稍后再试。' },
      { status: 503 },
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(
      `https://dashscope.aliyuncs.com/api/v1/tasks/${encodeURIComponent(taskId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: 'no-store',
        signal: controller.signal,
      },
    );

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
        { message: getErrorMessage(data, '查询 AI 任务失败，请稍后重试。') },
        { status: 502 },
      );
    }

    const status = data?.output?.task_status;
    if (!['PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED'].includes(status)) {
      return Response.json(
        { message: 'AI 服务返回了无法识别的任务状态。' },
        { status: 502 },
      );
    }

    return Response.json({
      status,
      imageUrl:
        status === 'SUCCEEDED' ? data?.output?.results?.[0]?.url ?? null : null,
      ...(status === 'FAILED'
        ? { error: getErrorMessage(data, 'AI 图片生成失败，请重试。') }
        : {}),
    });
  } catch (error) {
    return Response.json(
      {
        message:
          error?.name === 'AbortError'
            ? '查询 AI 任务超时，请稍后重试。'
            : '无法连接 AI 服务，请检查网络后重试。',
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
