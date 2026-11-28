# MODEL_USE.md — On-device crop and disease classification

## 1. Purpose and implementation requirements

Implement offline plant disease identification in the agricultural React Native application using TypeScript and `onnxruntime-react-native`. The user captures or selects an image; the app identifies the crop, rejects non-plant images, and runs the relevant disease classifier. No GraphQL backend, MongoDB, cloud model, internet connection or Python runtime is required for prediction. Any optional synchronization of diagnosis history must be separate from inference and opt-in.

This specification is based on the training and export code in `hierarchical_plant_disease_kaggle_cached.ipynb` and the subsequent ONNX export convention. The actual trained ONNX files and metadata must be checked before release; they were not available for execution while writing this specification.

## 2. Model architecture and assets

One shared MobileNetV3-Large feature extractor, one crop routing head and seven independent disease heads. Total trained parameter budget is 5 million, with roughly 4.3 million expected. Use the actual `parameters` value in metadata. All nine ONNX files and their matching metadata must come from the same trained checkpoint/export.

```text
assets/models/
  backbone.onnx
  crop_classifier.onnx
  bean_classifier.onnx
  brinjal_classifier.onnx
  corn_classifier.onnx
  grape_classifier.onnx
  potato_classifier.onnx
  rice_classifier.onnx
  tomato_classifier.onnx
  metadata.json
```

If ONNX export creates external weight files, package them alongside the corresponding model or re-export as self-contained ONNX files. Do not include training checkpoints or TorchScript files in the mobile bundle.

| Model | Input name and shape | Output name and shape |
|---|---|---|
| Backbone | `image`: `[1,3,224,224]` | `features`: `[1,960,7,7]` |
| Crop classifier | `features`: `[1,960,7,7]` | `logits`: `[1,8]` |
| Disease classifier | `features`: `[1,960,7,7]` | `logits`: `[1,K]` |

All tensors are float32 (FP32), NCHW layout, batch size 1. K is the number of classes for that crop in metadata, not a hardcoded value. Names are the expected names from the ONNX export script; verify with actual runtime input/output names. Outputs of classifiers are raw logits, not probabilities.

```mermaid
flowchart TD
 A[Camera or gallery image] --> B[EXIF orientation, RGB, resize, normalize]
 B --> C[Shared backbone]
 C --> D[Crop classifier]
 D --> E{Predicted category}
 E -->|Image_Suitability| F[Reject as Non_Plant]
 E -->|Supported crop| G[Selected disease head]
 C -->|Reuse same feature tensor| G
 G --> H[Decode disease label and confidence]
```

Supported crop categories: Bean, Brinjal, Corn, Grape, Potato, Rice, Tomato. The eighth category is the non-plant routing category (`Image_Suitability` in the training dataset). No disease head exists for that category.

## 3. Runtime installation and local assets

```sh
npm install onnxruntime-react-native
```

For bare React Native, use native autolinking and install iOS pods when applicable (`npx pod-install`); rebuild the native app. For Expo, add `onnxruntime-react-native` to the existing `plugins` array in app configuration, run `npx expo prebuild` as appropriate for the project, and build a custom development or release client. Do not use standard Expo Go for this native dependency. Do not overwrite existing configuration or native customizations.

If using Expo asset handling, install `expo-asset` with `npx expo install expo-asset`; add `onnx` to the existing Metro resolver `assetExts`, preserving defaults. Use static `require` calls for each model so Metro can bundle them. A bare app can alternatively package models in Android assets and the iOS bundle, using a native local-file resolver.

Example Metro configuration for Expo (merge with existing configuration):

```js
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.assetExts = [...new Set([...config.resolver.assetExts, 'onnx'])];
module.exports = config;
```

Bundle all models in the release build, including rarely used crop heads. Resolve each bundled asset to an actual local readable file path/URI. Do not pass a Metro numeric asset ID or HTTP URL to the inference runtime. The official React Native example uses `Asset.loadAsync(require(...))` and `localUri`; some standalone iOS builds have reported bundle-loading issues, so support copying the bundled file into app-private storage before loading if needed. Verify on physical Android/iOS release builds in airplane mode, not merely with Metro running. Use a version-specific asset resolver compatible with the project's chosen Expo/native filesystem APIs.

