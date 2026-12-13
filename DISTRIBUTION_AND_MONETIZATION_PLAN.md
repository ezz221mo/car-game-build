# Distribution & Monetization Plan — Heroes Race (`سباق الأبطال`)

## 1. Platform Positioning Strategy

| Platform | Role | Distribution Channel | Monetization Policy |
|---|---|---|---|
| **Windows PC** | **Primary Commercial Product** | itch.io, Steam, Direct `.exe` / Installer | **One-time purchase or Free/Pay-What-You-Want — ZERO Ads** |
| **Android** | **Secondary Product** | Signed APK (`HeroesRace-Android-Release.apk`), Google Play Store | Clean mobile release — **NO third-party ad SDKs injected** |
| **Web (Browser)** | **Future Distribution Channel** | Web portals (itch.io HTML5, CrazyGames, GameDistribution) | Prepared `PlatformAdAdapter` interface (`src/services/platformAds.ts`), currently no-op |

---

## 2. Windows PC Release Channels

### A. itch.io (Immediate Launch)
- **Deliverables**:
  - `HeroesRace-Windows-Setup.exe` (NSIS installer with Start Menu & Desktop shortcut)
  - `HeroesRace-Windows-Portable.exe` (Zero-install standalone executable)
- **Pricing Options**:
  - Free-to-download / Pay-What-You-Want (`$2` suggested) to grow early player base and collect desktop telemetry/feedback.
  - Zero in-game ads or microtransaction friction.

### B. Steam (Commercial Scale-Up)
- **Preparation Checklist**:
  1. Register Steamworks App ID and Depot configuration.
  2. Package the Electron unpacked Windows x64 build (`win-unpacked`) as the Steam depot root.
  3. Add optional Steamworks SDK wrapper (`steamworks.js`) in `electron/main.cjs` behind feature detection for Cloud Saves and Steam Input overlay if desired.
  4. Apply Windows Authenticode EV/OV Code Signing (`WIN_CSC_LINK` + `WIN_CSC_KEY_PASSWORD` in GitHub Secrets) so Windows SmartScreen passes without warnings.

---

## 3. Android Distribution (`com.champions.carrace`)

- Package Name (`applicationId`): **`com.champions.carrace`** (preserved permanently for existing keystore compatibility).
- Version: **`versionCode 2`**, **`versionName "1.1.0"`**.
- Keystore secrets (`RELEASE_KEYSTORE_BASE64`, `RELEASE_KEYSTORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD`) must stay configured in GitHub Repository Secrets for signed release APKs (`HeroesRace-Android-Release.apk`).
- Preserves offline QR + Google Nearby Connections multiplayer (`Android ↔ Android`, up to 12 players, Free-For-All & Team Racing).

---

## 4. Future Web Distribution (`dist/web/`)

- Dedicated Vite configuration (`vite.config.web.ts`) outputs a relative-path static bundle to `dist/web/`.
- Compatible with static HTTPS hosting (Cloudflare Pages, GitHub Pages, itch.io HTML5 zip, or future Web Game Portals).
- **Web Ad Readiness (`src/services/platformAds.ts`)**:
  - Exposes a clean, platform-safe `PlatformAdAdapter` interface (`showInterstitial`, `showRewarded`, `onGameplayStart`, `onGameplayStop`).
  - Returns a silent no-op adapter on Windows and Android so desktop and mobile editions remain 100% ad-free.
  - When publishing to CrazyGames or GameDistribution later, only the `'web'` branch inside `src/services/platformAds.ts` needs to bind to their official SDK without touching race physics or UI components.

---

## 5. Third-Party Licensing & Font Audit

### Core Runtime & Build Dependencies
- **React / React DOM (`MIT`)**: Permissive commercial use.
- **Vite (`MIT`) / TypeScript (`Apache-2.0`) / Tailwind CSS (`MIT`)**: Permissive commercial use.
- **Lucide React (`ISC`)**: Permissive commercial icon library.
- **qrcode (`MIT`) / jsQR (`Apache-2.0`)**: Permissive commercial use.
- **Capacitor (`MIT`)**: Permissive commercial use.
- **Electron & electron-builder (`MIT`)**: Permissive commercial packaging; Chromium/Electron runtime bundles require retaining `LICENSES.chromium.html` (handled automatically by `electron-builder` in `win-unpacked` / installer).
- **Google Play Services Nearby (`play-services-nearby:19.3.0`)**: Used exclusively inside Android builds under Google APIs Terms of Service.

### Asset & Font Licensing
- **Procedural Graphics & Audio**: All 12 vehicle sprites, cockpit dashboards, track environments, obstacles, hazards, weapons, shields, icons (`build/icon.png`, `build/icon.ico`), and synthesized WebAudio engine/weapon SFX are 100% original code/procedural assets generated within this repository.
- **Fonts**: `index.html` references **Cairo**, **Chakra Petch**, and **JetBrains Mono** (SIL Open Font License 1.1) via non-render-blocking stylesheet, paired with local offline system font stacks (`Segoe UI`, `Tahoma`, `Consolas`, `Courier New`, `Arial`) in `src/index.css` so Windows offline `.exe` builds render crisply with zero network dependency.
