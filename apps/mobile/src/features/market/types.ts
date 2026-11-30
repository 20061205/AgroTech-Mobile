import type { MapArea, MapPoint } from '@/components/map/types';

export type Listing = {
  id: string;
  farmerId?: string | null;
  title: string;
  cropType: string;
  description: string;
  pricePerKg: number;
  availableQuantityKg: number;
  totalQuantityKg: number;
  unit: string;
  images: string[];
  address?: string | null;
  createdAt?: string | null;
  /** Exact pin; the API only returns it to the listing owner. */
  location?: MapPoint | null;
  /** Privacy area containing the farm, shown to everyone. */
  approximateLocation?: MapArea | null;
};

export type MarketPrice = {
  id: string;
  marketId: string;
  grade?: string | null;
  unit: string;
  currency: string;
  average?: number | null;
  observationDate: string;
};

export type OrderStatus = 'PLACED' | 'ACCEPTED' | 'REJECTED' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';

export type Order = {
  id: string;
  quantityKg: number;
  unitPriceMinor: number;
  totalMinor: number;
  currency: string;
  status: OrderStatus;
  createdAt: string;
  listing: Pick<Listing, 'id' | 'title' | 'cropType' | 'unit' | 'address' | 'images'>;
  /** Exact pickup point; only set once the farmer has accepted the order. */
  pickupLocation?: MapPoint | null;
};
