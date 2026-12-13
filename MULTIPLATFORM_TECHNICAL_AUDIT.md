# Heroes Race — Multi-Platform Technical Audit & Architecture Decision

## 1. Current Architecture

- **Languages & Frameworks**: TypeScript (`7.0.2`), React (`19.0.1`), Vite (`8.3.0`), Tailwind CSS (`4.3.3` via `@tailwindcss/vite`), Lucide React (`0.546.0`), Capacitor (`8.6.0` for Android), Express (`4.21.2` installed in dependencies, unused by the client runtime).
- **Rendering Engine & Graphics Pipeline**: Custom **HTML5 2D Canvas** (`canvas.getContext('2d', { alpha: false })`) in `src/components/GameCanvas.tsx` paired with procedural stylized 2.5D vector/gradient sprite rendering in `src/game/arcadeSprites.ts`. The game does **not** use WebGL, Three.js, Phaser, or Unity.
- **Camera System**: **Driver-Only Cockpit Perspective** (`cameraMode = 'COCKPIT'`). Top-Down camera code remains internal in `GameCanvas.tsx` (`renderTopDownChase2D`), while gameplay enforces Cockpit Perspective exclusively with vehicle-specific hood/pillars, RPM LED bar, and **Triple HD Rear-View Mirrors** (Center + Left + Right wing mirrors).
- **Physics, Track & Gameplay (`src/game/raceEngine.ts`, `src/game/track.ts`, `src/game/vehicles.ts`, `src/game/weapons.ts`, `src/game/teams.ts`, `src/game/biomes.ts`)**:
  - 12 distinct vehicles (`race_41` through `thunder_x`) with differentiated max speed, acceleration, braking, steering curves, wheel styles, cockpit cowls, and unique vehicle weapons (`machine_gun` through `adv_heavy_rockets`).
  - Canonical **25,000 m (25 km)** race circuit (`TRACK_TOTAL_DISTANCE = 25000`) with sharp corners, chevron signs, 3 well-spaced barrier-free **three-route branching zones** (`SHORTCUT`, `BALANCED`, `LONG`), dynamic track hazards (`laser_emitter`, `moving_blocker`, `ground_spikes`, `rotating_barrier`), destructible/non-destructible obstacles, coins, fuel, ammo canisters, Protection Shield, Electric Shield, and Turbo pickups (`speed_boost`).
  - No floating brown sphere exists in `GameCanvas.tsx`, `arcadeSprites.ts`, or `raceEngine.ts`; rear-mirror cars render front-facing archetype-aware silhouettes via `drawMirrorOncomingCar`.
- **Audio System (`src/audio/soundManager.ts`)**: Procedural Web Audio API synthesizer with multi-harmonic Fourier engine waveforms per vehicle (`ENGINE_PROFILES`), gear-shift pitch curves, induction whine, brake squeal, weapon fire, shield hum/zap, and race fanfare. Requires user gesture (`pointerdown` / `keydown`) to resume `AudioContext`.
- **Input & Control Architecture (`src/App.tsx`, `src/components/Controls.tsx`, `src/components/SteeringWheel.tsx`)**: Touch-first landscape UI with Standard (`SteeringWheel` + Brake + Gas + Shields + Fire) and One-Handed modes, plus basic hardcoded keyboard listeners in `App.tsx`. No Gamepad API, no control remapper, and no PC-specific layout separation prior to this migration.
- **Persistence (`src/utils/storage.ts`)**: Browser/WebView `localStorage` storing player ID/name, coins, unlocked vehicles (all 12 vehicles currently unlocked), and FNV-1a progression seal. Fully offline.

## 2. Current Platform Support

- **Android (Capacitor 8.6.0)**: Functional native wrapper (`com.champions.carrace`) locking sensor-landscape orientation (`MainActivity.java`) and integrating a custom Java plugin (`NearbyConnectionsPlugin.java`) using `com.google.android.gms:play-services-nearby:19.3.0`.
- **Windows PC**: Not implemented (no desktop shell, no Windows input/settings screens, no `.exe` packaging).
- **Web Browser**: Runs via Vite bundle (`dist/`), but lacks a dedicated Web build script, touch-UI separation on desktop, and future platform monetization hooks.

## 3. Existing Build Pipeline

