import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { formatDate, isLanguage, translate, type Language } from './locale';
import type { MessageKey } from './messages';

const preferenceKey = 'agrotech.language';
const LanguageContext = createContext<{
  language: Language;
  setLanguage: (value: Language) => Promise<void>;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
  date: (value: string) => string;
} | null>(null);

async function readLanguage() {
  return Platform.OS === 'web'
    ? globalThis.localStorage?.getItem(preferenceKey) ?? null
    : SecureStore.getItemAsync(preferenceKey);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrentLanguage] = useState<Language>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void readLanguage().then(value => {
      if (active && isLanguage(value)) setCurrentLanguage(value);
    }).catch(() => {
      // Keep English if device storage is unavailable.
    }).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  async function setLanguage(value: Language) {
    setCurrentLanguage(value);
    if (Platform.OS === 'web') globalThis.localStorage.setItem(preferenceKey, value);
    else await SecureStore.setItemAsync(preferenceKey, value);
  }

  return <LanguageContext.Provider value={{
    language, setLanguage,
    t: (key, values) => translate(language, key, values),
    date: value => formatDate(language, value),
  }}>{ready ? children : null}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('LanguageProvider is required.');
  return context;
}