## 4. Suggested code organization

```text
src/features/plant-diagnosis/
  modelAssets.ts       # static asset mapping and local file resolver
  metadata.ts          # metadata types and validation
  preprocessing.ts     # native decoder adapter and RGB-to-tensor conversion
  inference.ts         # runtime sessions, routing, confidence, lifecycle
  types.ts             # result types
  PlantDiagnosisScreen.tsx
  __tests__/           # preprocessing, routing and numerical parity tests
```

Keep model logic independent of React components. Screens should call a service, not construct inference sessions on every render. Preserve the existing app architecture and UI design system.

## 5. Metadata contract

Read the exported `metadata.json` directly; never reconstruct class lists from the earlier proposed dataset or sort class names in the app. Some disease classes may be absent in the actual trained dataset. The order in the exported lists is the exact output index mapping.

```ts
export interface ModelMetadata {
  crop_names: string[];
  disease_names: Record<string, string[]>;
  non_plant_category: string;
  image_size: number;
  mean: number[];
  std: number[];
  layout: string;
  feature_shape: number[];
  parameters: number;
  outputs: string;
  final_names?: string[];
  offsets?: Record<string, number>;
}
```

Validate that crop names are unique, eight in number, include the non-plant category, and each supported crop has a nonempty disease list and matching asset. Validate `image_size === 224`, `layout === 'NCHW'`, `outputs === 'logits'`, feature shape, positive standard deviations and finite normalization constants. Metadata values must match model output lengths at runtime. Do not assume disease label IDs are global across heads. Treat missing or incompatible metadata as a deployment error.

## 6. Exact image preprocessing

Training notebook's deterministic evaluation preprocessing: decode image, apply EXIF orientation, convert to RGB, directly resize to 224 × 224 using bilinear interpolation, convert UINT8 pixels to FP32 in [0,1], normalize by ImageNet channel statistics and convert HWC to NCHW. No center crop, aspect-preserving letterbox, BGR, random augmentation or extra normalization. The direct resize intentionally matches training even for nonsquare images. Native resize implementations can differ slightly from PIL bilinear downsampling; test numerical parity and prediction agreement.

| Channel | Mean | Standard deviation |
|---|---:|---:|
| R | 0.485 | 0.229 |
| G | 0.456 | 0.224 |
| B | 0.406 | 0.225 |

For each channel c, `normalized = (pixel / 255 - mean[c]) / std[c]`.

Use a native image decoder/resizer (e.g., a project-compatible native image module or custom native bridge). Its adapter must return exactly 224 × 224 interleaved RGB bytes, with EXIF orientation applied once. A JPEG/PNG file's compressed bytes or Base64 string are not RGB pixel bytes. If a decoder provides RGBA/BGRA, explicitly convert to RGB; verify transparent images against reference behavior. Avoid full-resolution JS pixel buffers; decode/resize natively. Reject unsupported or unreadable images with a clear UI error.

```ts
import * as ort from 'onnxruntime-react-native';

// rgb: decoded, orientation-corrected, resized interleaved RGB bytes.
export function rgbToTensor(rgb: Uint8Array, meta: ModelMetadata): ort.Tensor {
  const s = meta.image_size;
  const plane = s * s;
  if (rgb.length !== plane * 3) throw new Error('Invalid RGB image length');
  const data = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      data[c * plane + i] = (rgb[i * 3 + c] / 255 - meta.mean[c]) / meta.std[c];
    }
  }
  return new ort.Tensor('float32', data, [1, 3, s, s]);
}
```

`ModelMetadata` is imported from the metadata module when placed in its own file. Example code assumes the validation above has run.

## 7. Inference service and session lifecycle

Initialize backbone and crop sessions once, optionally at first opening of the diagnosis screen. Load only the routed disease head; retain at most one disease session by default on 4 GB devices. Release the prior head before switching crop. Reuse the exact feature tensor without running the backbone a second time. Serialize inference calls and lifecycle operations (disable repeated predict taps or use a queue); the example below assumes serialized calls. Use CPU execution as the baseline. Evaluate hardware acceleration only after device-specific compatibility and accuracy checks.

