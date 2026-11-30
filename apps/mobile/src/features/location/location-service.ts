import * as Location from 'expo-location';

import type { SelectedLocation } from './types';

const LOCATION_TIMEOUT_MS = 15_000;

export class CurrentLocationError extends Error {}

/** Requests foreground-only access and reads one position; it never starts location tracking. */
export async function getCurrentLocation(): Promise<SelectedLocation> {
  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!servicesEnabled) throw new CurrentLocationError('Location services are turned off. Turn them on or choose the location on the map.');

  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new CurrentLocationError('Location permission was not granted. You can choose the location on the map instead.');

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new CurrentLocationError('Finding your location took too long. Choose it on the map instead.')), LOCATION_TIMEOUT_MS); }),
    ]);
    return {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      ...(position.coords.accuracy == null ? {} : { accuracy: position.coords.accuracy }),
      source: 'gps',
    };
  } catch (error) {
    if (error instanceof CurrentLocationError) throw error;
    throw new CurrentLocationError('Your current location is unavailable. Choose it on the map instead.');
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Native reverse geocoding keeps provider credentials out of the app. Coordinates remain usable on failure. */
export async function reverseGeocode(location: SelectedLocation): Promise<SelectedLocation> {
  try {
    const [result] = await Location.reverseGeocodeAsync({ latitude: location.lat, longitude: location.lng });
    if (!result) return location;
    const address = [result.name, result.street, result.city ?? result.subregion, result.region, result.postalCode, result.country]
      .filter((value, index, all): value is string => typeof value === 'string' && value.trim().length > 0 && all.indexOf(value) === index)
      .join(', ');
    return {
      ...location,
      ...(address ? { address } : {}),
      ...(result.city ? { city: result.city } : {}),
      ...(result.subregion ? { district: result.subregion } : {}),
      ...(result.region ? { province: result.region } : {}),
      ...(result.country ? { country: result.country } : {}),
      ...(result.postalCode ? { postalCode: result.postalCode } : {}),
    };
  } catch {
    return location;
  }
}
