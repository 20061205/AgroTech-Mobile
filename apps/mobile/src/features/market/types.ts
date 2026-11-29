export type Listing = {
  id: string;
  title: string;
  cropType: string;
  description: string;
  pricePerKg: number;
  availableQuantityKg: number;
  unit: string;
  address?: string | null;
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