```ts
import * as ort from 'onnxruntime-react-native';

type ResolveModel = (filename: string) => Promise<string>;

function softmax(data: Float32Array): number[] {
  const values = Array.from(data);
  if (!values.length || values.some(v => !Number.isFinite(v))) {
    throw new Error('Invalid model logits');
  }
  const max = Math.max(...values);
  const exps = values.map(v => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map(v => v / sum);
}
function argmax(p: number[]): number {
  return p.reduce((best, v, i) => v > p[best] ? i : best, 0);
}
async function run(session: ort.InferenceSession, input: ort.Tensor): Promise<ort.Tensor> {
  if (session.inputNames.length !== 1 || session.outputNames.length !== 1) {
    throw new Error('Unexpected model signature');
  }
  const outputs = await session.run({ [session.inputNames[0]]: input });
  const output = outputs[session.outputNames[0]];
  if (!output || output.type !== 'float32') throw new Error('Unexpected model output');
  return output as ort.Tensor;
}
function probabilities(logits: ort.Tensor, count: number): number[] {
  if (logits.dims.length !== 2 || logits.dims[0] !== 1 || logits.dims[1] !== count) {
    throw new Error('Model and metadata class counts differ');
  }
  return softmax(logits.data as Float32Array);
}

export class PlantInference {
  private backbone?: ort.InferenceSession;
  private router?: ort.InferenceSession;
  private head?: { crop: string; session: ort.InferenceSession };
  constructor(private meta: ModelMetadata, private resolve: ResolveModel) {}

  private async load(name: string) {
    return ort.InferenceSession.create(await this.resolve(name));
  }
  async initialize() {
    try {
      this.backbone ??= await this.load('backbone.onnx');
      this.router ??= await this.load('crop_classifier.onnx');
    } catch (e) {
      await this.dispose();
      throw e;
    }
  }
  async predict(rgb: Uint8Array) {
    await this.initialize();
    const x = rgbToTensor(rgb, this.meta);
    const features = await run(this.backbone!, x);
    if (features.dims.join(',') !== this.meta.feature_shape.join(',')) {
      throw new Error('Backbone feature shape mismatch');
    }
    const cp = probabilities(await run(this.router!, features), this.meta.crop_names.length);
    const ci = argmax(cp);
    const crop = this.meta.crop_names[ci];
    const cropConfidence = cp[ci];
    if (crop === this.meta.non_plant_category) {
      return { status: 'non_plant' as const, crop: null, disease: null,
        cropConfidence, diseaseConfidence: null, jointConfidence: cropConfidence,
        cropProbabilities: cp };
    }
    const names = this.meta.disease_names[crop];
    if (!names?.length) throw new Error('Unsupported crop metadata');
    if (this.head?.crop !== crop) {
      const old = this.head;
      this.head = undefined;
      if (old) await old.session.release();
      this.head = { crop, session: await this.load(`${crop.toLowerCase()}_classifier.onnx`) };
    }
    const dp = probabilities(await run(this.head.session, features), names.length);
    const di = argmax(dp);
    return { status: 'classified' as const, crop, disease: names[di],
      cropConfidence, diseaseConfidence: dp[di], jointConfidence: cropConfidence * dp[di],
      cropProbabilities: cp, diseaseProbabilities: dp };
  }
  async dispose() {
    const sessions = [this.head?.session, this.router, this.backbone];
    this.head = undefined;
    this.router = undefined;
    this.backbone = undefined;
    await Promise.all(sessions.map(s => s?.release()));
  }
}
```

The service uses the existing exported logits and greedy crop routing. It does not choose the ground-truth crop, execute all disease heads or apply softmax to backbone features. The joint score is `P(crop) × P(disease | crop)` for the selected path, not a calibrated correctness guarantee and not necessarily the globally highest joint class across all heads.

Implement the `ResolveModel` adapter using a static asset map. For example, in an Expo project (adjust relative paths):

