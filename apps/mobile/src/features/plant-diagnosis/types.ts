export type DiagnosisStatus = 'CLASSIFIED' | 'NON_PLANT' | 'ERROR';
export type DiagnosisResult = {
  status: DiagnosisStatus; crop: string | null; disease: string | null;
  cropConfidence: number; diseaseConfidence: number | null; jointConfidence: number;
  cropCandidates: { label: string; score: number }[]; diseaseCandidates: { label: string; score: number }[];
};
export type ModelMetadata = { crop_names: string[]; disease_names: Record<string, string[]>; non_plant_category: string; image_size: number; mean: number[]; std: number[]; layout: string; feature_shape: number[]; parameters: number; outputs: string };
