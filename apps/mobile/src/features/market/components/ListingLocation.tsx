import { Pressable, View } from 'react-native';

import { LeafletMap } from '@/components/map/LeafletMap';
import { Icon } from '@/components/navigation/Icon';
import { AppText } from '@/components/ui';
import { createStyles, useTheme } from '@/theme';

import type { Listing } from '../types';

/** What the viewer may see: the exact pin for the owner, otherwise the privacy area. */
export function visibleLocation(listing: Listing) {
  if (listing.location) return { marker: listing.location, area: null, exact: true };
  if (listing.approximateLocation) return { marker: null, area: listing.approximateLocation, exact: false };
  return null;
}

export function locationCaption(exact: boolean) {
  return exact
    ? 'Your exact pin. Buyers only see an area of about 2 km around it until you accept their order.'
    : 'Approximate area (about 2 km). The exact pickup point is shared after the farmer accepts your order.';
}

/**
 * Small, non-interactive map for the listing sheet. Panning is disabled so it cannot fight the sheet's drag
 * gesture; tapping opens the full-screen map.
 */
export function ListingLocationPreview({ listing, onOpen }: { listing: Listing; onOpen: () => void }) {
  const s = useStyles();
  const t = useTheme();
  const visible = visibleLocation(listing);

  if (!visible) {
    return (
      <View style={s.row}>
        <Icon name="location" size={18} color={t.colors.textMeta} />
        <AppText style={s.flex}>{listing.address || 'Location not provided'}</AppText>
      </View>
    );
  }

  return (
    <View style={s.section}>
      <View style={s.row}>
        <Icon name="location" size={18} color={t.colors.textMeta} />
        <AppText style={s.flex}>{listing.address || (visible.exact ? 'Pinned on the map' : 'Area shown on the map')}</AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open the map full screen"
        onPress={onOpen}
        style={({ pressed }) => [s.mapBox, pressed && s.pressed]}>
        <View pointerEvents="none" style={s.fill}>
          <LeafletMap
            interactive={false}
            area={visible.area}
            marker={visible.marker}
            accessibilityLabel={visible.exact ? 'Map showing your pinned location' : 'Map showing the approximate area of this farm'}
            style={s.fill}
          />
        </View>
        <View style={s.expand} pointerEvents="none">
          <AppText style={s.expandText}>View larger map</AppText>
        </View>
      </Pressable>
      <AppText variant="caption" style={s.caption}>{locationCaption(visible.exact)}</AppText>
    </View>
  );
}

const useStyles = createStyles(t => ({
  section: { marginTop: t.spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, marginTop: t.spacing.lg },
  flex: { flex: 1 },
  mapBox: { height: 170, marginTop: t.spacing.md, borderRadius: t.radius.lg, overflow: 'hidden' },
  pressed: { opacity: 0.9 },
  fill: { flex: 1 },
  expand: {
    position: 'absolute',
    right: t.spacing.sm,
    bottom: t.spacing.sm,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.pill,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs + 2,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  expandText: { ...t.typography.caption, fontWeight: '800', color: t.colors.primary },
  caption: { marginTop: t.spacing.sm },
}));
