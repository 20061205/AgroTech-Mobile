import { Image } from 'expo-image';
import { View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { AppText, Card } from '@/components/ui';
import { createStyles, useTheme } from '@/theme';

import type { Crop } from '../types';

export function CropCard({ crop, onPress }: { crop: Crop; onPress: () => void }) {
  const s = useStyles();
  const t = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={'Open details for ' + crop.name} style={s.card}>
      <View style={s.row}>
        <View style={s.thumb}>
          {crop.image ? (
            <Image source={{ uri: crop.image }} style={s.image} contentFit="cover" accessible={false} />
          ) : (
            <Icon name="leaf" size={26} color={t.colors.onPrimarySoft} />
          )}
        </View>
        <View style={s.text}>
          <AppText variant="cardTitle" numberOfLines={1}>{crop.name}</AppText>
          {crop.scientificName && <AppText style={s.scientific} numberOfLines={1}>{crop.scientificName}</AppText>}
          <AppText variant="muted" numberOfLines={2}>{crop.type || 'Crop'} · {crop.description || 'Details available.'}</AppText>
        </View>
        <Icon name="chevronRight" size={18} color={t.colors.textMuted} />
      </View>
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: t.radius.md,
    overflow: 'hidden',
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  text: { flex: 1, gap: 2 },
  scientific: { ...t.typography.caption, fontStyle: 'italic', color: t.colors.textMeta },
}));