- `package.json`: `dev` (Vite port 3000), `build` (`vite build` -> `dist/`), `build:android` (`vite build && cap sync android`), `lint` (`tsc --noEmit`).
- `.github/workflows/build-apk.yml`: Ubuntu runner building Vite assets, syncing Capacitor Android, running Gradle (`assembleRelease` if `RELEASE_KEYSTORE_BASE64` secret exists, otherwise `assembleDebug`), verifying with `apksigner`, and uploading `car-apk` (`car.apk`).
- `android/app/build.gradle`: `applicationId "com.champions.carrace"`, `versionCode 1`, `versionName "1.0"`, reading `RELEASE_KEYSTORE_FILE`, `RELEASE_KEYSTORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD` from environment variables.

## 4. Rendering & Performance Characteristics

- Pseudo-3D scanline road rasterizer (`stripH = 2..3 px`) projecting 330 m forward in Driver Perspective, plus 3 clipped rear-view mirror sub-viewports (`CENTER`, `LEFT`, `RIGHT`), parallax mountains, procedural vehicles, weather particles, and confetti.
- Distance-indexed binary search (`findDistanceWindow`) keeps per-frame object lookups `O(log N + K)` across 25 km.
- Primary GPU/CPU cost on desktop monitors (1080p/1440p at high DPR) comes from per-scanline `fillRect` calls, gradient allocations inside `drawStylizedCarRear25D` / `drawMirrorOncomingCar`, and full-canvas weather/effect passes. Adding resolution scale, scanline density, shadow/reflection toggles, mirror detail/range controls, effects density, anti-aliasing quality, and FPS cap gives genuine scaling from low-end laptops to high-refresh 1440p desktops.

## 5. Android Dependencies

- `android/variables.gradle`: `minSdkVersion 24`, `compileSdkVersion 36`, `targetSdkVersion 36`, AGP `8.13.0`, Google Play Services Nearby `19.3.0`.
- `AndroidManifest.xml`: `CAMERA`, `INTERNET`, `ACCESS_WIFI_STATE`, `CHANGE_WIFI_STATE`, `BLUETOOTH*`, `ACCESS_*_LOCATION`, `NEARBY_WIFI_DEVICES`.
- **Critical Identity Rule**: Must keep `applicationId = "com.champions.carrace"` and reuse `RELEASE_KEYSTORE_*` secrets unchanged for in-place APK upgrades.

## 6. Windows Compatibility & Offline Readiness

- **Core Gameplay**: HTML5 2D Canvas, Web Audio API, Gamepad API (`navigator.getGamepads()`), and `localStorage` work natively in Chromium-based desktop runtimes offline.
- **External Network Dependency Found**: `index.html` loads `Cairo`, `Chakra Petch`, and `JetBrains Mono` from `fonts.googleapis.com`. On an offline Windows PC, the request times out/fails gracefully if fallback system fonts are defined cleanly, or can cause minor startup delay/visual drift. Adding strong local font-stack fallbacks (`'Cairo', 'Segoe UI', 'Tahoma', Arial, sans-serif`) ensures crisp Arabic and telemetry rendering offline.
- **Unsupported Windows Features**: Google Play Services Nearby (`NearbyConnectionsPlugin.java`) and Capacitor Android bridge do not exist on Windows; QR scanning requires a webcam if attempted.

## 7. Browser Compatibility

- Modern Chromium, Firefox, and Edge support 2D Canvas (`ctx.roundRect` supported in Chrome 99+, Firefox 112+, Safari 15.4+), Web Audio API (after user click/keypress), `localStorage`, Fullscreen API (`requestFullscreen()`), and Gamepad API.
- **Limitations**: Browser autoplay policy blocks sound until first interaction (already handled via `soundManager.unlock()` on `pointerdown`/`keydown`); Android Nearby P2P multiplayer is unavailable in browsers (`NEARBY_UNAVAILABLE_WEB`).

## 8. Multiplayer Compatibility

- **Current Implementation**: Offline peer-to-peer **Google Nearby Connections (`Strategy.P2P_STAR`)** inside `NearbyConnectionsPlugin.java` discovered via QR code (`qrcode` + `jsqr`). Host runs authoritative room/race state (up to 12 players, FFA & Team modes).
- **Compatibility Matrix**:
  - **Android ↔ Android**: **Supported** (via native `NearbyConnectionsPlugin`).
  - **Windows ↔ Windows**: **Not natively supported yet** (Windows has no Google Play Services Nearby API; requires either LAN WebSocket/UDP host discovery or internet WebRTC signaling).
  - **Windows ↔ Android / Windows ↔ Web / Android ↔ Web**: **Not supported in current P2P Nearby architecture** (Android Nearby uses proprietary Bluetooth/Wi-Fi Direct endpoints unreachable by browsers or Electron).
