import { DrawerContentScrollView, DrawerItemList, type DrawerContentComponentProps } from 'expo-router/drawer';
import { Alert, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Tag } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { createStyles, touchTarget, useTheme, useThemePreference } from '@/theme';

import { Icon } from './Icon';

/** Sidebar: brand and signed-in user, navigation items, and a pinned sign-out action. */
export function DrawerContent(props: DrawerContentComponentProps) {
  const s = useStyles();
  const t = useTheme();
  const { user, signOut } = useSession();
  const { setPreference } = useThemePreference();

  function confirmSignOut() {
    Alert.alert('Sign out', 'Do you want to sign out of AgroTech?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  // SafeAreaView measures the drawer itself, so the status bar and the system navigation bar
  // (gesture handle or 3-button bar) never overlap the header or the sign-out footer.
  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <DrawerContentScrollView {...props} contentContainerStyle={s.scroll}>
        <View style={s.brand}>
          <View style={s.brandRow}>
            <View style={s.logo}>
              <Icon name="leaf" size={22} color={t.colors.onPrimary} />
            </View>
            <View style={s.brandText}>
              <AppText style={s.brandName}>AGROTECH</AppText>
              <AppText variant="caption">Farmer-first field companion</AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              hitSlop={8}
              onPress={() => setPreference(t.scheme === 'dark' ? 'light' : 'dark')}
              style={({ pressed }) => [s.themeToggle, pressed && s.pressed]}>
              <Icon name={t.scheme === 'dark' ? 'themeLight' : 'themeDark'} size={20} color={t.colors.textMuted} />
            </Pressable>
          </View>
          {user && (
            <View style={s.user}>
              <AppText variant="cardTitle" numberOfLines={1}>{user.name || user.username}</AppText>
              <View style={s.roles}>
                {user.roles.map(role => <Tag key={role} label={role.toLowerCase()} chip />)}
              </View>
            </View>
          )}
        </View>
        <DrawerItemList {...props} />
      </DrawerContentScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={confirmSignOut}
        style={({ pressed }) => [s.footer, pressed && s.pressed]}>
        <Icon name="logout" size={22} color={t.colors.textMuted} />
        <AppText variant="label" style={s.signOut}>Sign out</AppText>
      </Pressable>
    </SafeAreaView>
  );
}

const useStyles = createStyles(t => ({
  root: { flex: 1, backgroundColor: t.colors.surface },
  // Override the scroll view's own inset padding: the SafeAreaView above already applies it.
  scroll: { paddingTop: 0, paddingBottom: t.spacing.sm },
  brand: {
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.lg,
    marginBottom: t.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  logo: {
    width: 40,
    height: 40,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: { flex: 1 },
  brandName: { fontWeight: '900', fontSize: 18, letterSpacing: 2, color: t.colors.text },
  themeToggle: {
    width: 40,
    height: 40,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surfaceMuted,
  },
  user: { marginTop: t.spacing.lg, gap: t.spacing.sm },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.xs },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: touchTarget,
    paddingHorizontal: t.spacing.xl,
    paddingVertical: t.spacing.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  signOut: { color: t.colors.textMuted },
  pressed: { backgroundColor: t.colors.overlay },
}));
