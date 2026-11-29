import raw from '../../../assets/models/metadata.json';
import type { ModelMetadata } from './types';

/** Crops the bundled scan models can classify (excludes the non-plant routing category). */
export function supportedScanCrops(): string[] {
  const value = raw as ModelMetadata;
  return value.crop_names.filter(crop => crop !== value.non_plant_category);
}

export function metadata(): ModelMetadata {
  const value = raw as ModelMetadata;
  if (value.crop_names.length !== 8 || !value.crop_names.includes(value.non_plant_category) || value.image_size !== 224 || value.layout !== 'NCHW' || value.outputs !== 'logits' || value.feature_shape.join(',') !== '1,960,7,7' || value.mean.length !== 3 || value.std.length !== 3 || value.std.some(x => !Number.isFinite(x) || x <= 0)) throw new Error('Invalid model metadata');
  for (const crop of value.crop_names) if (crop !== value.non_plant_category && !value.disease_names[crop]?.length) throw new Error('Missing disease labels for ' + crop);
  return value;
}
