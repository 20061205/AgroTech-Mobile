import { View } from 'react-native';

import { createStyles } from '@/theme';

import { AppText } from './AppText';

/** Labelled paragraph used in detail cards. */
export function DetailRow({ label, value }: { label: string; value: string }) {
  const s = useStyles();
  return (
    <View style={s.row}>
      <AppText variant="label" style={s.label}>{label}</AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

const useStyles = createStyles(t => ({
  row: { marginTop: t.spacing.md + 2 },
  label: { marginBottom: t.spacing.xs },
}));
