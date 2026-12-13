# Release Notes — Heroes Race v1.1.0 (Multiplatform Edition)

## Highlights
- **Windows PC Edition (Primary Release)**:
  - Native Electron desktop packaging (`HeroesRace-Windows-Setup.exe` & `HeroesRace-Windows-Portable.exe`).
  - Dedicated PC UI separating desktop telemetry HUD from Android touch overlays (optional touch overlay toggle retained for touchscreen PCs).
  - Full Keyboard remapping (`A/D` Steer, `W/S` Accel/Brake, `Space` Fire Weapon, `Q` Protection Shield, `E` Electric Shield, `Left Shift` Turbo Overdrive, `Escape` Pause) with duplicate-key conflict detection & swap + Restore Defaults.
  - Web Gamepad API support with left analog deadzone/response curve, RT/LT triggers, face/shoulder buttons, and hot-plug detection.
  - Manual **Turbo Overdrive** skill (`Left Shift` / `Y` / `B`) with tactical 10-second cooldown, preserving track `speed_boost` pickups.
  - Configurable **PC Graphics & Display Settings**: `Low / Medium / High / Ultra / Custom` presets, Resolution Scale (`65%–150%`), Texture Detail, Shadow Quality, Reflection Quality, Triple Mirror Quality (`Off / Standard / HD`), Effects Density, Anti-Aliasing, FPS Limiter (`30 / 60 / 120 / Unlimited`), Windowed Resolutions (`1280×720` to `2560×1440`), and Fullscreen (`F11`).
- **Android Edition (v1.1.0 / versionCode 2)**:
  - Preserves `com.champions.carrace`, touch Steering Wheel + Pedals + One-Handed Mode, all 12 unlocked vehicles, Driver-Only Cockpit + Triple HD Mirrors, 25 km circuit with 3 barrier-free branching zones, and offline QR/Nearby multiplayer (`Android ↔ Android`).
- **Web Edition**:
  - Dedicated static production bundle (`dist/web/`) and clean `PlatformAdAdapter` placeholder for future web portals.
