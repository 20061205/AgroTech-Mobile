import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

// Stored with SecureStore because it is the key-value store already in the app; the value is not sensitive.
const preferenceKey = 'agrotech-theme-preference';

const isPreference = (value: unknown): value is ThemePreference => value === 'system' || value === 'light' || value === 'dark';

/** Applies the override natively too, so system dialogs, pickers and keyboards match the app. */
const applyNative = (preference: ThemePreference) => {
  if (Platform.OS !== 'web' && typeof Appearance.setColorScheme === 'function') {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }
};

async function readStoredPreference(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(preferenceKey) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(preferenceKey);
}

async function writeStoredPreference(preference: ThemePreference): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.localStorage?.setItem(preferenceKey, preference);
    } catch {
      // Ignore storage errors on restricted web contexts.
    }
    return;
  }
  await SecureStore.setItemAsync(preferenceKey, preference);
}

type ThemePreferenceValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  /** False until the saved preference has been read, so the splash screen can wait for it. */
  ready: boolean;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue>({
  preference: 'system',
  setPreference: () => {},
  ready: true,
});

export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    readStoredPreference()
      .catch(() => null)
      .then(stored => {
        if (!active) return;
        const saved = isPreference(stored) ? stored : 'system';
        applyNative(saved);
        setPreferenceState(saved);
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    applyNative(next);
    setPreferenceState(next);
    void writeStoredPreference(next).catch(() => {});
  }, []);

  const value = useMemo(() => ({ preference, setPreference, ready }), [preference, setPreference, ready]);
  return <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>;
}

export function useThemePreference() {
  return useContext(ThemePreferenceContext);
}
