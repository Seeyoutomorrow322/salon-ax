import type { Lang } from './dict';

const copy = {
  zh: {
    chooseStyle: '选择一个 AI 推荐方案',
    preferences: '客户想要什么发型？',
    preferencesPlaceholder: '例如：想剪短一点、日常好打理，保留自然发色',
    getRecommendations: '生成 3 种发型建议',
    recommending: 'AI 正在整理发型建议...',
    reason: '推荐理由',
    caution: '注意事项',
    retryRecommendation: '重试推荐',
    retryTransform: '重试生成',
    failed: 'AI 处理失败',
  },
  ko: {
    chooseStyle: 'AI 추천 스타일 선택',
    preferences: '고객이 원하는 헤어스타일',
    preferencesPlaceholder: '예: 조금 짧고 손질하기 쉬우며 자연스러운 색을 유지',
    getRecommendations: '헤어스타일 3가지 추천받기',
    recommending: 'AI가 헤어스타일을 추천하는 중...',
    reason: '추천 이유',
    caution: '주의 사항',
    retryRecommendation: '추천 다시 시도',
    retryTransform: '생성 다시 시도',
    failed: 'AI 처리 실패',
  },
  en: {
    chooseStyle: 'Choose an AI recommendation',
    preferences: 'What hairstyle does the customer want?',
    preferencesPlaceholder: 'Example: a little shorter, easy to maintain, keep the natural color',
    getRecommendations: 'Get 3 hairstyle recommendations',
    recommending: 'AI is preparing hairstyle recommendations...',
    reason: 'Why we recommend it',
    caution: 'Things to consider',
    retryRecommendation: 'Retry recommendations',
    retryTransform: 'Retry generation',
    failed: 'AI request failed',
  },
} as const;

export type HairDesignCopyKey = keyof typeof copy.zh;

export function getHairDesignCopy(
  language: Lang,
  key: HairDesignCopyKey,
): string {
  return copy[language][key];
}
