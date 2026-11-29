import { messages, type MessageKey } from './messages';

export const languages = { en: 'English', si: 'සිංහල', ta: 'தமிழ்' } as const;
export type Language = keyof typeof languages;
export const languageOptions = ['en', 'si', 'ta'] as const;

export function isLanguage(value: string | null): value is Language {
  return languageOptions.some(language => language === value);
}

export function translate(language: Language, key: MessageKey, values: Record<string, string | number> = {}) {
  const template = language === 'en' ? key : messages[key][language];
  return template.replace(/\{(\w+)\}/g, (token, name: string) => String(values[name] ?? token));
}

export function formatDate(language: Language, value: string) {
  return new Date(value).toLocaleDateString(`${language}-LK`, { timeZone: 'Asia/Colombo' });
}
