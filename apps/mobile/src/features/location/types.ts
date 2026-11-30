import type { MapPoint } from '@/components/map/types';

/** One confirmed-or-in-progress location selection. Coordinates are never persisted until its parent submits. */
export interface SelectedLocation extends MapPoint {
  accuracy?: number;
  address?: string;
  city?: string;
  district?: string;
  province?: string;
  country?: string;
  postalCode?: string;
  source: 'gps' | 'manual';
}
