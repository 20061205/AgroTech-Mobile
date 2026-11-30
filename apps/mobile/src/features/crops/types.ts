export type Range = { min?: number | null; max?: number | null };

export type LegacyCropInstructions = {
  soilPreparation?: string | null;
  nurseryManagement?: string | null;
  planting?: string | null;
  seedRequirement?: string | null;
  care?: string | null;
  harvest?: string | null;
  yield?: string | null;
  pests: string[];
  diseases: string[];
  releasedVarieties: string[];
  specialNotes: string[];
  fertilizerApplications: { stage: string; entries: { name: string; value: string }[] }[];
};

export type Crop = {
  id: string;
  name: string;
  cropKey: string;
  type?: string | null;
  description?: string | null;
  scientificName?: string | null;
  suitability?: number | null;
  plantingTime?: string | null;
  harvestTime?: string | null;
  waterRequirement?: string | null;
  temperatureRange?: Range | null;
  phRange?: Range | null;
  image?: string | null;
  legacyInstructions: LegacyCropInstructions;
};

export type Source = { title: string; url?: string | null; reviewedAt?: string | null };

export type CropGuide = {
  stage?: string | null;
  region?: string | null;
  watering?: string | null;
  guidance?: string | null;
  reviewedAt?: string | null;
  source?: Source | null;
};

export type FertilizerGuide = {
  stage?: string | null;
  region?: string | null;
  guidance?: string | null;
  restrictions?: string | null;
  reviewedAt?: string | null;
  source?: Source | null;
};

export type DiseaseGuide = {
  id: string;
  cropId: string;
  diseaseKey: string;
  title?: string | null;
  summary?: string | null;
  symptoms?: string | null;
  management?: string | null;
  imageUrl?: string | null;
  contentStatus?: string | null;
  reviewedAt?: string | null;
  source?: Source | null;
};
