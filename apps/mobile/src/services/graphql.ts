import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';
import { Platform } from 'react-native';

import { getToken } from './token-storage';

export { tokenKey } from './token-storage';

const rawEndpoint = process.env.EXPO_PUBLIC_GRAPHQL_URL || 'http://10.0.2.2:4001/graphql';
// 10.0.2.2 only resolves inside an Android emulator; use the browser host on web.
const endpoint =
  Platform.OS === 'web' && rawEndpoint.includes('://10.0.2.2')
    ? rawEndpoint.replace('://10.0.2.2', `://${globalThis.location?.hostname || 'localhost'}`)
    : rawEndpoint;
const authentication = new SetContextLink(async ({ headers }) => {
  const token = await getToken();
  return { headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) } };
});

export const client = new ApolloClient({
  link: ApolloLink.from([authentication, new HttpLink({ uri: endpoint })]),
  cache: new InMemoryCache(),
});
