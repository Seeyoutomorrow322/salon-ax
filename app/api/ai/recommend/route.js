import { randomUUID } from 'node:crypto';

function failure(requestId, errorMessage, status) {
  return Response.json(
    { status: 'failed', requestId, errorMessage },
    { status },
  );
}

function parseRecommendations(content) {
  if (typeof content !== 'string') return null;

  const json = content
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed?.recommendations) || parsed.recommendations.length !== 3) {
    return null;
  }

  const recommendations = parsed.recommendations.map((item) => ({
    style: typeof item?.style === 'string' ? item.style.trim() : '',
    reason: typeof item?.reason === 'string' ? item.reason.trim() : '',
    caution: typeof item?.caution === 'string' ? item.caution.trim() : '',
  }));
  return recommendations.every((item) => item.style && item.reason && item.caution) &&
    new Set(recommendations.map((item) => item.style.toLocaleLowerCase())).size === 3
    ? recommendations
    : null;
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

  const preferences =
    typeof body?.preferences === 'string'
      ? body.preferences.trim()
      : body?.preferences && typeof body.preferences === 'object'
        ? JSON.stringify(body.preferences)
        : '';
  if (!preferences || preferences.length > 2000) {
    return Response.json(
      { code: 'INVALID_PREFERENCES', message: '请填写有效的发型偏好。', requestId },
      { status: 400 },
    );
  }

  const { AI_API_KEY, AI_RECOMMEND_API_URL, AI_RECOMMEND_MODEL } = process.env;
  if (!AI_API_KEY || !AI_RECOMMEND_API_URL || !AI_RECOMMEND_MODEL) {
    return failure(requestId, 'AI 推荐服务尚未配置。', 503);
  }

  let endpoint;
  try {
    endpoint = new URL(AI_RECOMMEND_API_URL);
    if (!['https:', 'http:'].includes(endpoint.protocol)) throw new Error();
  } catch {
    return failure(requestId, 'AI 推荐服务地址配置无效。', 503);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: AI_RECOMMEND_MODEL,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              '你是专业发型顾问。只根据顾客偏好生成恰好3个不同方案。只返回JSON对象，格式为 {"recommendations":[{"style":"方案名","reason":"推荐理由","caution":"注意事项"}]}。不要声称看过照片或推断未提供的身体特征。',
          },
          { role: 'user', content: preferences },
        ],
      }),
      signal: controller.signal,
      cache: 'no-store',
    });

    let responseBody;
    try {
      responseBody = await response.json();
    } catch {
      return failure(requestId, 'AI 推荐服务返回了无法识别的响应。', 502);
    }
    if (!response.ok) {
      console.error('AI recommendation provider rejected request', requestId);
      return failure(requestId, 'AI 推荐暂时失败，请重试。', 502);
    }

    const content = responseBody?.choices?.[0]?.message?.content;
    const recommendations = parseRecommendations(content);
    if (!recommendations) {
      return failure(requestId, 'AI 未返回有效的 3 条发型建议。', 502);
    }

    return Response.json({ recommendations, requestId });
  } catch (error) {
    const timedOut = error?.name === 'AbortError';
    console.error('AI recommendation request failed', requestId);
    return failure(
      requestId,
      timedOut ? 'AI 推荐超时，请重试。' : 'AI 推荐服务连接失败，请重试。',
      502,
    );
  } finally {
    clearTimeout(timeout);
  }
}
