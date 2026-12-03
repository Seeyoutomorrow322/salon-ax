'use client';

import { useLanguage } from '@/i18n/LanguageProvider';
import { Lang } from '@/i18n/dict';

const options: Array<{ lang: Lang; label: string }> = [
  { lang: 'zh', label: '中文' },
  { lang: 'ko', label: '한국어' },
  { lang: 'en', label: 'English' },
];

export function LangSwitcher() {
  const { lang, setLang } = useLanguage();

  return (
    <div className="flex items-center gap-1 rounded-full border border-white/70 bg-white/45 p-1 shadow-sm" aria-label="Language">
      {options.map((option) => (
        <button
          key={option.lang}
          type="button"
          onClick={() => setLang(option.lang)}
          aria-pressed={lang === option.lang}
          className={`rounded-md px-3 py-1.5 text-sm transition ${
            lang === option.lang
              ? 'bg-stone-900 text-white shadow-sm'
              : 'text-stone-600 hover:bg-white/70'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
