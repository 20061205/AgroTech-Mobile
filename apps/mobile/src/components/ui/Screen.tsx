import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createStyles, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  /** Pad the top safe area. Only needed on screens without a navigation header. */
  safeTop?: boolean;
  /** Wrap in KeyboardAvoidingView for screens with text inputs. */
  keyboard?: boolean;
  /** Enables pull-to-refresh. */
  onRefresh?: () => void;
  refreshing?: boolean;
};

/** Scrollable, themed screen container with consistent padding. */
export function Screen({ children, safeTop, keyboard, onRefresh, refreshing = false }: Props) {
  const s = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const content = (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 40 }, safeTop && { paddingTop: insets.top + 20 }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets={keyboard}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.primary} colors={[t.colors.primary]} />
        ) : undefined
      }>
      {children}
    </ScrollView>
  );
  if (!keyboard) return <View style={s.root}>{content}</View>;
  return (
    <KeyboardAvoidingView
      style={s.root}
      behavior={Platform.select({ ios: 'padding', android: 'height' })}>
      {content}
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles(t => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  scroll: { flex: 1 },
  content: { padding: t.spacing.xl },
}));
