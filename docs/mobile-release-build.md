# Mobile & Web Release Build Guide (`apps/mobile`)

This guide covers preparing and building `apps/mobile` for distribution after `apps/api` is hosted over HTTPS.

## 1. Environment Configuration

Release builds must point to your live HTTPS GraphQL endpoint (never `10.0.2.2` or `localhost`):

- `EXPO_PUBLIC_GRAPHQL_URL=https://api.yourdomain.com/graphql`
- Optional map tile override (recommended for production traffic instead of public OpenStreetMap tiles; see [`leaflet-html.ts`](../apps/mobile/src/components/map/leaflet-html.ts)):
  - `EXPO_PUBLIC_MAP_TILE_URL=...`
  - `EXPO_PUBLIC_MAP_ATTRIBUTION=...`

Never store backend secrets (`MONGODB_URI`, `JWT_SECRET`, `OPENWEATHER_API_KEY`, `TAVILY_API_KEY`) in `apps/mobile/.env` or `EXPO_PUBLIC_*` variables.

## 2. Store Permissions & App Identity ([`apps/mobile/app.json`](../apps/mobile/app.json))

- Unused `android.permission.RECORD_AUDIO` was removed.
- `ios.bundleIdentifier` (`com.nsjayasooriya.agrotechmobile`) matches `android.package`.
- Active permissions for store privacy declarations:
  - **Camera & Photo Library** (`expo-image-picker`): used only when scanning a leaf on-device; photos stay on the device.
  - **When-In-Use Location** (`expo-location`): optional one-time foreground GPS lookup to place a harvest listing pin (approximate ~2 km area shown to buyers until an order is accepted).

## 3. Native Android / iOS Builds (EAS Build or Local Gradle)

Expo Go does **not** include `onnxruntime-react-native` or the native `react-native-webview` build used by this app. Use [`apps/mobile/eas.json`](../apps/mobile/eas.json) or a local native build:

1. Replace `https://api.yourdomain.com/graphql` in [`apps/mobile/eas.json`](../apps/mobile/eas.json) (`preview` and `production` profiles) with your deployed API URL.
2. Build with EAS:

   ```sh
   cd apps/mobile
   eas build --platform android --profile preview     # internal APK
   eas build --platform android --profile production  # Play Store AAB
   eas build --platform ios --profile production      # App Store IPA
   ```

3. For local Windows Android builds or ONNX native troubleshooting (`patch-native-builds.cjs`, CMake/Ninja path limits, verifying `libonnxruntime.so` and `libonnxruntimejsi.so` in the built APK), follow [`android-build-and-scanner-troubleshooting.md`](./android-build-and-scanner-troubleshooting.md).

## 4. Static Web Build (Optional)

[`apps/mobile/app.json`](../apps/mobile/app.json) sets `"web": { "output": "static" }`:

- [`LeafletMap.web.tsx`](../apps/mobile/src/components/map/LeafletMap.web.tsx) renders the Leaflet map in a sandboxed `iframe` without importing `react-native-webview`.
- [`use-diagnosis.ts`](../apps/mobile/src/features/plant-diagnosis/use-diagnosis.ts) shows a clear unsupported message on web instead of loading `onnxruntime-react-native`.
- Set `CORS_ORIGIN` on `apps/api` to your web origin and export static files:

  ```sh
  cd apps/mobile
  EXPO_PUBLIC_GRAPHQL_URL=https://api.yourdomain.com/graphql npx expo export --platform web
  ```

  Deploy the generated `apps/mobile/dist/` folder to any static CDN (Cloudflare Pages, Netlify, Vercel, S3 + CloudFront).

## 5. Pre-Release Checks

```powershell
npm --prefix apps/mobile run typecheck
npm --prefix apps/mobile run lint
```
