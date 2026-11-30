import { gql, type TypedDocumentNode } from '@apollo/client';

import type { Crop, CropGuide, DiseaseGuide, FertilizerGuide } from './types';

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

export const DISEASE_GUIDES: TypedDocumentNode<{ diseaseGuides: DiseaseGuide[] }, { cropId: string }> = gql`
  query DiseaseGuides($cropId: ID!) {
    diseaseGuides(cropId: $cropId) {
      id cropId diseaseKey title summary symptoms management imageUrl contentStatus reviewedAt
      source { title url reviewedAt }
    }
  }
`;

export const ALL_DISEASE_GUIDES: TypedDocumentNode<{ diseaseGuides: DiseaseGuide[] }> = gql`
  query AllDiseaseGuides {
    diseaseGuides {
      id cropId diseaseKey title summary symptoms management imageUrl contentStatus reviewedAt
      source { title url reviewedAt }
    }
  }
`;

export const DISEASE_GUIDE: TypedDocumentNode<{ diseaseGuide: DiseaseGuide | null }, { cropId: string; diseaseKey: string }> = gql`
  query DiseaseGuide($cropId: ID!, $diseaseKey: String!) {
    diseaseGuide(cropId: $cropId, diseaseKey: $diseaseKey) {
      id cropId diseaseKey title summary symptoms management imageUrl contentStatus reviewedAt
      source { title url reviewedAt }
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
