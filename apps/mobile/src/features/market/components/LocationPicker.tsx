import { View } from 'react-native';

import { LeafletMap } from '@/components/map/LeafletMap';
import type { MapPoint } from '@/components/map/types';
import { AppText, Button } from '@/components/ui';
import { createStyles } from '@/theme';

type Props = { value: MapPoint | null; onChange: (value: MapPoint | null) => void };

/** Tap the map (or drag the pin) to mark where buyers collect the harvest. */
export function LocationPicker({ value, onChange }: Props) {
  const s = useStyles();
  return (
    <View style={s.root}>
      <AppText variant="label">Farm location on map (optional)</AppText>
      <AppText variant="caption" style={s.help}>
        Zoom in and tap where buyers should collect the harvest. Buyers only see an area of about 2 km until you accept their order.
      </AppText>
      <LeafletMap
        marker={value}
        onPick={onChange}
        accessibilityLabel={value ? 'Map with your farm pin. Tap elsewhere to move it.' : 'Map. Tap to place your farm pin.'}
        style={s.map}
      />
      <View style={s.status}>
        <AppText variant="caption" style={s.flex}>
          {value ? `Pinned at ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : 'No pin placed yet.'}
        </AppText>
        {value && <Button label="Remove pin" variant="outline" onPress={() => onChange(null)} style={s.remove} />}
      </View>
    </View>
  );
}

const useStyles = createStyles(t => ({
  root: { marginTop: t.spacing.lg },
  help: { marginTop: 2, marginBottom: t.spacing.sm },
  map: { height: 260 },
  status: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, marginTop: t.spacing.sm },
  flex: { flex: 1 },
  remove: { minHeight: 40, paddingHorizontal: t.spacing.md },
}));
