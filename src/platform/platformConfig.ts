/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PlatformTarget = 'windows' | 'android' | 'web';
export type UiProfile = 'pc' | 'mobile';

export interface DesktopWindowResolution {
  width: number;
  height: number;
  label: string;
}

export const DESKTOP_RESOLUTIONS: readonly DesktopWindowResolution[] = [
  { width: 1280, height: 720, label: '1280 × 720 (HD)' },
  { width: 1366, height: 768, label: '1366 × 768 (Laptop)' },
  { width: 1600, height: 900, label: '1600 × 900 (HD+)' },
  { width: 1920, height: 1080, label: '1920 × 1080 (Full HD)' },
  { width: 2560, height: 1440, label: '2560 × 1440 (QHD)' },
];

export interface HeroesRaceDesktopBridge {
  isDesktop: boolean;
  platform: string;
  appVersion: string;
  setFullscreen: (fullscreen: boolean) => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  setWindowSize: (width: number, height: number) => Promise<void>;
  getWindowSize: () => Promise<{ width: number; height: number }>;
  quitApp: () => Promise<void>;
}

declare global {
  interface Window {
    heroesRaceDesktop?: HeroesRaceDesktopBridge;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
      Plugins?: Record<string, unknown>;
    };
  }
}

export function getDesktopBridge(): HeroesRaceDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  if (window.heroesRaceDesktop && window.heroesRaceDesktop.isDesktop) {
    return window.heroesRaceDesktop;
  }
  return null;
}

export function detectPlatformTarget(): PlatformTarget {
  if (typeof window === 'undefined') return 'web';
  if (getDesktopBridge()) {
    return 'windows';
  }
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const plat = cap.getPlatform?.();
    if (!plat || plat === 'android') return 'android';
  }
  if (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent)) {
    return 'windows';
  }
  return 'web';
}

export function detectUiProfile(platform: PlatformTarget): UiProfile {
  if (platform === 'windows') return 'pc';
  if (platform === 'android') return 'mobile';
  if (typeof window === 'undefined') return 'pc';
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const finePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches;
  if (coarsePointer && !finePointer && window.innerWidth <= 1024) {
    return 'mobile';
  }
  return 'pc';
}

export function getPlatformLabelArabic(platform: PlatformTarget): string {
  switch (platform) {
    case 'windows':
      return 'إصدار ويندوز PC';
    case 'android':
      return 'إصدار أندرويد';
    case 'web':
    default:
      return 'إصدار المتصفح';
  }
}
