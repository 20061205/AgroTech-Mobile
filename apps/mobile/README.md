# AgroTech Mobile

Expo/React Native client for the AgroTech GraphQL API. It includes crop knowledge, market data, community features, the sourced assistant, and private on-device ONNX leaf-disease classification.

## Configure

```powershell
cd E:\AgroTech_mobile\AgroTech-Mobile\apps\mobile
npm install
Copy-Item .env.example .env
```

Set `EXPO_PUBLIC_GRAPHQL_URL` in `.env`:

- Android emulator: `http://10.0.2.2:4001/graphql`
- Physical phone: `http://YOUR_COMPUTER_IPV4_ADDRESS:4001/graphql`

Do not put MongoDB, OpenWeather, Tavily, JWT, or other private credentials in this mobile environment file.

## Run

Most screens work in Expo Go:

```powershell
npm start
```

The disease model uses the native `onnxruntime-react-native` module and therefore needs the AgroTech Android development build:

```powershell
npm run android
```

Restart Expo after changing `.env`. Rebuild Android after changing native dependencies or Expo plugins.

## Assistant data flow

- Crop guides and market observations are requested through GraphQL and read from MongoDB by the API.
- Weather forecasts are requested through GraphQL; the API calls OpenWeather with its server-side key.
- Leaf photos are processed locally by the ONNX models. Photos are not uploaded.
- The API can use Tavily Search only when the selected internal feature has no usable result. The app marks those results as external and unreviewed.

The assistant requires a signed-in account because conversation history is private to the user.

## Checks

```powershell
npx tsc --noEmit
npm run lint
```

See [RUNNING.md](../../RUNNING.md) for complete backend, physical-device, provider, and troubleshooting instructions.

## App language

Choose **English**, **සිංහල**, or **தமிழ்** from the language picker near the top of the dashboard. The selection takes effect immediately, works offline, and is saved on the device. English is the default.

The assistant uses the selected language for built-in replies. Deploy the matching API update before using the Sinhala or Tamil assistant. Crop records, reviewed guides, listings, community posts, model labels, and excerpts from external sources appear in their original language. For Sinhala or Tamil weather questions, enter the town or district in the separate location field.
