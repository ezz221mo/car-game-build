# Building Heroes Race for Android

## Overview
- **Application ID**: `com.champions.carrace` (preserved permanently)
- **Current Version**: `versionCode 2` / `versionName "1.1.0"` (`android/app/build.gradle`)
- **Native Bridge**: Capacitor 8 + `NearbyConnectionsPlugin.java` (`play-services-nearby:19.3.0`)

## Prerequisites
- **Node.js 22+**
- **Java JDK 21 (Temurin)**
- **Android SDK (Platform 36 + Build Tools)**

## Build Commands

### 1. Sync Web Bundle into Android Project
```bash
npm install --legacy-peer-deps
npx tsc --noEmit
npm run build:android
```

### 2. Build Release APK (Signed with Keystore Environment Variables)
Set environment variables pointing to your release keystore:
- `RELEASE_KEYSTORE_FILE`
- `RELEASE_KEYSTORE_PASSWORD`
- `RELEASE_KEY_ALIAS`
- `RELEASE_KEY_PASSWORD`

Then run inside `android/`:
```bash
./gradlew assembleRelease --no-daemon
```
Or build an unsigned/debug APK without keystore secrets:
```bash
./gradlew assembleDebug --no-daemon
```

## GitHub Actions CI (`build-apk.yml`)
- Runs `npx tsc --noEmit` and `npm run test:multiplatform`.
- Builds & syncs Capacitor Android (`npm run build:android`).
- Decodes `RELEASE_KEYSTORE_BASE64` when configured in GitHub Secrets and builds **`HeroesRace-Android-Release.apk`** (or falls back to `HeroesRace-Android-Debug.apk` when signing secrets are absent).
- Verifies the APK signature with `apksigner` and uploads the `heroes-race-android-apk` artifact.
