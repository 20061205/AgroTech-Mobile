import { AppText, Card } from '@/components/ui';
import { createStyles } from '@/theme';

import type { Crop } from '../types';

export function CropCard({ crop, onPress }: { crop: Crop; onPress: () => void }) {
  const s = useStyles();
  return (
    <Card onPress={onPress} accessibilityLabel={'Open details for ' + crop.name} style={s.card}>
      <AppText variant="cardTitle" style={s.title}>{crop.name}</AppText>
      <AppText variant="muted">{crop.type || 'Crop'} · {crop.description || 'Details available.'}</AppText>
      <AppText variant="label" style={s.link}>View crop details ›</AppText>
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  title: { marginBottom: t.spacing.xs },
  link: { color: t.colors.onPrimarySoft, marginTop: t.spacing.sm + 2 },
}));
