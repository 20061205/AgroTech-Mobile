import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform } from 'react-native';

import type { DiagnosisResult } from './types';

const DEV_BUILD_REQUIRED =
  'Disease scanning needs the AgroTech development build. Expo Go does not include the ONNX Runtime native module. Run npx expo run:android and open the newly installed AgroTech app.';
const WEB_UNSUPPORTED =
  'On-device leaf scanning is available in the Android and iOS apps.';
const REBUILD_REQUIRED =
  'The scanner needs a new Android development build. Stop Expo, run npx expo run:android, then open the newly installed app.';

/** Image selection and on-device classification state for the scan screen. */
export function useDiagnosis() {
  const [uri, setUri] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosisResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function select(camera: boolean) {
    setError('');
    setResult(null);
    const permission = camera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(camera ? 'Camera permission was not granted.' : 'Photo-library permission was not granted.');
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const pick = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!pick.canceled) setUri(pick.assets[0].uri);
  }

  async function analyze() {
    if (!uri) return;
    if (Platform.OS === 'web') {
      setError(WEB_UNSUPPORTED);
      return;
    }
    if (Constants.appOwnership === 'expo') {
      setError(DEV_BUILD_REQUIRED);
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    try {
      // Loaded lazily so the native ONNX module is only touched when scanning.
      const [{ metadata }, { decodeRgb }, { plantInference }] = await Promise.all([
        import('./metadata'),
        import('./preprocessing'),
        import('./inference'),
      ]);
      const meta = metadata();
      const rgb = await decodeRgb(uri, meta.image_size);
      setResult(await plantInference.predict(rgb));
    } catch (e) {
      const message = e instanceof Error ? e.message : 'The image could not be classified.';
      setError(message.includes('install') || message.includes('null') ? REBUILD_REQUIRED : message);
    } finally {
      setBusy(false);
    }
  }

  return { uri, result, busy, error, select, analyze };
}
