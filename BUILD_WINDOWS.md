# Building Heroes Race for Windows PC

## Overview
The Windows PC Edition uses **Electron** (`electron/main.cjs` + `electron/preload.cjs`) wrapping the production Vite build (`dist/`) and packaged via **`electron-builder`** (`electron-builder.json`).

## Prerequisites (Windows 10/11 x64 or CI `windows-latest`)
- **Node.js 22+**
- **Python 3.10+** (only needed if regenerating `build/icon.ico` via `scripts/generate-icon.py`)
- **npm dependencies**:
  ```bash
  npm install --legacy-peer-deps
  ```

## Build Commands

### 1. Type Check & Regression Verification
```bash
npx tsc --noEmit
npm run test:multiplatform
```

### 2. Full Windows Installer & Portable Executable
```bash
npm run build:windows
```
This runs:
1. `vite build` -> produces `dist/`
2. `electron-builder --config electron-builder.json --win --x64` -> produces:
   - `dist/windows/HeroesRace-Windows-Setup.exe` (NSIS Installer)
   - `dist/windows/HeroesRace-Windows-Portable.exe` (Standalone Portable EXE)
   - `dist/windows/win-unpacked/` (Unpacked binary directory)

### 3. Unpacked Directory Build (Also Works on Linux Hosts)
```bash
npm run build:windows:dir
```
Generates `dist/windows/win-unpacked/` without running Windows NSIS/rcedit PE resource tools.

### 4. Local Electron Preview (Requires GUI / Desktop Display)
```bash
npm run electron:start
```

## GitHub Actions Automated Windows Build
Workflow file: `.github/workflows/build-windows.yml`
- Runs on `windows-latest`.
- Verifies TypeScript + `scripts/verify-multiplatform.ts`.
- Builds `HeroesRace-Windows-Setup.exe` and `HeroesRace-Windows-Portable.exe`.
- Uploads both executables as the `heroes-race-windows-pc` workflow artifact.

## Optional Windows Code Signing
To eliminate Windows SmartScreen "Unknown Publisher" warnings on public releases, configure GitHub Secrets:
- `WIN_CSC_LINK`: Base64 `.pfx` Authenticode certificate
- `WIN_CSC_KEY_PASSWORD`: Certificate password
