import { Tensor } from 'onnxruntime-react-native';
import { Skia } from '@shopify/react-native-skia';
import type { ModelMetadata } from './types';

export async function decodeRgb(uri: string, size: number): Promise<Uint8Array> {
  const response = await fetch(uri); if (!response.ok) throw new Error('Unable to read selected image');
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(await response.arrayBuffer())));
  if (!image) throw new Error('Unsupported or corrupt image');
  const surface = Skia.Surface.Make(size, size); if (!surface) throw new Error('Image decoder could not allocate a surface');
  const canvas = surface.getCanvas(); canvas.drawImageRect(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(0, 0, size, size), Skia.Paint());
  const pixels = surface.makeImageSnapshot().readPixels();
  if (!pixels || pixels.length !== size * size * 4) throw new Error('Image decoder returned invalid pixels');
  const rgb = new Uint8Array(size * size * 3);
  for (let i = 0; i < size * size; i++) { rgb[i * 3] = pixels[i * 4]; rgb[i * 3 + 1] = pixels[i * 4 + 1]; rgb[i * 3 + 2] = pixels[i * 4 + 2]; }
  return rgb;
}
export function rgbToTensor(rgb: Uint8Array, meta: ModelMetadata) {
  const plane = meta.image_size * meta.image_size; if (rgb.length !== plane * 3) throw new Error('Invalid RGB image length');
  const data = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i++) for (let c = 0; c < 3; c++) data[c * plane + i] = (rgb[i * 3 + c] / 255 - meta.mean[c]) / meta.std[c];
  return new Tensor('float32', data, [1, 3, meta.image_size, meta.image_size]);
}
