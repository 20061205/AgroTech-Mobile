import { gql, type TypedDocumentNode } from '@apollo/client';

import type { Listing, MarketPrice, Order } from './types';

export const LISTINGS: TypedDocumentNode<{ listings: Listing[] }> = gql`
  query Listings {
    listings(limit: 20) {
      id
      farmerId
      title
      cropType
      description
      pricePerKg
      availableQuantityKg
      totalQuantityKg
      unit
      images
      address
      createdAt
      location { lat lng }
      approximateLocation { lat lng radiusMeters }
    }
  }
`;

export const MARKET: TypedDocumentNode<{ marketPrices: MarketPrice[] }> = gql`
  query Market {
    marketPrices(limit: 20) {
      id
      marketId
      grade
      unit
      currency
      average
      observationDate
    }
  }
`;

export const MY_ORDERS: TypedDocumentNode<{ myOrders: Order[] }> = gql`
  query MyOrders {
    myOrders(limit: 50) {
      id
      quantityKg
      unitPriceMinor
      totalMinor
      currency
      status
      createdAt
      pickupLocation { lat lng }
      listing {
        id
        title
        cropType
        unit
        address
        images
      }
    }
  }
`;

export type CreateListingInput = {
  title: string;
  cropType: string;
  description: string;
  pricePerKg: number;
  quantityKg: number;
  unit: string;
  address: string | null;
  location: { lat: number; lng: number } | null;
  clientMutationId: string;
};
export const CREATE_LISTING: TypedDocumentNode<{ createListing: { id: string; title: string } }, { input: CreateListingInput }> = gql`
  mutation Listing($input: CreateListingInput!) {
    createListing(input: $input) {
      id
      title
    }
  }
`;

export type PlaceOrderInput = { listingId: string; quantityKg: number; clientMutationId: string };
export const PLACE_ORDER: TypedDocumentNode<
  { placeOrder: { id: string; quantityKg: number; totalMinor: number; currency: string; status: string } },
  { input: PlaceOrderInput }
> = gql`
  mutation Order($input: PlaceOrderInput!) {
    placeOrder(input: $input) {
      id
      quantityKg
      totalMinor
      currency
      status
    }
  }
`;
