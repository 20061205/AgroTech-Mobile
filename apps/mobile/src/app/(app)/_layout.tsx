import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

// Deep links into a detail screen still get the drawer underneath to go back to.
export const unstable_settings = { initialRouteName: '(drawer)' };

/** Signed-in area: the drawer, plus detail and form screens pushed on top of it. */
export default function AppLayout() {
  const t = useTheme();
  return (
    <Stack
      screenOptions={{
        headerTintColor: t.colors.text,
        headerStyle: { backgroundColor: t.colors.surface },
        headerTitleStyle: { fontWeight: '800' },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: t.colors.background },
      }}>
      <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
      <Stack.Screen name="crop/[id]" options={{ title: 'Crop details' }} />
      <Stack.Screen name="disease/[cropId]/[key]" options={{ title: 'Disease information' }} />
      <Stack.Screen name="thread/[id]" options={{ title: 'Discussion' }} />
      <Stack.Screen name="listing/new" options={{ title: 'Publish listing' }} />
      {/* Modal so it presents above the listing bottom sheet on both platforms. */}
      <Stack.Screen name="listing/map" options={{ title: 'Location', presentation: 'modal' }} />
      <Stack.Screen
        name="order/[id]/decline"
        options={{
          presentation: 'formSheet',
          headerShown: false,
          sheetGrabberVisible: true,
          sheetAllowedDetents: [0.7, 1],
          sheetCornerRadius: 24,
          sheetExpandsWhenScrolledToEdge: true,
          contentStyle: { backgroundColor: t.colors.background },
        }}
      />
      {/* Native bottom sheet: drag the grabber (or press back on Android) to close. */}
      <Stack.Screen
        name="listing/[id]"
        options={{
          presentation: 'formSheet',
          headerShown: false,
          sheetGrabberVisible: true,
          sheetAllowedDetents: [0.75, 1],
          sheetCornerRadius: 24,
          sheetExpandsWhenScrolledToEdge: true,
          contentStyle: { backgroundColor: t.colors.background },
        }}
      />
      <Stack.Screen name="question/new" options={{ title: 'Ask farmers' }} />
    </Stack>
  );
}
