import { metadata } from './metadata';

const words = (value: string) => value.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

/** Converts exported model labels into language a farmer can read. */
export function friendlyModelLabel(value: string | null) {
  if (!value) return 'Unknown';
  const text = words(value);
  return text.replace(/\b\w/g, char => char.toUpperCase());
}

export function modelDiseasesForCrop(crop: string) {
  return metadata().disease_names[crop] ?? [];
}

export function modelSupportedCropNames() {
  return metadata().crop_names.filter(crop => crop !== metadata().non_plant_category).map(friendlyModelLabel);
}
