import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { metadata } from './metadata';
import { resolveModel } from './model-assets';
import { rgbToTensor } from './preprocessing';
import type { DiagnosisResult } from './types';

const softmax = (data: Float32Array) => { const max = Math.max(...data); const values = Array.from(data, x => Math.exp(x - max)); const sum = values.reduce((a, b) => a + b, 0); return values.map(x => x / sum); };
const ranked = (labels: string[], scores: number[]) => labels.map((label, i) => ({ label, score: scores[i] })).sort((a, b) => b.score - a.score);
export class PlantInference {
  private backbone?: InferenceSession; private router?: InferenceSession; private head?: { crop: string; session: InferenceSession };
  private async session(name: string) { return InferenceSession.create(await resolveModel(name)); }
  async initialize() { this.backbone ??= await this.session('backbone.onnx'); this.router ??= await this.session('crop_classifier.onnx'); }
  private async run(session: InferenceSession, input: Tensor) { if (session.inputNames.length !== 1 || session.outputNames.length !== 1) throw new Error('Unexpected ONNX model signature'); const values = await session.run({ [session.inputNames[0]]: input }); const output = values[session.outputNames[0]]; if (!output || output.type !== 'float32') throw new Error('Unexpected ONNX output'); return output as Tensor; }
  async predict(rgb: Uint8Array): Promise<DiagnosisResult> {
    const meta = metadata(); await this.initialize();
    const features = await this.run(this.backbone!, rgbToTensor(rgb, meta));
    if (features.dims.join(',') !== meta.feature_shape.join(',')) throw new Error('Backbone feature shape mismatch');
    const cropScores = softmax((await this.run(this.router!, features)).data as Float32Array); const cropCandidates = ranked(meta.crop_names, cropScores); const selected = cropCandidates[0];
    if (selected.label === meta.non_plant_category) return { status: 'NON_PLANT', crop: null, disease: null, cropConfidence: selected.score, diseaseConfidence: null, jointConfidence: selected.score, cropCandidates, diseaseCandidates: [] };
    const labels = meta.disease_names[selected.label]; if (!labels?.length) throw new Error('No disease head exists for selected crop');
    if (this.head?.crop !== selected.label) { await this.head?.session.release(); this.head = { crop: selected.label, session: await this.session(selected.label.toLowerCase() + '_classifier.onnx') }; }
    const diseaseCandidates = ranked(labels, softmax((await this.run(this.head.session, features)).data as Float32Array)); const disease = diseaseCandidates[0];
    return { status: 'CLASSIFIED', crop: selected.label, disease: disease.label, cropConfidence: selected.score, diseaseConfidence: disease.score, jointConfidence: selected.score * disease.score, cropCandidates, diseaseCandidates };
  }
  async dispose() { await Promise.all([this.backbone?.release(), this.router?.release(), this.head?.session.release()]); this.backbone = undefined; this.router = undefined; this.head = undefined; }
}
export const plantInference = new PlantInference();
