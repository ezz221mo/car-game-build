/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlatformTarget } from '../platform/platformConfig';

export type GraphicsPresetId = 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export type TextureDetailLevel = 'low' | 'medium' | 'high';
export type ShadowQualityLevel = 'off' | 'low' | 'high';
export type ReflectionQualityLevel = 'off' | 'medium' | 'high';
export type MirrorQualityLevel = 'off' | 'standard' | 'hd';
export type EffectsQualityLevel = 'low' | 'medium' | 'high';
export type FpsLimitOption = 0 | 30 | 60 | 120;
export type DisplayMode = 'windowed' | 'fullscreen';

export interface GraphicsSettings {
  preset: GraphicsPresetId;
  resolutionScale: number; // 0.65 .. 1.5
  textureDetail: TextureDetailLevel;
  shadowQuality: ShadowQualityLevel;
  reflectionQuality: ReflectionQualityLevel;
  mirrorQuality: MirrorQualityLevel;
  antiAliasing: boolean;
  effectsQuality: EffectsQualityLevel;
  fpsLimit: FpsLimitOption;
}

export interface DisplaySettings {
  displayMode: DisplayMode;
  resolutionWidth: number;
  resolutionHeight: number;
  showTouchControlsOnDesktop: boolean;
}

export type ControlAction =
  | 'steerLeft'
  | 'steerRight'
  | 'accelerate'
  | 'brake'
  | 'fireWeapon'
  | 'normalShield'
  | 'electricShield'
  | 'turbo'
  | 'pause';

export type KeyBindings = Record<ControlAction, string>;

export const CONTROL_ACTION_META: ReadonlyArray<{
  action: ControlAction;
  arabicLabel: string;
  englishLabel: string;
  gamepadLabel: string;
}> = [
  { action: 'steerLeft', arabicLabel: 'انعطاف لليسار', englishLabel: 'Steer Left', gamepadLabel: 'Left Stick / D-Pad ◀' },
  { action: 'steerRight', arabicLabel: 'انعطاف لليمين', englishLabel: 'Steer Right', gamepadLabel: 'Left Stick / D-Pad ▶' },
  { action: 'accelerate', arabicLabel: 'تسارع (بنزين)', englishLabel: 'Accelerate', gamepadLabel: 'RT / R2' },
  { action: 'brake', arabicLabel: 'فرامل', englishLabel: 'Brake', gamepadLabel: 'LT / L2' },
  { action: 'fireWeapon', arabicLabel: 'إطلاق السلاح', englishLabel: 'Fire Weapon', gamepadLabel: 'A / Cross' },
  { action: 'normalShield', arabicLabel: 'الدرع الواقي', englishLabel: 'Protection Shield', gamepadLabel: 'LB / L1' },
  { action: 'electricShield', arabicLabel: 'الدرع الكهربائي', englishLabel: 'Electric Shield', gamepadLabel: 'RB / R1' },
  { action: 'turbo', arabicLabel: 'دفعة التيربو', englishLabel: 'Turbo Overdrive', gamepadLabel: 'Y / Triangle' },
  { action: 'pause', arabicLabel: 'إيقاف مؤقت', englishLabel: 'Pause', gamepadLabel: 'Menu / Start' },
];

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  accelerate: 'KeyW',
  brake: 'KeyS',
  fireWeapon: 'Space',
  normalShield: 'KeyQ',
  electricShield: 'KeyE',
  turbo: 'ShiftLeft',
  pause: 'Escape',
};

export const GRAPHICS_PRESETS: Record<Exclude<GraphicsPresetId, 'custom'>, Omit<GraphicsSettings, 'preset'>> = {
  low: {
    resolutionScale: 0.75,
    textureDetail: 'low',
    shadowQuality: 'off',
    reflectionQuality: 'off',
    mirrorQuality: 'standard',
    antiAliasing: false,
    effectsQuality: 'low',
    fpsLimit: 60,
  },
  medium: {
    resolutionScale: 0.9,
    textureDetail: 'medium',
    shadowQuality: 'low',
    reflectionQuality: 'medium',
    mirrorQuality: 'hd',
    antiAliasing: true,
    effectsQuality: 'medium',
    fpsLimit: 60,
  },
  high: {
    resolutionScale: 1.0,
    textureDetail: 'high',
    shadowQuality: 'high',
    reflectionQuality: 'high',
    mirrorQuality: 'hd',
    antiAliasing: true,
    effectsQuality: 'high',
    fpsLimit: 0,
  },
  ultra: {
    resolutionScale: 1.25,
    textureDetail: 'high',
    shadowQuality: 'high',
    reflectionQuality: 'high',
    mirrorQuality: 'hd',
    antiAliasing: true,
    effectsQuality: 'high',
    fpsLimit: 0,
  },
};

const GRAPHICS_STORAGE_KEY = 'heroes_race_graphics_settings_v1';
const DISPLAY_STORAGE_KEY = 'heroes_race_display_settings_v1';
const KEYBINDINGS_STORAGE_KEY = 'heroes_race_keybindings_v1';

export function getDefaultGraphicsForPlatform(platform: PlatformTarget): GraphicsSettings {
  if (platform === 'windows') {
    return { preset: 'high', ...GRAPHICS_PRESETS.high };
  }
  return { preset: 'medium', ...GRAPHICS_PRESETS.medium };
}

