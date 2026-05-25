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

Update the code version in `android/app/build.gradle`:

```gradle
versionCode 4
versionName "1.0.0"
```

To generate a release APK:

```bash
./gradlew clean
./gradlew assembleRelease
```

can find the generated APK at:

android/app/build/outputs/apk/release/app-release.apk

To generate bundle

```bash
./gradlew clean
./gradlew bundleRelease
```

can find the generated bundle at:

android/app/build/outputs/bundle/release/app-release.aab

## iOS Release

Update the code version in `ios/Cerebro/Info.plist`:

```xml
<key>CFBundleVersion</key>
<string>4</string>
```

```bash
npx pod-install

npx expo run:ios
```
