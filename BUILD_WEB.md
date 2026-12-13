# Building Heroes Race for Web (HTML5 Distribution)

## Overview
The Web Edition is configured via `vite.config.web.ts` with relative asset paths (`base: './'`) and split vendor chunks (`react-vendor`, `icons-vendor`, `qr-vendor`) for fast browser loading on static hosts or HTML5 game portals.

## Build Command
```bash
npm install --legacy-peer-deps
npx tsc --noEmit
npm run build:web
```

## Output Directory
- **`dist/web/`** containing `index.html` and `dist/web/assets/*`.

## Testing Locally
Any static HTTP server can serve `dist/web/`:
```bash
npx vite preview --outDir dist/web --port 4173
```

## Technical Notes
- **Controls**: Automatically switches between **PC UI** (Keyboard + Web Gamepad API) and **Touch UI** based on viewport/pointer capabilities.
- **Multiplayer**: Web browsers cannot access native Android Google Nearby Connections; the Multiplayer screen clearly communicates Android-only P2P status on non-Android targets.
- **Future Web Ad Integration**: Use `src/services/platformAds.ts` (`PlatformAdAdapter`) to wire portal SDKs cleanly for Web without affecting Windows PC or Android.
