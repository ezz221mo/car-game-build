/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Play,
  HelpCircle,
  Volume2,
  VolumeX,
  Sliders,
  Smartphone,
  User,
  LockOpen,
  Gamepad2,
  Monitor,
  Power,
  Wrench,
  Trophy,
} from 'lucide-react';
import { DESIGN_TOKENS } from '../ui/designTokens';
import { VehiclePreview } from './VehiclePreview';
import { VEHICLES, VehicleDesignId } from '../game/vehicles';
import {
  PlatformTarget,
  UiProfile,
  getPlatformLabelArabic,
} from '../platform/platformConfig';
import { DEFAULT_KEY_BINDINGS, KeyBindings, formatKeyCodeLabel } from '../utils/settingsStorage';
import { SpecialMode, MODE_ORDER, MODE_INFO } from '../game/extras';

interface MainMenuProps {
  totalCoins: number;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  unlockedVehicles: VehicleDesignId[];
  selectedVehicleId: VehicleDesignId;
  platformTarget?: PlatformTarget;
  uiProfile?: UiProfile;
  connectedGamepadName?: string;
  keyBindings?: KeyBindings;
  onStartGame: () => void;
  onOpenInstructions: () => void;
  onOpenSettings: () => void;
  onOpenGarage?: () => void;
  onOpenRecords?: () => void;
  specialMode?: SpecialMode;
  onSelectSpecialMode?: (mode: SpecialMode) => void;
  onQuitDesktop?: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  totalCoins,
  playerName,
  onChangePlayerName,
  unlockedVehicles,
  selectedVehicleId,
  platformTarget = 'web',
  uiProfile = 'pc',
  connectedGamepadName = '',
  keyBindings = DEFAULT_KEY_BINDINGS,
  onStartGame,
  onOpenInstructions,
  onOpenSettings,
  onOpenGarage,
  onOpenRecords,
  specialMode = 'NORMAL',
  onSelectSpecialMode,
  onQuitDesktop,
  isMuted,
  onToggleMute,
}) => {
  const isPcUi = uiProfile === 'pc';
  const secondaryShowcaseId: VehicleDesignId =
    selectedVehicleId === 'blaze_f1' ? 'thunder_x' : 'blaze_f1';

  return (
    <div className={`${DESIGN_TOKENS.screen.shell} justify-between`}>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_30%,rgba(255,46,147,0.12)_0%,transparent_52%),radial-gradient(ellipse_at_20%_75%,rgba(255,210,63,0.08)_0%,transparent_50%)] pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />

      {/* Top Horizontal Header */}
      <div className="w-full max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-2 z-10 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleMute}
            className={DESIGN_TOKENS.buttons.icon48}
            aria-label={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
            title={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-rose-400" />
            ) : (
              <Volume2 className="w-5 h-5 text-emerald-400" />
            )}
          </button>

          {/* Compact Player Display Name Chip */}
          <label className="min-h-[44px] px-2.5 py-1 rounded-xl bg-[#2a1062]/95 border border-white/14 flex items-center gap-1.5 text-xs text-slate-200 focus-within:border-[#ffd23f]/70">
            <User className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <input
              type="text"
              maxLength={16}
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              placeholder="اسم المتسابق"
              aria-label="اسم اللاعب"
              className="w-[clamp(78px,13dvw,148px)] bg-transparent text-white font-bold text-xs outline-none placeholder:text-slate-500"
            />
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          {isPcUi && (
            <div className="hidden md:flex min-h-[42px] px-2.5 py-1 rounded-xl bg-[#2a1062]/95 border border-sky-400/30 items-center gap-1.5 text-[11px] font-bold text-sky-200">
              {connectedGamepadName ? (
                <>
                  <Gamepad2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate max-w-[140px]">Gamepad متصل</span>
                </>
              ) : (
                <>
                  <Monitor className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>{getPlatformLabelArabic(platformTarget)}</span>
                </>
              )}
            </div>
          )}

          <div className="min-h-[42px] px-2.5 py-1 rounded-xl bg-[#2a1062]/95 border border-white/14 flex items-center gap-1.5 text-xs text-slate-200">
            <LockOpen className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="font-telemetry font-bold text-emerald-300">
              {unlockedVehicles.length}/{VEHICLES.length}
            </span>
            <span className="hidden md:inline text-[11px] text-slate-300">سيارة مفتوحة</span>
          </div>

          <div
            dir="ltr"
            className="min-h-[42px] px-3 py-1 rounded-xl bg-[#2a1062]/95 border border-[#ffd23f]/40 shadow-lg flex items-center gap-1.5"
            aria-label="إجمالي العملات"
          >
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#ffd23f] text-[#1b0b44] font-black text-xs">
              $
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-telemetry font-bold text-sm text-[#ffd23f] tabular-nums">
                {totalCoins.toLocaleString('en-US')}
              </span>
              <span className="text-[11px] font-arabic font-bold text-slate-300">عملة</span>
            </div>
          </div>

          {onQuitDesktop && (
            <button
              onClick={onQuitDesktop}
              className="min-h-[42px] px-3 rounded-xl bg-rose-950/75 border border-rose-400/40 hover:border-rose-300 text-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              title="إغلاق اللعبة"
            >
              <Power className="w-4 h-4" />
              <span className="hidden lg:inline">خروج</span>
            </button>
          )}
        </div>
      </div>

      {/* Split hero: retro-sunset poster on one side, title + chunky stacked buttons on the other */}
      <div className="w-full max-w-6xl mx-auto my-auto grid grid-cols-[1.1fr_1fr] gap-[clamp(10px,2.4dvw,36px)] items-center z-10 px-2 py-1">
        <div className="relative h-[clamp(190px,72dvh,520px)] rounded-[24px] overflow-hidden border border-[#22d3ee]/25 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
          style={{ background: 'linear-gradient(180deg,#05080d 0%,#0b1520 48%,#10202e 100%)' }}>
          <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full">
            <defs>
              <linearGradient id="mmSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a5f3fc"/><stop offset="1" stopColor="#0e7490"/></linearGradient>
              <clipPath id="mmSunClip"><circle cx="200" cy="150" r="78"/></clipPath>
              <linearGradient id="mmGrid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22d3ee" stopOpacity="0.05"/><stop offset="1" stopColor="#22d3ee" stopOpacity="0.22"/></linearGradient>
            </defs>
            <rect x="0" y="0" width="400" height="200" fill="url(#mmGrid)"/>
            {[0,1,2,3,4,5,6,7].map((i) => <line key={'v'+i} x1={i*57} y1="0" x2={i*57} y2="200" stroke="#22d3ee" strokeWidth="0.7" opacity="0.14"/>)}
            {[0,1,2,3].map((i) => <line key={'h'+i} x1="0" y1={i*50} x2="400" y2={i*50} stroke="#22d3ee" strokeWidth="0.7" opacity="0.12"/>)}
            <g clipPath="url(#mmSunClip)">
              <rect x="120" y="70" width="160" height="160" fill="url(#mmSun)" opacity="0.85"/>
              {[0,1,2,3,4,5].map((i) => <rect key={i} x="120" y={140 + i * 14} width="160" height={2 + i * 1.4} fill="#0b1520"/>)}
            </g>
            <path d="M0 175 L70 128 L120 165 L190 112 L260 168 L330 122 L400 170 L400 190 L0 190Z" fill="#101c28" stroke="#05080d" strokeWidth="3" strokeLinejoin="round"/>
            <rect x="0" y="188" width="400" height="112" fill="#0d1721" stroke="#05080d" strokeWidth="3"/>
            <path d="M120 300 L188 188 L212 188 L280 300Z" fill="#182430" stroke="#05080d" strokeWidth="3" strokeLinejoin="round"/>
            <path d="M120 300 L188 188 L196 188 L142 300Z" fill="#22d3ee"/>
            <path d="M280 300 L212 188 L204 188 L258 300Z" fill="#f43f5e"/>
            {[0,1,2,3].map((i) => <rect key={i} x={198} y={200 + i * 24} width={4} height={10 + i * 3} fill="#a5f3fc" opacity="0.8"/>)}
            <polygon points="40,188 56,140 72,188" fill="#0f766e" stroke="#05080d" strokeWidth="3" strokeLinejoin="round"/>
            <polygon points="330,188 350,128 370,188" fill="#0f766e" stroke="#05080d" strokeWidth="3" strokeLinejoin="round"/>
          </svg>
          <div className="absolute inset-x-0 bottom-[3%] flex items-end justify-center">
            <VehiclePreview vehicleId={selectedVehicleId} scale={0.8} className="h-[clamp(70px,27dvh,200px)] w-auto drop-shadow-[0_10px_0_rgba(18,6,46,0.55)]" />
          </div>
        </div>

        <div className="flex flex-col gap-[clamp(6px,1.6dvh,16px)] text-start">
          <div className="inline-flex self-start items-center px-3 py-0.5 rounded-full border-[3px] border-[#12062e] bg-[#35e0ff] text-[#12062e] font-racing font-black text-[clamp(0.55rem,1.6dvh,0.7rem)] tracking-[0.28em]">
            HEROES RACE
          </div>
          <h1 className="text-[clamp(2rem,10dvh,5rem)] font-display font-black leading-[1.05] ">
            <span className="text-white">سباق </span>
            <span className="text-[#ffd23f]">الأبطال</span>
          </h1>
          <p className="text-[clamp(0.66rem,2dvh,0.9rem)] font-bold text-[#ffd8f0]/90 leading-relaxed">
            ١٢ سيارة · ٦ بيئات · مضمار ٢٥ كم · سباق جماعي عبر QR
          </p>
          {onSelectSpecialMode && (
            <div className="flex flex-col gap-1">
              <span className="text-[clamp(0.6rem,1.7dvh,0.75rem)] font-bold text-slate-300">نمط السباق</span>
              <div className="grid grid-cols-4 gap-[clamp(4px,0.9dvw,8px)]">
                {MODE_ORDER.map((m) => (
                  <button
                    key={m}
                    onClick={() => onSelectSpecialMode(m)}
                    title={MODE_INFO[m].desc}
                    className={`min-h-[44px] px-1 py-1 rounded-xl border-2 font-bold text-[clamp(0.58rem,1.7dvh,0.75rem)] leading-tight cursor-pointer transition-all ${
                      specialMode === m
                        ? 'border-[#ffd23f] bg-[#ffd23f]/15 text-[#ffe58a] shadow-[0_0_14px_rgba(255,210,63,0.25)]'
                        : 'border-white/14 bg-[#2a1062]/90 text-slate-300 hover:border-white/35'
                    }`}
                  >
                    {MODE_INFO[m].label}
                  </button>
                ))}
              </div>
              <span className="text-[clamp(0.55rem,1.6dvh,0.7rem)] text-slate-400 leading-snug">
                {MODE_INFO[specialMode].desc}
              </span>
            </div>
          )}
          <button onClick={onStartGame} className={`${DESIGN_TOKENS.buttons.heroPlay} text-[clamp(1rem,3.2dvh,1.4rem)] !py-[clamp(10px,2.4dvh,20px)]`}>
            <Play className="w-5 h-5 fill-current" />
            <span>ابدأ السباق</span>
          </button>
          <div className="grid grid-cols-2 gap-[clamp(6px,1.2dvw,12px)]">
            {onOpenGarage && (
              <button onClick={onOpenGarage} className={`${DESIGN_TOKENS.buttons.secondary} text-[clamp(0.7rem,2dvh,0.9rem)]`}>
                <Wrench className="w-4 h-4 text-[#ffd23f] shrink-0" />
                <span>الجراج</span>
              </button>
            )}
            {onOpenRecords && (
              <button onClick={onOpenRecords} className={`${DESIGN_TOKENS.buttons.secondary} text-[clamp(0.7rem,2dvh,0.9rem)]`}>
                <Trophy className="w-4 h-4 text-[#ffd23f] shrink-0" />
                <span>إنجازاتي</span>
              </button>
            )}
            <button onClick={onOpenInstructions} className={`${DESIGN_TOKENS.buttons.secondary} text-[clamp(0.7rem,2dvh,0.9rem)]`}>
              <HelpCircle className="w-4 h-4 text-[#ffd23f] shrink-0" />
              <span>طريقة اللعب</span>
            </button>
            <button onClick={onOpenSettings} className={`${DESIGN_TOKENS.buttons.secondary} text-[clamp(0.7rem,2dvh,0.9rem)]`}>
              <Sliders className="w-4 h-4 text-[#ffd23f] shrink-0" />
              <span>{isPcUi ? 'الرسوميات' : 'الإعدادات'}</span>
            </button>
          </div>
        </div>
      </div>

        {isPcUi && (
          <div className="hidden sm:flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-300">
            {[
              [`${formatKeyCodeLabel(keyBindings.accelerate)}/${formatKeyCodeLabel(keyBindings.brake)} ⇅`, 'border-white/12'],
              [`${formatKeyCodeLabel(keyBindings.steerLeft)}/${formatKeyCodeLabel(keyBindings.steerRight)} ⇄`, 'border-white/12'],
              [`${formatKeyCodeLabel(keyBindings.fireWeapon)} سلاح`, 'border-[#35e0ff]/40 text-[#ffb3cb]'],
              [`${formatKeyCodeLabel(keyBindings.normalShield)}/${formatKeyCodeLabel(keyBindings.electricShield)} دروع`, 'border-cyan-400/35 text-cyan-200'],
              [`${formatKeyCodeLabel(keyBindings.turbo)} تيربو`, 'border-[#ffd23f]/40 text-[#ffe58a]'],
            ].map(([t, c]) => (
              <span key={t} className={`px-2 py-1 rounded-lg bg-[#2a1062]/90 border font-telemetry ${c}`} dir="ltr">
                {t}
              </span>
            ))}
          </div>
        )}

      <div className="h-0.5 shrink-0" />
    </div>
  );
};

