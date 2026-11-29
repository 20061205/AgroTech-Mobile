import { Pressable, View } from 'react-native';

import { createStyles } from '@/theme';

import { AppText } from './AppText';

type Props = { text: string; tone?: 'success' | 'error'; onDismiss?: () => void };

/** Feedback banner shown on the screen that triggered an action. */
export function InlineMessage({ text, tone = 'success', onDismiss }: Props) {
  const s = useStyles();
  const textStyle = tone === 'error' ? s.errorText : s.successText;
  return (
    <View style={[s.box, tone === 'error' ? s.error : s.success]} accessibilityLiveRegion="polite">
      <AppText style={[s.text, textStyle]}>{text}</AppText>
      {onDismiss && (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" hitSlop={12} onPress={onDismiss}>
          <AppText style={[s.close, textStyle]}>×</AppText>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = createStyles(t => ({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    borderRadius: t.radius.md,
    padding: t.spacing.md,
    marginVertical: t.spacing.md,
  },
  success: { backgroundColor: t.colors.successBackground },
  error: { backgroundColor: t.colors.dangerBackground },
  text: { flex: 1 },
  successText: { color: t.colors.successText },
  errorText: { color: t.colors.dangerText },
  close: { fontSize: 20, lineHeight: 22, paddingLeft: t.spacing.md },
}));
