import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { createStyles, touchTarget, useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = {
  /** Raw text so the user can type decimals such as "2.5". */
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
  step?: number;
  unit: string;
  label?: string;
};

const round = (value: number) => Math.round(value * 100) / 100;

/** − [ value ] + control. The value can also be typed directly. */
export function QuantityStepper({ value, onChange, min, max, step = 1, unit, label = 'Quantity' }: Props) {
  const s = useStyles();
  const t = useTheme();
  const current = Number(value) || 0;
  const canDecrease = current - step >= min;
  const canIncrease = current + step <= max;

  return (
    <View style={s.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Decrease ' + label.toLowerCase()}
        accessibilityState={{ disabled: !canDecrease }}
        disabled={!canDecrease}
        onPress={() => onChange(String(round(current - step)))}
        style={({ pressed }) => [s.button, !canDecrease && s.disabled, pressed && s.pressed]}>
        <Icon name="remove" size={20} color={t.colors.onPrimarySoft} />
      </Pressable>
      <View style={s.valueBox}>
        <TextInput
          accessibilityLabel={label + ' in ' + unit}
          value={value}
          onChangeText={text => onChange(text.replace(',', '.').replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          selectTextOnFocus
          style={s.input}
        />
        <AppText variant="muted">{unit}</AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Increase ' + label.toLowerCase()}
        accessibilityState={{ disabled: !canIncrease }}
        disabled={!canIncrease}
        onPress={() => onChange(String(round(Math.min(max, current + step))))}
        style={({ pressed }) => [s.button, !canIncrease && s.disabled, pressed && s.pressed]}>
        <Icon name="add" size={20} color={t.colors.onPrimarySoft} />
      </Pressable>
    </View>
  );
}

const useStyles = createStyles(t => ({
  root: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
  valueBox: {
    flex: 1,
    height: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.inputBorder,
    backgroundColor: t.colors.surface,
  },
  input: { ...t.typography.subtitle, color: t.colors.text, minWidth: 36, textAlign: 'center', padding: 0 },
}));
