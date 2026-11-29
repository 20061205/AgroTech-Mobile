/**
 * Temporary compatibility fixes for native dependencies.
 *
 * Remove these once released package versions include the corresponding fixes.
 */
const fs = require('fs');
const path = require('path');

function patchFile(filePath, marker, expected, replacement, label) {
  if (!fs.existsSync(filePath)) {
    console.warn(`[${label}] Package is not installed; skipping.`);
    return;
  }

  const contents = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
  const alreadyPatched = Array.isArray(marker)
    ? marker.some((candidate) => contents.includes(candidate))
    : contents.includes(marker);
  if (alreadyPatched) {
    console.log(`[${label}] Patch is already applied.`);
    return;
  }
  if (!contents.includes(expected)) {
    throw new Error(`[${label}] Expected package source was not found; review this patch before continuing.`);
  }

  fs.writeFileSync(filePath, contents.replace(expected, replacement));
  console.log(`[${label}] Patch applied.`);
}

const nodeModules = path.join(__dirname, '..', 'node_modules');

patchFile(
  path.join(nodeModules, 'onnxruntime-react-native', 'android', 'build.gradle'),
  [
    'def rnVersionParts = REACT_NATIVE_VERSION.split(',
    '// React Native 0.88 is newer than the legacy 0.71 compatibility branch.',
  ],
  'if (VersionNumber.parse(REACT_NATIVE_VERSION) < VersionNumber.parse("0.71")) {',
  [
    'def rnVersionParts = REACT_NATIVE_VERSION.split("\\\\.")',
    'if (rnVersionParts[0].toInteger() == 0 && rnVersionParts[1].toInteger() < 71) {',
  ].join('\n'),
  'onnxruntime Gradle 9',
);
