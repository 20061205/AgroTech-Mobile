export type MapPoint = { lat: number; lng: number };

/** A privacy circle: the real location is somewhere inside it. */
export type MapArea = MapPoint & { radiusMeters: number };

/** Default view when nothing is pinned yet: Sri Lanka. */
export const DEFAULT_MAP_CENTER: MapPoint = { lat: 7.8731, lng: 80.7718 };
export const DEFAULT_MAP_ZOOM = 7;
