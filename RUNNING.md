# Running AgroTech Mobile

This guide starts the GraphQL backend and Expo mobile application on Windows using PowerShell.

## Prerequisites

- Node.js and npm
- A reachable MongoDB database, either MongoDB Atlas or a local MongoDB server
- Android Studio and an Android device or emulator for the disease scanner
- A phone and computer connected to the same Wi-Fi network when testing on a physical phone

## 1. Configure and run the backend

Open PowerShell:

```powershell
cd E:\AgroTech_mobile\AgroTech-Mobile\apps\api
npm install
```

Create the local environment file if it does not already exist:

```powershell
Copy-Item .env.example .env
notepad .env
```

Configure `.env`:

```env
PORT=4001
MONGODB_URI=your-main-mongodb-connection-string
CROP_MONGODB_URI=your-crop-database-connection-string
JWT_SECRET=replace-with-a-private-secret-of-at-least-32-characters
OPENWEATHER_API_KEY=your-openweather-api-key
TAVILY_API_KEY=your-tavily-api-key
```

`MONGODB_URI` should point to the database containing users, products, forum posts, orders, guides, market prices, and assistant messages. `CROP_MONGODB_URI` may use the same connection string or a separate database containing the `crops` collection.

`OPENWEATHER_API_KEY` enables assistant weather forecasts. `TAVILY_API_KEY` enables the assistant's external search fallback; when it is blank, the assistant safely reports that fallback is unavailable. Create the key in the Tavily dashboard.

Do not commit `.env`; it contains database credentials, signing secrets, and provider API keys. Provider keys belong only in `apps/api/.env`, never in the mobile `.env`.

Start the backend:

```powershell
npm run dev
```

When it starts successfully, GraphQL is available at:

```text
http://localhost:4001/graphql
```

Keep this terminal open.

## 2. Configure the mobile application

Open a second PowerShell terminal:

```powershell
cd E:\AgroTech_mobile\AgroTech-Mobile\apps\mobile
npm install
```

Create the mobile environment file if needed:

```powershell
Copy-Item .env.example .env
notepad .env
```

Choose the correct GraphQL address.

Android emulator:

```env
EXPO_PUBLIC_GRAPHQL_URL=http://10.0.2.2:4001/graphql
```

Physical phone on the same Wi-Fi network:

```env
EXPO_PUBLIC_GRAPHQL_URL=http://YOUR_COMPUTER_IPV4_ADDRESS:4001/graphql
```

Find the computer's IPv4 address with:

```powershell
ipconfig
```

For example, if the Wi-Fi adapter shows `192.168.1.20`, use:

```env
EXPO_PUBLIC_GRAPHQL_URL=http://192.168.1.20:4001/graphql
```

Restart Expo whenever `.env` changes.

## 3. Run the mobile application

For screens that do not need the ONNX disease scanner, including crop guides, market prices, weather, and Tavily fallback:

```powershell
npm start
```

Scan the displayed QR code with Expo Go. If LAN discovery fails, use:

```powershell
npx expo start --tunnel
```

The tunnel connects the phone to Expo, but the phone still needs to reach the GraphQL address configured in `.env`.

## 4. Run disease scanning on Android

The assistant disease feature uses `onnxruntime-react-native`, so it does not run in standard Expo Go. Connect an Android phone by USB with USB debugging enabled, or start an Android emulator, then run:

```powershell
cd E:\AgroTech_mobile\AgroTech-Mobile\apps\mobile
npm run android
```

This builds and installs the AgroTech development application. After the first native build, start Metro for the installed development app with:

```powershell
npm start
```

Rebuild with `npm run android` after changing native dependencies or Expo plugins.

In the Assistant screen, choose **Leaf disease**, take or select a clear leaf photo, select **Analyze leaf**, then ask a question. Inference runs locally. The backend receives only the predicted crop/disease labels, confidence scores, and model bundle identifier.

## 5. Verify the connection

From the computer, open:

```text
http://localhost:4001/graphql
```

From a physical phone, open the following address in its browser, replacing the IP:

```text
http://YOUR_COMPUTER_IPV4_ADDRESS:4001/graphql
```

If the computer works but the phone does not, allow Node.js through Windows Firewall on private networks and confirm both devices are on the same Wi-Fi network. Avoid guest Wi-Fi networks that isolate connected devices.

## Common errors

### MongoDB `ECONNREFUSED 127.0.0.1:27017`

The backend is configured for local MongoDB, but no local MongoDB server is running. Start MongoDB or replace `MONGODB_URI` with the MongoDB Atlas connection used by the project.

### MongoDB Atlas connection fails

Check the connection string, Atlas database-user credentials, DNS access, and the Atlas Network Access allowlist. Add the current development IP in Atlas instead of exposing the database broadly.

### Mobile app cannot reach GraphQL

- Do not use `localhost` in the phone's `.env`; it means the phone itself.
- Use `10.0.2.2` for the Android emulator.
- Use the computer's Wi-Fi IPv4 address for a physical phone.
- Restart Expo after changing `.env`.
- Confirm the backend terminal says it is listening on port `4001`.

### ONNX plugin or native-module error

Run `npm install` in `apps/mobile`. Use the custom Android development build with `npm run android`; Expo Go does not contain the ONNX native module.

## Development checks

Backend:

```powershell
cd E:\AgroTech_mobile\AgroTech-Mobile\apps\api
npm run typecheck
npm test
```

Mobile:

```powershell
cd E:\AgroTech_mobile\AgroTech-Mobile\apps\mobile
npx tsc --noEmit
npm run lint
```
