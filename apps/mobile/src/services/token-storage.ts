import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** SecureStore key for the GraphQL JWT. */
export const tokenKey = 'agrotech-token';

// In-memory fallback for web SSR or contexts where Web Storage is unavailable.
let memoryToken: string | null = null;

function readWebToken(): string | null {
  try {
    return globalThis.sessionStorage?.getItem(tokenKey) ?? memoryToken;
  } catch {
    return memoryToken;
  }
}

function writeWebToken(token: string | null): void {
  memoryToken = token;
  try {
    if (!globalThis.sessionStorage) return;
    if (token === null) globalThis.sessionStorage.removeItem(tokenKey);
    else globalThis.sessionStorage.setItem(tokenKey, token);
  } catch {
    // Keep the in-memory token if browser storage is blocked.
  }
}

export const getToken = async () =>
  Platform.OS === 'web' ? readWebToken() : SecureStore.getItemAsync(tokenKey);

export const setToken = async (token: string) => {
  if (Platform.OS === 'web') writeWebToken(token);
  else await SecureStore.setItemAsync(tokenKey, token);
};

export const clearToken = async () => {
  if (Platform.OS === 'web') writeWebToken(null);
  else await SecureStore.deleteItemAsync(tokenKey);
};
