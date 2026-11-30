import { useCallback, useEffect, useRef, useState } from 'react';

import { CurrentLocationError, getCurrentLocation, reverseGeocode } from './location-service';
import type { SelectedLocation } from './types';

/** Coordinates and their address share one state value. A request version drops stale geocoding responses. */
export function useLocationSelection(value: SelectedLocation | null, onChange: (location: SelectedLocation | null) => void) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestVersion = useRef(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const select = useCallback(async (location: SelectedLocation) => {
    const version = ++requestVersion.current;
    onChangeRef.current(location);
    const enriched = await reverseGeocode(location);
    if (version === requestVersion.current) onChangeRef.current(enriched);
  }, []);

  const useCurrentLocation = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await select(await getCurrentLocation());
    } catch (cause) {
      setError(cause instanceof CurrentLocationError ? cause.message : 'Your current location is unavailable. Choose it on the map instead.');
    } finally {
      setLoading(false);
    }
  }, [select]);

  const selectManual = useCallback((lat: number, lng: number) => void select({ lat, lng, source: 'manual' }), [select]);
  const updateAddress = useCallback((address: string) => {
    if (value) onChangeRef.current({ ...value, address });
  }, [value]);

  return { loading, error, clearError: () => setError(''), useCurrentLocation, selectManual, updateAddress };
}
