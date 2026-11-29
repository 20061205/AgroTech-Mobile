import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createStyles } from '@/theme';

type Props = {
  children: ReactNode;
  /** Pad the top safe area. Only needed on screens without a navigation header. */
  safeTop?: boolean;
  /** Wrap in KeyboardAvoidingView for screens with text inputs. */
  keyboard?: boolean;
};

/** Scrollable, themed screen container with consistent padding. */
export function Screen({ children, safeTop, keyboard }: Props) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const content = (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 40 }, safeTop && { paddingTop: insets.top + 20 }]}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
  if (!keyboard) return <View style={s.root}>{content}</View>;
  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {content}
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles(t => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  scroll: { flex: 1 },
  content: { padding: t.spacing.xl },
}));
