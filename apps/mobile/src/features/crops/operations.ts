import { gql, type TypedDocumentNode } from '@apollo/client';

import type { Crop, CropGuide, FertilizerGuide } from './types';

export const CROPS: TypedDocumentNode<{ crops: Crop[] }> = gql`
  query Crops {
    crops(limit: 30) {
      id
      name
      cropKey
      type
      description
      scientificName
      suitability
      plantingTime
      harvestTime
      waterRequirement
      temperatureRange { min max }
      phRange { min max }
      image
      legacyInstructions {
        soilPreparation
        nurseryManagement
        planting
        seedRequirement
        care
        harvest
        yield
        pests
        diseases
        releasedVarieties
        specialNotes
        fertilizerApplications { stage entries { name value } }
      }
    }
  }
`;

export const CROP_DETAILS: TypedDocumentNode<
  { cropGuide: CropGuide | null; fertilizerGuide: FertilizerGuide | null },
  { cropId: string }
> = gql`
  query CropDetails($cropId: ID!) {
    cropGuide(cropId: $cropId) {
      stage
      region
      watering
      guidance
      reviewedAt
      source { title url reviewedAt }
    }
    fertilizerGuide(cropId: $cropId) {
      stage
      region
      guidance
      restrictions
      reviewedAt
      source { title url reviewedAt }
    }
  }
`;
