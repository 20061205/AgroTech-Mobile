import { TextInput, View, type TextInputProps } from 'react-native';

import { createStyles, touchTarget, useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = TextInputProps & { label?: string };

export function TextField({ label, multiline, style, ...props }: Props) {
  const s = useStyles();
  const t = useTheme();
  return (
    <View style={s.field}>
      {label && <AppText variant="label" style={s.label}>{label}</AppText>}
      <TextInput
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor={t.colors.placeholder}
        multiline={multiline}
        {...props}
        style={[s.input, multiline && s.multiline, style]}
      />
    </View>
  );
}

const useStyles = createStyles(t => ({
  field: { marginTop: t.spacing.md },
  label: { fontSize: 14, marginBottom: t.spacing.xs },
  input: {
    minHeight: touchTarget,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.inputBorder,
    borderRadius: t.radius.md,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: t.colors.text,
    fontSize: 15,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
}));
