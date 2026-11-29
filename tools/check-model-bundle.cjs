const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const path = require('node:path');

const archive = path.resolve(process.argv[2] || path.join(__dirname, '../onnx_models.zip'));

function tar(args) {
  const result = spawnSync('tar', args, { maxBuffer: 64 * 1024 * 1024 });
  if (result.error || result.status !== 0) {
    throw new Error(`Cannot read model archive: ${result.error?.message || result.stderr.toString().trim()}`);
  }
  return result.stdout;
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

try {
  const entries = tar(['-tf', archive]).toString().trim().split(/\r?\n/);
  check(new Set(entries).size === entries.length, 'Archive contains duplicate filenames');
  check(entries.includes('metadata.json'), 'Missing metadata.json');
  const metadata = JSON.parse(tar(['-xOf', archive, 'metadata.json']).toString());
  const crops = metadata.crop_names;
  check(Array.isArray(crops) && crops.length === 8 && crops.every(name => typeof name === 'string' && /^[A-Za-z_]+$/.test(name)) && new Set(crops).size === 8, 'Invalid crop labels');
  check(crops.includes(metadata.non_plant_category), 'Missing non-plant category');
  check(metadata.image_size === 224 && metadata.layout === 'NCHW' && metadata.outputs === 'logits', 'Unsupported preprocessing or output contract');
  check(JSON.stringify(metadata.feature_shape) === JSON.stringify([1, 960, 7, 7]), 'Unexpected feature shape');
  check(Array.isArray(metadata.mean) && metadata.mean.length === 3 && metadata.mean.every(Number.isFinite), 'Invalid normalization mean');
  check(Array.isArray(metadata.std) && metadata.std.length === 3 && metadata.std.every(value => Number.isFinite(value) && value > 0), 'Invalid normalization standard deviation');
  for (const crop of crops) {
    const labels = metadata.disease_names?.[crop];
    check(Array.isArray(labels) && labels.length > 0 && labels.every(label => typeof label === 'string' && label.length > 0) && new Set(labels).size === labels.length, `Invalid labels for ${crop}`);
  }
  const files = ['backbone.onnx', 'crop_classifier.onnx', ...crops.filter(crop => crop !== metadata.non_plant_category).map(crop => `${crop.toLowerCase()}_classifier.onnx`)];
  for (const file of files) {
    check(entries.includes(file), `Missing model: ${file}`);
    const bytes = tar(['-xOf', archive, file]);
    check(bytes.length > 0, `Empty model: ${file}`);
    console.log(`${file}  ${bytes.length} bytes  sha256:${createHash('sha256').update(bytes).digest('hex')}`);
  }
  console.log(`Bundle structure validated: ${crops.length - 1} crops, ${files.length} models. ONNX signatures and accuracy require separate verification.`);
} catch (error) {
  console.error(`Model bundle validation failed: ${error.message}`);
  process.exitCode = 1;
}
