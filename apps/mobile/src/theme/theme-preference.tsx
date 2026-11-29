import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

// Stored with SecureStore because it is the key-value store already in the app; the value is not sensitive.
const preferenceKey = 'agrotech-theme-preference';

const isPreference = (value: unknown): value is ThemePreference => value === 'system' || value === 'light' || value === 'dark';

/** Applies the override natively too, so system dialogs, pickers and keyboards match the app. */
const applyNative = (preference: ThemePreference) =>
  Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);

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
    SecureStore.getItemAsync(preferenceKey)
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
    void SecureStore.setItemAsync(preferenceKey, next).catch(() => {});
  }, []);

  const value = useMemo(() => ({ preference, setPreference, ready }), [preference, setPreference, ready]);
  return <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>;
}

export function useThemePreference() {
  return useContext(ThemePreferenceContext);
}
