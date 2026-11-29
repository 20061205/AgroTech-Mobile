// SHA-256 of the sorted "filename:file-sha256" manifest for metadata.json and all ONNX files.
export const modelBundleId = 'sha256:2706edbe2cf49f41ba2a95d7b367754bbcb6d5fd292992eee2d098b9c460f1c6';

export const diseaseLabels: Record<string, readonly string[]> = {
  Bean: ['Angular_Leaf_Spot', 'Bean_Rust', 'Healthy'],
  Brinjal: ['Bacterial_Blight', 'Bacterial_Leaf_Spot', 'Bacterial_Wilt', 'Cercospora_Leaf_Spot', 'Healthy', 'Little_Leaf', 'Mosaic_Virus', 'Powdery_Mildew'],
  Corn: ['Cercospora_leaf_spot', 'Common_rust', 'Healthy', 'Northern_Leaf_Blight'],
  Grape: ['Black_rot', 'Esca', 'Healthy', 'Leaf_blight'],
  Potato: ['Early_blight', 'Healthy', 'Late_blight'],
  Rice: ['Healthy', 'Insect', 'Leaf Scald', 'Rice Blast', 'Rice Leaffolder', 'Rice Stripes', 'Rice Tungro'],
  Tomato: ['Bacterial_spot', 'Early_blight', 'Healthy', 'Late_blight', 'Leaf_Mold', 'Mosaic_virus', 'Septoria_leaf_spot', 'Spider_mites', 'Target_Spot', 'Yellow_Leaf_Curl_Virus'],
};

export function validDiagnosis(crop: string, disease: string) {
  return Boolean(diseaseLabels[crop]?.includes(disease));
}

export const cropAliases: Record<string, readonly string[]> = {
  Bean: ['bean'],
  Brinjal: ['brinjal', 'eggplant'],
  Corn: ['corn', 'maize'],
  Grape: ['grape', 'grapes'],
  Potato: ['potato'],
  Rice: ['rice'],
  Tomato: ['tomato'],
};
