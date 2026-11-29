import * as SecureStore from 'expo-secure-store';

/** SecureStore key for the GraphQL JWT. */
export const tokenKey = 'agrotech-token';

export const getToken = () => SecureStore.getItemAsync(tokenKey);
export const setToken = (token: string) => SecureStore.setItemAsync(tokenKey, token);
export const clearToken = () => SecureStore.deleteItemAsync(tokenKey);
