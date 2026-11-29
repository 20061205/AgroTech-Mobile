import { Image } from 'expo-image';
import { View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { createStyles, useTheme } from '@/theme';

/** Listing photo, or a basket placeholder when the farmer has not added one. */
export function ListingThumb({ uri, size = 64 }: { uri?: string | null; size?: number }) {
  const s = useStyles();
  const t = useTheme();
  return (
    <View style={[s.thumb, { width: size, height: size }]}>
      {uri ? (
        <Image source={{ uri }} style={s.image} contentFit="cover" accessible={false} />
      ) : (
        <Icon name="basket" size={Math.round(size * 0.42)} color={t.colors.onPrimarySoft} />
      )}
    </View>
  );
}

const useStyles = createStyles(t => ({
  thumb: {
    borderRadius: t.radius.md,
    overflow: 'hidden',
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
}));
