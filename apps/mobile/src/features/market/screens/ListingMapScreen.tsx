import { useQuery } from '@apollo/client/react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LeafletMap } from '@/components/map/LeafletMap';
import { AppText, EmptyState, Screen } from '@/components/ui';
import { createStyles } from '@/theme';

import { locationCaption, visibleLocation } from '../components/ListingLocation';
import { LISTINGS } from '../operations';

/** Full-screen, pannable map for a listing's area (or exact pin for its owner). */
export function ListingMapScreen() {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const listings = useQuery(LISTINGS);
  const listing = listings.data?.listings.find(item => item.id === id);
  const visible = listing ? visibleLocation(listing) : null;

  if (!listing || !visible) {
    return (
      <Screen>
        <EmptyState text="No map location is available for this listing." />
      </Screen>
    );
  }

  return (
    <View style={s.root}>
      <Stack.Screen options={{ title: listing.title }} />
      <LeafletMap
        area={visible.area}
        marker={visible.marker}
        accessibilityLabel={visible.exact ? 'Map showing your pinned location' : 'Map showing the approximate area of ' + listing.title}
        style={s.map}
      />
      <View style={[s.caption, { paddingBottom: insets.bottom + 16 }]}>
        {!!listing.address && <AppText variant="label">{listing.address}</AppText>}
        <AppText variant="muted">{locationCaption(visible.exact)}</AppText>
      </View>
    </View>
  );
}

const useStyles = createStyles(t => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  map: { flex: 1, borderRadius: 0 },
  caption: {
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.xl,
    paddingTop: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
}));
