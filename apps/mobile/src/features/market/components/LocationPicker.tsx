import { View } from 'react-native';

import { LeafletMap } from '@/components/map/LeafletMap';
import { AppText, Button, InlineMessage, TextField } from '@/components/ui';
import type { SelectedLocation } from '@/features/location/types';
import { useLocationSelection } from '@/features/location/use-location';
import { createStyles } from '@/theme';

type Props = { value: SelectedLocation | null; onChange: (value: SelectedLocation | null) => void; readOnly?: boolean };

/** GPS and map selection remain synchronized until the parent explicitly submits this location. */
export function LocationPicker({ value, onChange, readOnly = false }: Props) {
  const s = useStyles();
  const { loading, error, clearError, useCurrentLocation, selectManual, updateAddress } = useLocationSelection(value, onChange);
  const accuracyArea = value?.accuracy == null ? null : { lat: value.lat, lng: value.lng, radiusMeters: value.accuracy };
  return (
    <View style={s.root}>
      <AppText variant="label">Farm location on map (optional)</AppText>
      <AppText variant="caption" style={s.help}>
        Use your current location or place the pin yourself. Buyers only see an area of about 2 km until you accept their order.
      </AppText>
      {!readOnly && <Button label="Use my current location" icon="location" variant="soft" loading={loading} onPress={() => void useCurrentLocation()} />}
      {!!error && <InlineMessage text={error} tone="error" onDismiss={clearError} />}
      <LeafletMap
        marker={value}
        area={accuracyArea}
        interactive={!readOnly}
        onPick={readOnly ? undefined : point => selectManual(point.lat, point.lng)}
        accessibilityLabel={value ? 'Map with your farm pin. Tap elsewhere to move it.' : 'Map. Tap to place your farm pin.'}
        style={s.map}
      />
      <View style={s.status}>
        <AppText variant="caption" style={s.flex}>
          {value ? `Pinned at ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}${value.accuracy ? ` (accurate to about ${Math.round(value.accuracy)} m)` : ''}` : 'No pin placed yet.'}
        </AppText>
        {value && !readOnly && <Button label="Remove pin" variant="outline" onPress={() => onChange(null)} style={s.remove} />}
      </View>
      {!readOnly && <TextField label="District or collection area" placeholder="Enter an address if it is not filled automatically" value={value?.address ?? ''} onChangeText={updateAddress} />}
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
