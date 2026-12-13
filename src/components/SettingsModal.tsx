/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Check,
  Gamepad2,
  Keyboard,
  Monitor,
  RotateCcw,
  Sliders,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import {
  CONTROL_ACTION_META,
  ControlAction,
  DEFAULT_KEY_BINDINGS,
  DisplayMode,
  DisplaySettings,
  EffectsQualityLevel,
  FpsLimitOption,
  GraphicsPresetId,
  GraphicsSettings,
  KeyBindings,
  MirrorQualityLevel,
  ReflectionQualityLevel,
  ShadowQualityLevel,
  TextureDetailLevel,
  applyGraphicsPreset,
  findBindingConflict,
  formatKeyCodeLabel,
  getDefaultGraphicsForPlatform,
  rebindActionKey,
} from '../utils/settingsStorage';
import {
  DESKTOP_RESOLUTIONS,
  PlatformTarget,
  UiProfile,
  getPlatformLabelArabic,
} from '../platform/platformConfig';
import { soundManager } from '../audio/soundManager';
import { DESIGN_TOKENS } from '../ui/designTokens';

type SettingsTab = 'GRAPHICS' | 'CONTROLS' | 'AUDIO';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: SettingsTab;
  platformTarget: PlatformTarget;
  uiProfile: UiProfile;
  graphicsSettings: GraphicsSettings;
  displaySettings: DisplaySettings;
  keyBindings: KeyBindings;
  isMuted: boolean;
  connectedGamepadName: string;
  onChangeGraphics: (next: GraphicsSettings) => void;
  onChangeDisplay: (next: DisplaySettings) => void;
  onChangeKeyBindings: (next: KeyBindings) => void;
  onToggleMute: () => void;
  onClose: () => void;
}

