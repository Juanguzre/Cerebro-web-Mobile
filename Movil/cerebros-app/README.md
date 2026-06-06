# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

## Android Release

On Android folder, run:

To generate a release APK:

```bash
./gradlew assembleRelease
```

can find the generated APK at:

android/app/build/outputs/apk/release/app-release.apk

To generate bundle

```bash
./gradlew bundleRelease
```

can find the generated bundle at:

android/app/build/outputs/bundle/release/app-release.aab

## iOS Release

```bash
npx expo run:ios
```
