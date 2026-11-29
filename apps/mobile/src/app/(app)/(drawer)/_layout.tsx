import { Drawer } from 'expo-router/drawer';

import { DrawerContent } from '@/components/navigation/DrawerContent';
import { Icon, type IconName } from '@/components/navigation/Icon';
import { useTheme } from '@/theme';

const screens: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'crops', title: 'Crop Library', icon: 'library' },
  { name: 'market', title: 'Market', icon: 'market' },
  { name: 'orders', title: 'My orders', icon: 'orders' },
  { name: 'scan', title: 'Crop scan', icon: 'scan' },
  { name: 'community', title: 'Community', icon: 'community' },
  { name: 'account', title: 'Account', icon: 'account' },
];

/** Sidebar navigation between the main sections. */
export default function DrawerLayout() {
  const t = useTheme();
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
            title: screen.title,
            drawerIcon: ({ color, size }) => <Icon name={screen.icon} size={size} color={color} />,
          }}
        />
      ))}
    </Drawer>
  );
}
