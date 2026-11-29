import { ApolloProvider } from '@apollo/client/react';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SessionProvider, useSession } from '@/features/auth/session';
import { client } from '@/services/graphql';
import { navigationTheme, ThemePreferenceProvider, useTheme, useThemePreference } from '@/theme';

// Keep the native splash visible until the stored session has been checked.
void SplashScreen.preventAutoHideAsync();
import { LanguageProvider } from '../i18n/LanguageProvider';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <LanguageProvider>
        <ThemePreferenceProvider>
          <ApolloProvider client={client}>
            <SessionProvider>
              <RootNavigator />
            </SessionProvider>
          </ApolloProvider>
        </ThemePreferenceProvider>
      </LanguageProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { status } = useSession();
  const { ready: themeReady } = useThemePreference();
  const theme = useTheme();
  const signedIn = status === 'signedIn';

  // Hide the splash only once the session and saved appearance are known, so the theme never flashes.
  useEffect(() => {
    if (status !== 'loading' && themeReady) SplashScreen.hide();
  }, [status, themeReady]);

  return (
    <ThemeProvider value={navigationTheme(theme)}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