export function loadGraphicsSettings(platform: PlatformTarget): GraphicsSettings {
  const defaults = getDefaultGraphicsForPlatform(platform);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaults;
    const raw = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    return {
      preset:
        parsed.preset === 'low' ||
        parsed.preset === 'medium' ||
        parsed.preset === 'high' ||
        parsed.preset === 'ultra' ||
        parsed.preset === 'custom'
          ? parsed.preset
          : defaults.preset,
      resolutionScale:
        typeof parsed.resolutionScale === 'number'
          ? Math.max(0.65, Math.min(1.5, parsed.resolutionScale))
          : defaults.resolutionScale,
      textureDetail:
        parsed.textureDetail === 'low' || parsed.textureDetail === 'medium' || parsed.textureDetail === 'high'
          ? parsed.textureDetail
          : defaults.textureDetail,
      shadowQuality:
        parsed.shadowQuality === 'off' || parsed.shadowQuality === 'low' || parsed.shadowQuality === 'high'
          ? parsed.shadowQuality
          : defaults.shadowQuality,
      reflectionQuality:
        parsed.reflectionQuality === 'off' || parsed.reflectionQuality === 'medium' || parsed.reflectionQuality === 'high'
          ? parsed.reflectionQuality
          : defaults.reflectionQuality,
      mirrorQuality:
        parsed.mirrorQuality === 'off' || parsed.mirrorQuality === 'standard' || parsed.mirrorQuality === 'hd'
          ? parsed.mirrorQuality
          : defaults.mirrorQuality,
      antiAliasing: typeof parsed.antiAliasing === 'boolean' ? parsed.antiAliasing : defaults.antiAliasing,
      effectsQuality:
        parsed.effectsQuality === 'low' || parsed.effectsQuality === 'medium' || parsed.effectsQuality === 'high'
          ? parsed.effectsQuality
          : defaults.effectsQuality,
      fpsLimit:
        parsed.fpsLimit === 0 || parsed.fpsLimit === 30 || parsed.fpsLimit === 60 || parsed.fpsLimit === 120
          ? parsed.fpsLimit
          : defaults.fpsLimit,
    };
  } catch {
    return defaults;
  }
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage restriction
  }
}

export function applyGraphicsPreset(preset: Exclude<GraphicsPresetId, 'custom'>): GraphicsSettings {
  return {
    preset,
    ...GRAPHICS_PRESETS[preset],
  };
}

export function loadDisplaySettings(): DisplaySettings {
  const defaults: DisplaySettings = {
    displayMode: 'windowed',
    resolutionWidth: 1280,
    resolutionHeight: 720,
    showTouchControlsOnDesktop: false,
  };
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaults;
    const raw = window.localStorage.getItem(DISPLAY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DisplaySettings>;
    return {
      displayMode: parsed.displayMode === 'fullscreen' ? 'fullscreen' : 'windowed',
      resolutionWidth:
        typeof parsed.resolutionWidth === 'number' && parsed.resolutionWidth >= 960
          ? parsed.resolutionWidth
          : defaults.resolutionWidth,
      resolutionHeight:
        typeof parsed.resolutionHeight === 'number' && parsed.resolutionHeight >= 540
          ? parsed.resolutionHeight
          : defaults.resolutionHeight,
      showTouchControlsOnDesktop: Boolean(parsed.showTouchControlsOnDesktop),
    };
  } catch {
    return defaults;
  }
}

export function saveDisplaySettings(settings: DisplaySettings): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore
  }
}

export function loadKeyBindings(): KeyBindings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_KEY_BINDINGS };
    }
    const raw = window.localStorage.getItem(KEYBINDINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEY_BINDINGS };
    const parsed = JSON.parse(raw) as Partial<KeyBindings>;
    const merged: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
    (Object.keys(DEFAULT_KEY_BINDINGS) as ControlAction[]).forEach((action) => {
      const candidate = parsed[action];
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        merged[action] = candidate;
      }
    });
    return ensureUniqueBindings(merged);
  } catch {
    return { ...DEFAULT_KEY_BINDINGS };
  }
}

export function saveKeyBindings(bindings: KeyBindings): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(KEYBINDINGS_STORAGE_KEY, JSON.stringify(bindings));
    }
  } catch {
    // Ignore
  }
}

export function ensureUniqueBindings(bindings: KeyBindings): KeyBindings {
  const seen = new Set<string>();
  const result: KeyBindings = { ...bindings };
  const actions = Object.keys(DEFAULT_KEY_BINDINGS) as ControlAction[];
  for (const action of actions) {
    const code = result[action];
    if (!code || seen.has(code)) {
      return { ...DEFAULT_KEY_BINDINGS };
    }
    seen.add(code);
  }
  return result;
}

export function findBindingConflict(
  bindings: KeyBindings,
  targetAction: ControlAction,
  newKeyCode: string
): ControlAction | null {
  for (const action of Object.keys(bindings) as ControlAction[]) {
    if (action !== targetAction && bindings[action] === newKeyCode) {
      return action;
    }
  }
  return null;
}

export function rebindActionKey(
  bindings: KeyBindings,
  targetAction: ControlAction,
  newKeyCode: string,
  swapOnConflict: boolean = false
): { bindings: KeyBindings; conflictWith: ControlAction | null } {
  const conflictWith = findBindingConflict(bindings, targetAction, newKeyCode);
  if (conflictWith && !swapOnConflict) {
    return { bindings, conflictWith };
  }
  const next: KeyBindings = { ...bindings };
  if (conflictWith && swapOnConflict) {
    next[conflictWith] = bindings[targetAction];
  }
  next[targetAction] = newKeyCode;
  return { bindings: next, conflictWith };
}

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '---';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = {
    Space: 'SPACE',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    Escape: 'ESC',
    ArrowUp: '↑ UP',
    ArrowDown: '↓ DOWN',
    ArrowLeft: '← LEFT',
    ArrowRight: '→ RIGHT',
    Enter: 'ENTER',
    Tab: 'TAB',
    Backspace: 'BKSP',
  };
  return map[code] || code.toUpperCase();
}
