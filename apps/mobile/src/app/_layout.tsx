import { Stack } from 'expo-router';
import { ApolloProvider } from '@apollo/client/react';
import { client } from '../services/graphql';
import { LanguageProvider } from '../i18n/LanguageProvider';

export default function RootLayout() {
  return <ApolloProvider client={client}><LanguageProvider><Stack screenOptions={{ headerShown: false }} /></LanguageProvider></ApolloProvider>;
}
