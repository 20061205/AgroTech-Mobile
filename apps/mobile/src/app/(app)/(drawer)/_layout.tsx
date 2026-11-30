import { Drawer } from 'expo-router/drawer';

import { DrawerContent } from '@/components/navigation/DrawerContent';
import { Icon, type IconName } from '@/components/navigation/Icon';
import { useSession } from '@/features/auth/session';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useTheme } from '@/theme';

const screens: { name: string; title: import('@/i18n/messages').MessageKey; icon: IconName; farmerOnly?: boolean }[] = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'crops', title: 'Crop Library', icon: 'library' },
  { name: 'diseases', title: 'Disease Library' as import('@/i18n/messages').MessageKey, icon: 'leaf' },
  { name: 'market', title: 'Market', icon: 'market' },
  { name: 'orders', title: 'My orders', icon: 'orders' },
  { name: 'incoming', title: 'Incoming orders', icon: 'incoming', farmerOnly: true },
  { name: 'scan', title: 'Crop scan', icon: 'scan' },
  { name: 'community', title: 'Community', icon: 'community' },
  { name: 'assistant', title: 'Assistant', icon: 'assistant' },
  { name: 'account', title: 'Account', icon: 'account' },
];

/** Sidebar navigation between the main sections. */
export default function DrawerLayout() {
  const t = useTheme();
  const { t: translate } = useLanguage();
  const { user } = useSession();
  const isFarmer = !!user?.roles.includes('FARMER');
  return (
    <Drawer
      drawerContent={props => <DrawerContent {...props} />}
      screenOptions={{
        headerTintColor: t.colors.text,
        headerStyle: { backgroundColor: t.colors.surface },
        headerTitleStyle: { fontWeight: '800' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: t.colors.background },
        drawerStyle: { backgroundColor: t.colors.surface },
        drawerActiveTintColor: t.colors.onPrimarySoft,
        drawerActiveBackgroundColor: t.colors.primarySoft,
        drawerInactiveTintColor: t.colors.textMuted,
        drawerLabelStyle: { fontWeight: '700', fontSize: 15 },
        drawerItemStyle: { borderRadius: t.radius.md },
      }}>
      {screens.map(screen => (
        <Drawer.Screen
          key={screen.name}
          name={screen.name}
          options={{
            title: translate(screen.title),
            drawerIcon: ({ color, size }) => <Icon name={screen.icon} size={size} color={color} />,
            // Farmer-only sections stay registered (deep links still resolve) but are hidden from other accounts.
            ...(screen.farmerOnly && !isFarmer ? { drawerItemStyle: { display: 'none' } } : {}),
          }}
        />
      ))}
    </Drawer>
  );
}
