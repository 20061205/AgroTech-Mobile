export type AssistantLanguage = 'en' | 'si' | 'ta';

export function assistantText(language: AssistantLanguage, en: string, si: string, ta: string) {
  return { en, si, ta }[language];
}
