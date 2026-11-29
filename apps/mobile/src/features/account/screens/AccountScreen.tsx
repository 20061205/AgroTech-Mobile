import { Alert, View } from 'react-native';

import { AppText, Button, Card, DetailRow, ErrorState, Hero, Screen, SectionHeader, Tag, ThemeSelector } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { createStyles } from '@/theme';

export function AccountScreen() {
  const s = useStyles();
  const { user, profileError, refreshProfile, signOut } = useSession();

  function confirmSignOut() {
    Alert.alert('Sign out', 'Do you want to sign out of AgroTech?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <Screen>
      <SectionHeader first title="Your account" />
      {profileError && !user && (
        <ErrorState text="Your profile could not be loaded. Check your connection and try again." onRetry={() => void refreshProfile()} />
      )}
      {user && (
        <Card>
          <AppText variant="cardTitle">{user.name || user.username}</AppText>
          <AppText variant="muted">@{user.username}</AppText>
          <View style={s.roles}>
            {user.roles.map(role => <Tag key={role} label={role.toLowerCase()} chip />)}
          </View>
          <DetailRow label="Signed in as" value={user.name || user.username} />
        </Card>
      )}

      <SectionHeader title="Appearance" subtitle="System follows your phone's light or dark setting." />
      <ThemeSelector />

      <View style={s.hero}>
        <Hero
          eyebrow="Assistant"
          title="Grounded assistant is next."
          body="It will only use reviewed crop guides, weather, market data, and consented scan results. It is not enabled until those sources and provider configuration are complete."
        />
      </View>

      <Button label="Sign out" icon="logout" variant="outline" onPress={confirmSignOut} style={s.signOut} />
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.xs, marginTop: t.spacing.sm },
  hero: { marginTop: t.spacing.xxl },
  signOut: { marginTop: t.spacing.xl },
}));