- **Recommendation**: Preserve Android Nearby intact; expose an honest platform status in the PC/Web Multiplayer screen while documenting LAN WebSocket/WebRTC as the cleanest future cross-platform transport (optional local Express+WebSocket host or lightweight signaling).

## 9. Identified Technical Limitations

1. **Git / Tooling Context**: Current container is Linux `x86_64` without `wine`, `makensis`, `java`, or Android SDK locally; therefore Windows PE `.exe` installers/executables require either Electron Builder on a Windows CI runner (`windows-latest`) or Wine, while Android APKs require the GitHub Actions Ubuntu + JDK 21 + Android SDK 36 runner.
2. **External Font CDN**: Google Fonts in `index.html` must degrade cleanly offline on desktop.
3. **Multiplayer Transport Divergence**: Nearby Connections is strictly Android-native.
4. **Asset Licensing Audit**: All sprites, audio, and UI icons are procedurally rendered in TypeScript or come from `lucide-react` (ISC License); no proprietary 3D models, MP3s, or textures exist in `public/`. Google Fonts (`Cairo`, `Chakra Petch`, `JetBrains Mono`) are SIL Open Font License 1.1 (free for commercial desktop/web redistribution if bundled later).

## 10. Recommended Desktop Packaging Technology

- **Option A — Native Engine Export**: **Not applicable** (Heroes Race uses a custom React + TypeScript + HTML5 2D Canvas engine, not Unity/Godot/Unreal).
- **Option B — Electron (SELECTED)**:
  - Bundles a consistent, known **Chromium** engine with guaranteed HTML5 Canvas 2D (`roundRect`, high-DPI scaling), Tailwind CSS v4, Web Audio API synthesizer, Gamepad API, fullscreen/resolution IPC (`BrowserWindow`), offline `file://` asset loading via relative `base: './'`, and mature `electron-builder` packaging for **NSIS installer (`HeroesRace-Windows-Setup.exe`)** and **Portable executable (`HeroesRace-Windows-Portable.exe`)**.
  - Zero runtime surprise across Windows 10 / Windows 11 compared to OS WebView2 variations, and no Rust toolchain requirement.
- **Option C — Tauri (Not Selected)**:
  - Lighter binary size, but depends on Windows WebView2 availability/version consistency, requires Rust/Cargo toolchain in CI and dev, and offers weaker control over exact Chromium Canvas/Gamepad/GPU flags compared to Electron.

## 11. Recommended Windows Release Process

- Build production bundle via Vite (`npm run build` -> `dist/`), compile Electron main/preload scripts cleanly (`electron/main.cjs`, `electron/preload.cjs`), and package via `electron-builder` into `dist/windows/` producing:
  - `HeroesRace-Windows-Setup.exe` (NSIS installer with Start Menu / Desktop shortcuts)
  - `HeroesRace-Windows-Portable.exe` (zero-install portable executable)
- Automate reproducible cloud builds on `windows-latest` via `.github/workflows/build-windows.yml`.

## 12. Recommended Android Release Process

- Preserve `com.champions.carrace`, `NearbyConnectionsPlugin.java`, and existing `RELEASE_KEYSTORE_*` secret variables.
- Increment `versionCode` and `versionName` in `android/app/build.gradle`.
- Upgrade `.github/workflows/build-apk.yml` to run TypeScript & game regression checks, build production assets, produce `HeroesRace-Android-Release.apk` (when signing secrets exist) or debug APK fallback, verify signature and non-empty file size, and upload artifacts.

## 13. Recommended Web Distribution Approach

- Add a dedicated `"build:web"` Vite configuration (`vite.config.web.ts`) outputting an optimized `dist/web/` bundle with `base: './'`, cleanly separated graphics defaults, keyboard/gamepad support, and a safe `PlatformAds` boundary (`src/services/platformAds.ts`) ready for itch.io / CrazyGames / GameDistribution without injecting premature ad scripts.

## 14. Risks & Migration Requirements

- Keep `updateRacePhysics`, `track.ts`, `vehicles.ts`, and `weapons.ts` 100% shared across PC, Android, and Web—zero duplicate physics loops.
- Ensure Android mobile UI (including touch Steering Wheel, Brake/Gas pedals, One-Handed Mode, and `CarSelection` mobile upper-right CTA) remains completely intact when `platform === 'android'`, while Windows Desktop uses dedicated desktop layouts and keyboard/gamepad prompts.