```ts
import { Asset } from 'expo-asset';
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
export async function resolveModel(filename: string): Promise<string> {
  const id = assets[filename];
  if (id === undefined) throw new Error(`Unknown model: ${filename}`);
  const [asset] = await Asset.loadAsync(id);
  if (!asset.localUri) throw new Error(`Local model unavailable: ${filename}`);
  return asset.localUri; // If required, copy to app-private storage via native filesystem adapter.
}
```

This is an integration reference, not a complete runnable screen: the selected native decoder, filesystem fallback, imports and relative asset paths must be integrated and tested in the actual project.

## 8. User interface and error handling

- Camera/gallery selection, preview, Analyze button, loading state, crop/disease result and retake action.
- Non-plant result: ask the user to capture a clear supported crop leaf. Do not show a disease result.
- Low-confidence result: show uncertainty and suggest another photo or expert review. Add configurable crop and disease rejection thresholds only after validation; no threshold has been established by training. Non-plant classification alone does not reliably reject unseen crops, poor lighting or blurry images.
- Display scores as model confidence, not guaranteed diagnosis accuracy. Do not automatically prescribe pesticide or fertilizer treatment based solely on the model.
- Handle camera permission denial, corrupt files, missing assets, incompatible model versions, runtime failure and memory pressure separately. Never silently fall back to sending the image to a server.
- Keep original images local unless the user explicitly chooses sharing. Avoid storing images or sensitive paths in analytics logs.
- Dispose sessions when the service is no longer needed or memory pressure warrants it, but not during an active inference.

## 9. Performance and model updates

Target Android devices with 4 GB RAM; actual peak memory and latency must be measured. The existing FP32 checkpoints imply approximately 17 MB total weight storage, but ONNX file sizes, runtime buffers, app memory and native library size differ. Start with FP32 CPU inference; evaluate INT8 only after validating each module and its feature interface. Keep quantized inter-module tensor types/scales compatible, or retain FP32 boundaries. Do not assume FP16 or INT8 will always improve mobile latency.

Record cold session initialization, image preprocessing, backbone latency, router latency, disease-head loading, disease inference and end-to-end warm latency (median and P95), plus peak process memory. Test repeated inference, switching heads, app background/foreground and airplane mode. Avoid logging per-pixel data or repeatedly allocating large buffers. Pin tested runtime versions and version/hash the model bundle; replace all heads, backbone and metadata atomically. Never mix exports from different checkpoints.

## 10. Verification and acceptance criteria

1. In Kaggle, run ONNX checker on all nine models and compare each exported module against its TorchScript counterpart using identical FP32 tensors. Start with `rtol=1e-4, atol=1e-5` as a diagnostic tolerance; investigate mismatches rather than silently relaxing it.
2. Save golden fixtures from the actual validation dataset: original image, preprocessed tensor (or selected values and reference file), backbone features, crop logits, routed disease logits and expected labels. Cover each crop and non-plant cases.
3. In mobile tests, compare preprocessing against the Python reference (allow measured decoder/resize rounding differences), then run identical preprocessed tensors through ONNX on both platforms to isolate runtime differences.
4. Validate top-1 crop, conditional disease and end-to-end predictions across the held-out data; measure macro F1 and routing errors. Include real-world field images, unsupported crops and unsuitable images for rejection testing.
5. Verify every head can load and its output count matches metadata. Non-plant must not invoke any disease classifier. Backbone must execute exactly once per prediction.
6. Verify a fresh installed release works without internet, backend, Metro or a prior model download. Test corrupt images and failed assets without crashes.
7. Measure latency and peak memory on a physical 4 GB RAM device and document results; no measured device performance target has yet been established.

## References

- ONNX Runtime React Native installation: https://onnxruntime.ai/docs/get-started/with-javascript/react-native.html
- Native integration and Expo configuration: https://github.com/microsoft/onnxruntime/tree/main/js/react_native
- Official React Native local asset example: https://github.com/microsoft/onnxruntime-inference-examples/tree/main/mobile/examples/React_Native/ort-rn-basic-usage
- Reported iOS standalone bundle loading issue (verify on chosen runtime version): https://github.com/microsoft/onnxruntime/issues/26738

