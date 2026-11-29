import { Asset } from 'expo-asset';

/* eslint-disable @typescript-eslint/no-require-imports -- Metro requires static model asset requires. */
const assets: Record<string, number> = {
  'backbone.onnx': require('../../../assets/models/backbone.onnx'),
  'crop_classifier.onnx': require('../../../assets/models/crop_classifier.onnx'),
  'bean_classifier.onnx': require('../../../assets/models/bean_classifier.onnx'),
  'brinjal_classifier.onnx': require('../../../assets/models/brinjal_classifier.onnx'),
  'corn_classifier.onnx': require('../../../assets/models/corn_classifier.onnx'),
  'grape_classifier.onnx': require('../../../assets/models/grape_classifier.onnx'),
  'potato_classifier.onnx': require('../../../assets/models/potato_classifier.onnx'),
  'rice_classifier.onnx': require('../../../assets/models/rice_classifier.onnx'),
  'tomato_classifier.onnx': require('../../../assets/models/tomato_classifier.onnx'),
};
export async function resolveModel(filename: string) {
  const assetId = assets[filename]; if (assetId === undefined) throw new Error('Unknown model asset: ' + filename);
  const [asset] = await Asset.loadAsync(assetId);
  if (!asset.localUri) throw new Error('Model asset is unavailable: ' + filename);
  return asset.localUri;
}