const PRESET_OPTIONS: ReadonlyArray<{ id: Exclude<GraphicsPresetId, 'custom'>; label: string }> = [
  { id: 'low', label: 'منخفض' },
  { id: 'medium', label: 'متوسط' },
  { id: 'high', label: 'عالي' },
  { id: 'ultra', label: 'فائق Ultra' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  initialTab = 'GRAPHICS',
  platformTarget,
  uiProfile,
  graphicsSettings,
  displaySettings,
  keyBindings,
  isMuted,
  connectedGamepadName,
  onChangeGraphics,
  onChangeDisplay,
  onChangeKeyBindings,
  onToggleMute,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [listeningAction, setListeningAction] = useState<ControlAction | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<{
    targetAction: ControlAction;
    newCode: string;
    conflictAction: ControlAction;
  } | null>(null);
  const [audioSettings, setAudioSettings] = useState(() => soundManager.getSettings());

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setListeningAction(null);
      setConflictPrompt(null);
      setAudioSettings(soundManager.getSettings());
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || !listeningAction) return;

    const handleCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape' && listeningAction !== 'pause') {
        setListeningAction(null);
        return;
      }

      const conflict = findBindingConflict(keyBindings, listeningAction, e.code);
      if (conflict) {
        setConflictPrompt({
          targetAction: listeningAction,
          newCode: e.code,
          conflictAction: conflict,
        });
        setListeningAction(null);
        return;
      }

      const { bindings: updated } = rebindActionKey(keyBindings, listeningAction, e.code, false);
      onChangeKeyBindings(updated);
      soundManager.playClick();
      setListeningAction(null);
      setConflictPrompt(null);
    };

    window.addEventListener('keydown', handleCaptureKey, true);
    return () => window.removeEventListener('keydown', handleCaptureKey, true);
  }, [isOpen, listeningAction, keyBindings, onChangeKeyBindings]);

  if (!isOpen) return null;

  const isDesktopStyle = uiProfile === 'pc';

  const updateGraphicField = <K extends keyof GraphicsSettings>(
    field: K,
    value: GraphicsSettings[K]
  ) => {
    soundManager.playClick();
    onChangeGraphics({
      ...graphicsSettings,
      [field]: value,
      preset: 'custom',
    });
  };

  const handleSelectPreset = (presetId: Exclude<GraphicsPresetId, 'custom'>) => {
    soundManager.playClick();
    onChangeGraphics(applyGraphicsPreset(presetId));
  };

  const handleResetGraphics = () => {
    soundManager.playClick();
    onChangeGraphics(getDefaultGraphicsForPlatform(platformTarget));
  };

  const handleConfirmSwapConflict = () => {
    if (!conflictPrompt) return;
    soundManager.playClick();
    const { bindings: swapped } = rebindActionKey(
      keyBindings,
      conflictPrompt.targetAction,
      conflictPrompt.newCode,
      true
    );
    onChangeKeyBindings(swapped);
    setConflictPrompt(null);
  };

  const conflictTargetMeta = conflictPrompt
    ? CONTROL_ACTION_META.find((m) => m.action === conflictPrompt.targetAction)
    : null;
  const conflictExistingMeta = conflictPrompt
    ? CONTROL_ACTION_META.find((m) => m.action === conflictPrompt.conflictAction)
    : null;

  return (
    <div className={`${DESIGN_TOKENS.screen.overlay} z-50`}>
      <div
        dir="rtl"
        className="w-full max-w-5xl max-h-[92dvh] moto-surface toon-modal border border-[#ffd23f]/35 rounded-3xl p-[clamp(12px,2.2dvh,24px)] flex flex-col gap-3 text-right shadow-2xl my-auto overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#ffd23f]/15 border border-[#ffd23f]/45 flex items-center justify-center text-[#ffd23f] shrink-0">
              <Sliders className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[clamp(1rem,3dvh,1.4rem)] font-black text-white truncate">
                الإعدادات وتخصيص الأداء والتحكم
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="text-[#ffd23f] font-bold">{getPlatformLabelArabic(platformTarget)}</span>
                <span>•</span>
                <span dir="ltr" className="font-telemetry">
                  {graphicsSettings.preset.toUpperCase()}
                </span>
                {connectedGamepadName && (
                  <>
                    <span>•</span>
                    <span className="text-emerald-300 font-bold truncate max-w-[220px]">
                      🎮 {connectedGamepadName}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              soundManager.playClick();
              setListeningAction(null);
              onClose();
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#34177a] border border-white/15 hover:border-[#ffd23f]/60 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
            <span>إغلاق</span>
          </button>
        </div>

        {/* Motorsport Tabs */}
        <div className="grid grid-cols-3 gap-2 shrink-0">
          <button
            onClick={() => {
              soundManager.playClick();
              setListeningAction(null);
              setActiveTab('GRAPHICS');
            }}
            className={`min-h-[44px] px-3 rounded-xl border font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === 'GRAPHICS'
                ? 'bg-[#ffd23f]/15 border-[#ffd23f] text-[#ffe58a]'
                : 'bg-[#2a1062]/85 border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <Monitor className="w-4 h-4 shrink-0" />
            <span>الرسوميات والعرض</span>
          </button>

          <button
            onClick={() => {
              soundManager.playClick();
              setActiveTab('CONTROLS');
            }}
            className={`min-h-[44px] px-3 rounded-xl border font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === 'CONTROLS'
                ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                : 'bg-[#2a1062]/85 border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <Keyboard className="w-4 h-4 shrink-0" />
            <span>لوحة المفاتيح والجيمباد</span>
          </button>

          <button
            onClick={() => {
              soundManager.playClick();
              setListeningAction(null);
              setActiveTab('AUDIO');
            }}
            className={`min-h-[44px] px-3 rounded-xl border font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === 'AUDIO'
                ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                : 'bg-[#2a1062]/85 border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>الصوت والمحرك</span>
          </button>
        </div>

        {/* Scrollable Tab Workspace */}
        <div className="flex-1 min-h-0 scroll-pan-y pr-1 space-y-3">
          {activeTab === 'GRAPHICS' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Left/Right Column 1: Presets & Display */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                {/* Quality Presets */}
                <div className="bg-[#2a1062]/90 border border-white/12 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-black text-[#ffd23f] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      <span>جودة الرسوميات السريعة</span>
                    </span>
                    <button
                      onClick={handleResetGraphics}
                      className="px-2.5 py-1 rounded-lg bg-[#34177a] border border-white/15 hover:border-[#ffd23f]/50 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>افتراضي المنصة</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {PRESET_OPTIONS.map((p) => {
                      const active = graphicsSettings.preset === p.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() => handleSelectPreset(p.id)}
                          className={`min-h-[42px] px-3 rounded-xl border font-black text-xs flex items-center justify-between cursor-pointer ${
                            active
                              ? 'bg-[#ffd23f] text-[#1b0b44] border-[#ffe58a]'
                              : 'bg-[#2a1062] text-slate-200 border-white/12 hover:border-white/30'
                          }`}
                        >
                          <span>{p.label}</span>
                          {active && <Check className="w-4 h-4 stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                  {graphicsSettings.preset === 'custom' && (
                    <p className="text-[11px] text-sky-300 font-bold">
                      الوضع الحالي: مخصص (Custom)
                    </p>
                  )}
                </div>

                {/* Desktop Display Settings */}
                <div className="bg-[#2a1062]/90 border border-white/12 rounded-2xl p-3.5 space-y-2.5">
                  <span className="text-xs sm:text-sm font-black text-white block">
                    العرض والشاشة {isDesktopStyle ? '(PC / Desktop)' : '(عام)'}
                  </span>

                  <div className="space-y-1.5">
                    <span className="text-[11px] text-slate-400 font-bold block">وضع العرض</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'windowed', label: 'نافذة (Windowed)' },
                          { id: 'fullscreen', label: 'ملء الشاشة (F11)' },
                        ] as { id: DisplayMode; label: string }[]
                      ).map((dm) => (
                        <button
                          key={dm.id}
                          onClick={() => {
                            soundManager.playClick();
                            onChangeDisplay({ ...displaySettings, displayMode: dm.id });
                          }}
                          className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                            displaySettings.displayMode === dm.id
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#2a1062] border-white/12 text-slate-300'
                          }`}
                        >
                          {dm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {platformTarget === 'windows' && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] text-slate-400 font-bold block">
                        دقة نافذة ويندوز (Window Resolution)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {DESKTOP_RESOLUTIONS.map((res) => {
                          const selected =
                            displaySettings.resolutionWidth === res.width &&
                            displaySettings.resolutionHeight === res.height;
                          return (
                            <button
                              key={res.label}
                              onClick={() => {
                                soundManager.playClick();
                                onChangeDisplay({
                                  ...displaySettings,
                                  resolutionWidth: res.width,
                                  resolutionHeight: res.height,
                                  displayMode: 'windowed',
                                });
                              }}
                              dir="ltr"
                              className={`min-h-[36px] px-2.5 rounded-lg border font-telemetry text-[11px] font-bold cursor-pointer ${
                                selected
                                  ? 'bg-[#ffd23f]/20 border-[#ffd23f] text-[#ffe58a]'
                                  : 'bg-[#2a1062] border-white/10 text-slate-300 hover:border-white/25'
                              }`}
                            >
                              {res.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isDesktopStyle && (
                    <button
                      onClick={() => {
                        soundManager.playClick();
                        onChangeDisplay({
                          ...displaySettings,
                          showTouchControlsOnDesktop: !displaySettings.showTouchControlsOnDesktop,
                        });
                      }}
                      className={`w-full min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                        displaySettings.showTouchControlsOnDesktop
                          ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                          : 'bg-[#2a1062] border-white/12 text-slate-300'
                      }`}
                    >
                      <span>إظهار أزرار اللمس على الشاشة (لأجهزة Surface / اللمس)</span>
                      <span className="font-telemetry text-[11px]">
                        {displaySettings.showTouchControlsOnDesktop ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Column 2: Fine Graphics Pipeline Sliders & Toggles */}
              <div className="lg:col-span-7 bg-[#2a1062]/90 border border-white/12 rounded-2xl p-3.5 space-y-3">
                <span className="text-xs sm:text-sm font-black text-white block">
                  إعدادات المحرك والرسوميات التفصيلية
                </span>

                {/* Resolution Scale */}
                <label className="block bg-[#2a1062]/90 border border-white/10 rounded-xl p-2.5">
                  <div className="flex items-center justify-between text-xs font-bold mb-1">
                    <span className="text-slate-200">مقياس الدقة الداخلي (Resolution Scale)</span>
                    <span dir="ltr" className="font-telemetry text-[#ffd23f]">
                      {Math.round(graphicsSettings.resolutionScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.65"
                    max="1.5"
                    step="0.05"
                    value={graphicsSettings.resolutionScale}
                    onChange={(e) =>
                      updateGraphicField('resolutionScale', parseFloat(e.target.value))
                    }
                    className="w-full accent-[#ffd23f]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Texture Detail */}
                  <div className="bg-[#2a1062]/90 border border-white/10 rounded-xl p-2.5 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-300 block">
                      دقة تفاصيل المضمار والخامات
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'low', label: 'منخفض' },
                          { id: 'medium', label: 'متوسط' },
                          { id: 'high', label: 'عالي' },
                        ] as { id: TextureDetailLevel; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateGraphicField('textureDetail', opt.id)}
                          className={`min-h-[34px] rounded-lg border text-[11px] font-bold cursor-pointer ${
                            graphicsSettings.textureDetail === opt.id
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#1b0b44] border-white/10 text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Shadow Quality */}
                  <div className="bg-[#2a1062]/90 border border-white/10 rounded-xl p-2.5 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-300 block">جودة الظلال</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'off', label: 'إيقاف' },
                          { id: 'low', label: 'خفيف' },
                          { id: 'high', label: 'عالي' },
                        ] as { id: ShadowQualityLevel; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateGraphicField('shadowQuality', opt.id)}
                          className={`min-h-[34px] rounded-lg border text-[11px] font-bold cursor-pointer ${
                            graphicsSettings.shadowQuality === opt.id
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#1b0b44] border-white/10 text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Reflection Quality */}
                  <div className="bg-[#2a1062]/90 border border-white/10 rounded-xl p-2.5 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-300 block">
                      جودة الانعكاسات والأسطح
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'off', label: 'إيقاف' },
                          { id: 'medium', label: 'متوسط' },
                          { id: 'high', label: 'عالي' },
                        ] as { id: ReflectionQualityLevel; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateGraphicField('reflectionQuality', opt.id)}
                          className={`min-h-[34px] rounded-lg border text-[11px] font-bold cursor-pointer ${
                            graphicsSettings.reflectionQuality === opt.id
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#1b0b44] border-white/10 text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mirror Quality */}
                  <div className="bg-[#2a1062]/90 border border-white/10 rounded-xl p-2.5 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-300 block">
                      جودة المرايا الثلاثية
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'off', label: 'إيقاف' },
                          { id: 'standard', label: 'قياسي' },
                          { id: 'hd', label: 'HD' },
                        ] as { id: MirrorQualityLevel; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateGraphicField('mirrorQuality', opt.id)}
                          className={`min-h-[34px] rounded-lg border text-[11px] font-bold cursor-pointer ${
                            graphicsSettings.mirrorQuality === opt.id
                              ? 'bg-[#ffd23f]/20 border-[#ffd23f] text-[#ffe58a]'
                              : 'bg-[#1b0b44] border-white/10 text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Effects Density */}
                  <div className="bg-[#2a1062]/90 border border-white/10 rounded-xl p-2.5 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-300 block">
                      كثافة المؤثرات والطقس والجزيئات
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'low', label: 'منخفض' },
                          { id: 'medium', label: 'متوسط' },
                          { id: 'high', label: 'عالي' },
                        ] as { id: EffectsQualityLevel; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateGraphicField('effectsQuality', opt.id)}
                          className={`min-h-[34px] rounded-lg border text-[11px] font-bold cursor-pointer ${
                            graphicsSettings.effectsQuality === opt.id
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#1b0b44] border-white/10 text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* FPS Limit */}
                  <div className="bg-[#2a1062]/90 border border-white/10 rounded-xl p-2.5 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-300 block">
                      معدل الإطارات الأقصى (FPS Limit)
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { id: 30, label: '30' },
                          { id: 60, label: '60' },
                          { id: 120, label: '120' },
                          { id: 0, label: 'غير مقيد' },
                        ] as { id: FpsLimitOption; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => updateGraphicField('fpsLimit', opt.id)}
                          className={`min-h-[34px] rounded-lg border font-telemetry text-[11px] font-bold cursor-pointer ${
                            graphicsSettings.fpsLimit === opt.id
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-[#1b0b44] border-white/10 text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Anti-Aliasing toggle */}
                <button
                  onClick={() =>
                    updateGraphicField('antiAliasing', !graphicsSettings.antiAliasing)
                  }
                  className={`w-full min-h-[42px] px-3.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer ${
                    graphicsSettings.antiAliasing
                      ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                      : 'bg-[#2a1062] border-white/12 text-slate-300'
                  }`}
                >
                  <span>تنعيم الحواف (Anti-Aliasing)</span>
                  <span className="font-telemetry">
                    {graphicsSettings.antiAliasing ? 'ENABLED' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'CONTROLS' && (
            <div className="space-y-3">
              {/* Top Controller Status + Restore Defaults Bar */}
              <div className="bg-[#2a1062]/90 border border-white/12 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                      connectedGamepadName
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                        : 'bg-[#2a1062] border-white/15 text-slate-400'
                    }`}
                  >
                    <Gamepad2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-white">
                      {connectedGamepadName
                        ? `وحدة تحكم متصلة: ${connectedGamepadName}`
                        : 'لوحة المفاتيح نشطة · لم يتم اكتشاف وحدة تحكم (Gamepad) بعد'}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      اضغط أي زر على يد Xbox أو PlayStation للتبديل الفوري دون إعادة تشغيل. الأسهم مدعومة أيضاً للتوجيه والتسارع.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    soundManager.playClick();
                    setListeningAction(null);
                    setConflictPrompt(null);
                    onChangeKeyBindings({ ...DEFAULT_KEY_BINDINGS });
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#34177a] border border-[#ffd23f]/40 hover:border-[#ffd23f] text-[#ffd23f] font-black text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استعادة الافتراضي</span>
                </button>
              </div>

              {/* Conflict Warning Banner */}
              {conflictPrompt && conflictTargetMeta && conflictExistingMeta && (
                <div className="bg-amber-950/85 border border-amber-400/60 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-amber-100">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      المفتاح{' '}
                      <strong dir="ltr" className="font-telemetry text-[#ffe58a]">
                        {formatKeyCodeLabel(conflictPrompt.newCode)}
                      </strong>{' '}
                      مستخدم حالياً لوظيفة <strong>{conflictExistingMeta.arabicLabel}</strong>. هل تريد تبديل المفتاحين؟
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleConfirmSwapConflict}
                      className="px-3 py-1.5 rounded-lg bg-[#ffd23f] text-[#1b0b44] font-black cursor-pointer"
                    >
                      تبديل المفتاحين
                    </button>
                    <button
                      onClick={() => setConflictPrompt(null)}
                      className="px-3 py-1.5 rounded-lg bg-[#34177a] border border-white/15 text-slate-200 font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}

              {/* Keybind Table */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {CONTROL_ACTION_META.map((item) => {
                  const isListening = listeningAction === item.action;
                  const keyCode = keyBindings[item.action];
                  return (
                    <div
                      key={item.action}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                        isListening
                          ? 'bg-sky-950/60 border-sky-400 shadow-lg'
                          : 'bg-[#2a1062]/90 border-white/12'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {item.arabicLabel}
                        </div>
                        <div className="text-[10px] text-slate-400 font-telemetry truncate" dir="ltr">
                          🎮 {item.gamepadLabel}
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          soundManager.playClick();
                          setConflictPrompt(null);
                          setListeningAction((prev) =>
                            prev === item.action ? null : item.action
                          );
                        }}
                        dir="ltr"
                        className={`min-h-[38px] min-w-[92px] px-2.5 rounded-xl border font-telemetry font-bold text-xs cursor-pointer transition-all shrink-0 ${
                          isListening
                            ? 'bg-sky-500 text-white border-sky-200 animate-pulse'
                            : 'bg-[#34177a] text-[#ffe58a] border-[#ffd23f]/40 hover:border-[#ffd23f]'
                        }`}
                      >
                        {isListening ? 'PRESS KEY...' : formatKeyCodeLabel(keyCode)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'AUDIO' && (
            <div className="bg-[#2a1062]/90 border border-white/12 rounded-2xl p-4 space-y-4 max-w-2xl mx-auto">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-sm font-black text-white">نظام الصوت والمحرك</h3>
                  <p className="text-[11px] text-slate-400">
                    التحكم المباشر في مستوى صوت المحرك والمؤثرات
                  </p>
                </div>

                <button
                  onClick={onToggleMute}
                  className={`min-h-[42px] px-4 rounded-xl border font-black text-xs flex items-center gap-2 cursor-pointer ${
                    isMuted
                      ? 'bg-rose-950/75 border-rose-400/60 text-rose-200'
                      : 'bg-emerald-950/75 border-emerald-400/60 text-emerald-200'
                  }`}
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>{isMuted ? 'الصوت مكتوم' : 'الصوت مفعّل'}</span>
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-200">
                <label className="block">
                  <div className="flex justify-between mb-1 font-bold">
                    <span>الصوت العام (Master)</span>
                    <span dir="ltr" className="font-telemetry text-[#ffd23f]">
                      {Math.round(audioSettings.masterVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={audioSettings.masterVolume}
                    onChange={(e) => {
                      soundManager.setMasterVolume(parseFloat(e.target.value));
                      setAudioSettings(soundManager.getSettings());
                    }}
                    className="w-full accent-[#ffd23f]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between mb-1 font-bold">
                    <span>صوت المحرك (Engine)</span>
                    <span dir="ltr" className="font-telemetry text-emerald-400">
                      {Math.round(audioSettings.engineVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={audioSettings.engineVolume}
                    onChange={(e) => {
                      soundManager.setEngineVolume(parseFloat(e.target.value));
                      setAudioSettings(soundManager.getSettings());
                    }}
                    className="w-full accent-emerald-400"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between mb-1 font-bold">
                    <span>الأسلحة والمؤثرات (SFX)</span>
                    <span dir="ltr" className="font-telemetry text-sky-400">
                      {Math.round(audioSettings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={audioSettings.sfxVolume}
                    onChange={(e) => {
                      soundManager.setSfxVolume(parseFloat(e.target.value));
                      setAudioSettings(soundManager.getSettings());
                    }}
                    className="w-full accent-sky-400"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
