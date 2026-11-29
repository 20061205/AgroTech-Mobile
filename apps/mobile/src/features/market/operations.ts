import { gql, type TypedDocumentNode } from '@apollo/client';

import type { Listing, MarketPrice } from './types';

export const LISTINGS: TypedDocumentNode<{ listings: Listing[] }> = gql`
  query Listings {
    listings(limit: 20) {
      id
      title
      cropType
      description
      pricePerKg
      availableQuantityKg
      unit
      address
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

export type CreateListingInput = {
  title: string;
  cropType: string;
  description: string;
  pricePerKg: number;
  quantityKg: number;
  unit: string;
  address: string | null;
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
  { placeOrder: { id: string; totalMinor: number; status: string } },
  { input: PlaceOrderInput }
> = gql`
  mutation Order($input: PlaceOrderInput!) {
    placeOrder(input: $input) {
      id
      totalMinor
      status
    }
  }
`;
