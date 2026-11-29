import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';
import * as SecureStore from 'expo-secure-store';

export const tokenKey = 'agrotech-token';
const endpoint = process.env.EXPO_PUBLIC_GRAPHQL_URL;
const authentication = new SetContextLink(async ({ headers }) => {
  const token = await SecureStore.getItemAsync(tokenKey);
  return { headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) } };
});

export const client = new ApolloClient({
  link: ApolloLink.from([authentication, new HttpLink({ uri: endpoint || 'http://10.0.2.2:4001/graphql' })]),
  cache: new InMemoryCache(),
});
