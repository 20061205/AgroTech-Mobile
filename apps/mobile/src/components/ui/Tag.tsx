import { View } from 'react-native';

import { createStyles } from '@/theme';

import { AppText } from './AppText';

/** Uppercase category label. `chip` renders it inside a rounded pill. */
export function Tag({ label, chip }: { label: string; chip?: boolean }) {
  const s = useStyles();
  if (!chip) return <AppText variant="tag" style={s.plain}>{label}</AppText>;
  return (
    <View style={s.chip}>
      <AppText variant="tag">{label}</AppText>
    </View>
  );
}

const useStyles = createStyles(t => ({
  plain: { marginBottom: t.spacing.xs },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: t.colors.primarySoft,
    borderRadius: t.radius.pill,
    paddingHorizontal: t.spacing.sm + 2,
    paddingVertical: 3,
  },
}));
