/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Volume2,
  VolumeX,
  Gauge,
  Zap,
  Pause,
  Play,
  Home,
  Eye,
  EyeOff,
  Shield,
  Sliders,
  Crosshair,
  Gamepad2,
  Keyboard,
} from 'lucide-react';
import { Car, ControlMode, MultiplayerMode, TeamColorOption } from '../types';
import { RouteBannerNotice, formatRaceTime } from '../game/raceEngine';
import { SpecialMode, getModeRules } from '../game/extras';
import { UiProfile } from '../platform/platformConfig';
import { DEFAULT_KEY_BINDINGS, KeyBindings, formatKeyCodeLabel } from '../utils/settingsStorage';
import { ActiveInputDevice } from '../input/pcInputManager';
import { getWeaponForVehicle } from '../game/weapons';

interface HUDProps {
  playerCar: Car;
  otherCars: Car[];
  playerRank: number;
  totalRacers: number;
  playerCoins: number;
  trackDistance: number;
  multiplayerMode?: MultiplayerMode;
  teamAColor?: TeamColorOption;
  teamBColor?: TeamColorOption;
  liveTeamScores?: { scoreA: number; scoreB: number } | null;
  routeBanner?: RouteBannerNotice | null;
  skillBoostTimer?: number;
  skillEvent?: 'drift' | 'overtake' | '';
  countdownRemaining: number;
  countdownLabel: string;
  controlMode: ControlMode;
  uiProfile?: UiProfile;
  showTouchControls?: boolean;
  keyBindings?: KeyBindings;
  activeInputDevice?: ActiveInputDevice;
  showPlayerNames: boolean;
  isPaused: boolean;
  isMultiplayer: boolean;
  mode?: SpecialMode;
  raceTime?: number;
  coinStreak?: number;
  bestTime?: number | null;
  onTogglePlayerNames: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onResumePause: () => void;
  onOpenSettings?: () => void;
  onExitToMenu: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  playerCar,
  otherCars,
  playerRank,
  totalRacers,
  playerCoins,
  trackDistance,
  multiplayerMode,
  teamAColor,
  teamBColor,
  liveTeamScores,
  routeBanner,
  skillBoostTimer = 0,
  skillEvent = '',
  countdownRemaining,
  countdownLabel,
  controlMode,
  uiProfile = 'mobile',
  showTouchControls = true,
  keyBindings = DEFAULT_KEY_BINDINGS,
  activeInputDevice = 'touch',
  showPlayerNames,
  isPaused,
  isMultiplayer,
  mode = 'NORMAL',
  raceTime = 0,
  coinStreak = 0,
  bestTime = null,
  onTogglePlayerNames,
  isMuted,
  onToggleMute,
  onOpenPause,
  onResumePause,
  onOpenSettings,
  onExitToMenu,
}) => {
  const speed = Math.round(playerCar.speed);
  const progressPercent = Math.min(100, Math.floor(playerCar.progress * 100));
  const distanceKm = (Math.min(trackDistance, playerCar.distance) / 1000).toFixed(1);
  const totalKm = (trackDistance / 1000).toFixed(0);
  const maxGaugeCap = Math.max(450, playerCar.maxSpeed * 1.15);
  const showPcTelemetryStrip = uiProfile === 'pc' && !showTouchControls;
  const turboCooldown = Math.ceil(playerCar.manualTurboCooldown ?? 0);
  const weaponSpec = getWeaponForVehicle(playerCar.vehicleId);
  const useGamepadHints = activeInputDevice === 'gamepad';

  const getRankStyle = (rank: number) => {
    if (rank === 1) return 'bg-[#ffd23f] text-[#1b0b44] border-[#ffe58a]/70';
    if (rank <= 3) return 'bg-slate-200 text-[#1b0b44] border-white/80';
    return 'bg-[#2a1062]/90 text-white border-white/15';
  };

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10">
      {/* A. UPPER LANDSCAPE STRIP (Slim height to preserve maximum forward road sightline) */}
      <div className="fixed top-0 inset-x-0 pt-safe px-safe z-20 pointer-events-none">
        <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Rank + Distance + Team Score Chip */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              dir="rtl"
              className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl border font-black text-[11px] sm:text-xs font-arabic shadow-lg flex items-center gap-1 sm:gap-1.5 backdrop-blur-md ${getRankStyle(
                playerRank
              )}`}
            >
              <span>
                {playerRank === 1 ? '🥇' : playerRank === 2 ? '🥈' : playerRank === 3 ? '🥉' : '🏎️'}
              </span>
              <span className="font-telemetry">
                {playerRank}/{totalRacers}
              </span>
              <span dir="ltr" className="text-[9.5px] sm:text-[10px] opacity-85 font-telemetry">
                {distanceKm}/{totalKm}km
              </span>
            </div>

            {multiplayerMode === 'TEAM' && liveTeamScores && teamAColor && teamBColor && (
              <div
                dir="ltr"
                className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl bg-[#2a1062]/90 border border-white/15 text-[10px] sm:text-[11px] font-telemetry font-bold flex items-center gap-1 sm:gap-1.5 shadow-lg backdrop-blur-md"
              >
                <span className="flex items-center gap-1" style={{ color: teamAColor.lightHex }}>
                  <span
                    className="inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full"
                    style={{ backgroundColor: teamAColor.primaryHex }}
                  />
                  {liveTeamScores.scoreA}
                </span>
                <span className="text-slate-500">:</span>
                <span className="flex items-center gap-1" style={{ color: teamBColor.lightHex }}>
                  {liveTeamScores.scoreB}
                  <span
                    className="inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full"
                    style={{ backgroundColor: teamBColor.primaryHex }}
                  />
                </span>
              </div>
            )}
          </div>

          {/* Right Side: Active Shields + Active Boost + Coins */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {playerCar.electricShieldTimer > 0 && (
              <div className="px-2 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-purple-950/90 border border-purple-400/65 text-purple-200 font-arabic font-black text-[10px] sm:text-[11px] flex items-center gap-1 animate-pulse shadow-lg">
                <Zap className="w-3 h-3 fill-current text-purple-300" />
                <span>كهربائي ({Math.ceil(playerCar.electricShieldTimer)}ث)</span>
              </div>
            )}

            {playerCar.shieldTimer > 0 && (
              <div className="px-2 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-cyan-950/90 border border-cyan-400/65 text-cyan-200 font-arabic font-black text-[10px] sm:text-[11px] flex items-center gap-1 animate-pulse shadow-lg">
                <Shield className="w-3 h-3 text-cyan-300" />
                <span>درع ({Math.ceil(playerCar.shieldTimer)}ث)</span>
              </div>
            )}

            {skillBoostTimer > 0 && (
              <div className="px-2 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-fuchsia-950/90 border border-fuchsia-400/65 text-fuchsia-200 font-arabic font-black text-[10px] sm:text-[11px] flex items-center gap-1 animate-pulse shadow-lg">
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current text-fuchsia-300" />
                <span>
                  {skillEvent === 'drift' ? 'تيربو دريفت!' : skillEvent === 'overtake' ? 'تجاوز نظيف!' : 'تيربو مهارة!'} ({skillBoostTimer.toFixed(1)}ث)
                </span>
              </div>
            )}

            {playerCar.boostTimer > 0 ? (
              <div className="px-2 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-cyan-950/90 border border-cyan-400/60 text-cyan-200 font-arabic font-black text-[10px] sm:text-[11px] flex items-center gap-1 animate-pulse shadow-lg">
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current text-[#ffd23f]" />
                <span>
                  تيربو ×{playerCar.boostLevel} ({Math.ceil(playerCar.boostTimer)}ث)
                </span>
              </div>
            ) : playerCar.fuelBoostTimer > 0 ? (
              <div className="px-2 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-amber-950/90 border border-amber-400/60 text-amber-200 font-arabic font-black text-[10px] sm:text-[11px] shadow-lg">
                ⛽ وقود نشط
              </div>
            ) : null}

            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl bg-[#2a1062]/90 border border-[#ffd23f]/40 flex items-center gap-1 sm:gap-1.5 shadow-lg backdrop-blur-md">
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#ffd23f] text-[#1b0b44] font-black text-[9px] sm:text-[10px]">
                $
              </span>
              <span className="font-telemetry text-[11px] sm:text-xs font-extrabold text-[#ffd23f]">
                {playerCoins}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mode telemetry: time attack clock / coin rush combo / pro badge */}
      {(() => {
        const rules = getModeRules(mode);
        if (rules.hud === 'STANDARD') return null;
        const delta = bestTime !== null ? raceTime - bestTime : null;
        const ahead = delta !== null && delta <= 0;
        return (
          <div className="fixed top-[clamp(34px,8.4dvh,48px)] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
            <div
              dir="rtl"
              className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#0a0f18]/85 border border-[#22d3ee]/45 shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              <span className="px-1.5 py-0.5 rounded-md bg-[#22d3ee]/15 border border-[#22d3ee]/40 text-[#67e8f9] font-telemetry text-[10px] font-black tracking-widest">
                {rules.short}
              </span>
              {rules.timer && (
                <span dir="ltr" className="font-telemetry text-[clamp(0.95rem,2.6dvh,1.25rem)] font-black text-white tabular-nums">
                  {formatRaceTime(raceTime)}
                </span>
              )}
              {rules.timer && bestTime !== null && (
                <span
                  dir="ltr"
                  className={`font-telemetry text-[11px] font-black tabular-nums ${
                    ahead ? 'text-[#34d399]' : 'text-[#fb7185]'
                  }`}
                >
                  {delta !== null && delta <= 0 ? '−' : '+'}
                  {Math.abs(delta ?? 0).toFixed(2)}
                </span>
              )}
              {rules.timer && bestTime === null && (
                <span className="text-[10px] font-bold text-slate-400">أول محاولة</span>
              )}
              {rules.hud === 'COINS' && (
                <span className="flex items-center gap-1 text-[11px] font-black text-[#ffd23f]">
                  <span className="text-[#fbbf24]">×{1 + Math.min(4, Math.floor(coinStreak / 2))}</span>
                  <span className="text-slate-400 font-bold">كومبو {coinStreak}</span>
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* Post-Commit Branching Route Banner (never displayed prior to route selection) */}
      {routeBanner && (
        <div className="fixed top-[clamp(40px,9.5dvh,54px)] left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3">
          <div
            dir="rtl"
            className={`px-3.5 py-1 rounded-xl border font-arabic font-black text-[11px] sm:text-xs shadow-xl backdrop-blur-md whitespace-nowrap ${
              routeBanner.tone === 'shortcut'
                ? 'bg-emerald-950/92 border-emerald-400/70 text-emerald-200'
                : routeBanner.tone === 'balanced'
                ? 'bg-sky-950/92 border-sky-400/70 text-sky-200'
                : routeBanner.tone === 'long'
                ? 'bg-amber-950/92 border-amber-400/70 text-amber-200'
                : 'bg-rose-950/95 border-rose-400/80 text-rose-100'
            }`}
          >
            {routeBanner.text}
          </div>
        </div>
      )}

      {/* RIGHT EDGE: Sound + Nameplate Toggle (positioned strictly above right side mirror & combat cluster) */}
      <div
        dir="ltr"
        className="fixed right-[max(8px,env(safe-area-inset-right))] top-[clamp(38px,9dvh,48px)] z-20 flex flex-col items-center gap-1.5 pointer-events-auto"
      >
        <button
          onClick={onToggleMute}
          className="w-[var(--hud-edge-btn)] h-[var(--hud-edge-btn)] min-w-[44px] min-h-[44px] rounded-xl bg-[#2a1062]/92 border border-[#ffd23f]/30 flex items-center justify-center text-slate-200 hover:border-[#ffd23f]/65 active:scale-95 transition-transform cursor-pointer shadow-lg backdrop-blur-md"
          aria-label={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
          title={isMuted ? 'تفعيل الصوت' : 'كتم الصوت'}
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-400" />
          )}
        </button>

        <button
          onClick={onTogglePlayerNames}
          className={`w-[var(--hud-edge-btn)] h-[var(--hud-edge-btn)] min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center active:scale-95 transition-transform cursor-pointer shadow-lg backdrop-blur-md ${
            showPlayerNames
              ? 'bg-[#2a1062]/92 border-emerald-400/50 text-emerald-300'
              : 'bg-[#2a1062]/92 border-white/15 text-slate-400'
          }`}
          aria-label={showPlayerNames ? 'إخفاء أسماء اللاعبين' : 'إظهار أسماء اللاعبين'}
          title={showPlayerNames ? 'إخفاء الأسماء' : 'إظهار الأسماء'}
        >
          {showPlayerNames ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </button>
      </div>

      {/* LEFT EDGE: Compact Pause / Options Button (strictly above left side mirror & steering wheel) */}
      <div
        dir="ltr"
        className="fixed left-[max(8px,env(safe-area-inset-left))] top-[clamp(38px,9dvh,48px)] z-20 pointer-events-auto"
      >
        <button
          onClick={onOpenPause}
          className="w-[var(--hud-edge-btn)] h-[var(--hud-edge-btn)] min-w-[44px] min-h-[44px] rounded-xl bg-[#2a1062]/92 border border-[#ffd23f]/30 text-slate-200 hover:border-[#ffd23f]/70 flex items-center justify-center active:scale-95 cursor-pointer shadow-lg backdrop-blur-md"
          aria-label="إيقاف مؤقت وخيارات"
          title="القائمة والخيارات"
        >
          <Pause className="w-4 h-4 text-[#ffd23f]" />
        </button>
      </div>

      {/* Synchronized 5 -> 4 -> 3 -> 2 -> 1 -> GO! Countdown Banner */}
      {countdownRemaining > 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
          <div
            key={countdownLabel}
            className={`px-[clamp(24px,6dvw,44px)] py-[clamp(10px,3dvh,18px)] rounded-2xl bg-[#2a1062]/92 border-2 text-[clamp(2.2rem,13dvh,3.75rem)] font-black font-arabic shadow-2xl backdrop-blur-md transition-transform ${
              countdownRemaining === 1
                ? 'border-emerald-400 text-emerald-400 scale-110'
                : 'border-[#ffd23f] text-[#ffd23f]'
            }`}
          >
            {countdownLabel}
          </div>
        </div>
      )}

      {/* Landscape Pause / Quick Settings Modal */}
      {isPaused && (
        <div className="fixed inset-0 z-40 bg-[#05070b]/82 backdrop-blur-md flex items-center justify-center p-3 pointer-events-auto">
          <div className="w-full max-w-md max-h-[90dvh] scroll-pan-y moto-surface border border-white/15 rounded-2xl sm:rounded-3xl p-4 flex flex-col gap-3 text-right">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-base sm:text-lg font-black text-white">خيارات السباق</h3>
              <span className="text-[11px] font-bold text-slate-400">
                {isMultiplayer ? 'السباق مستمر لباقي اللاعبين' : 'متوقف مؤقتاً'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs">
              {onOpenSettings && (
                <button
                  onClick={onOpenSettings}
                  className="min-h-[44px] px-3 rounded-xl bg-[#2a1062] border border-sky-400/35 hover:border-sky-400 text-sky-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sliders className="w-4 h-4 text-sky-400" />
                  <span>إعدادات الرسوميات والتحكم</span>
                </button>
              )}

              <button
                onClick={onTogglePlayerNames}
                className="min-h-[44px] px-3 rounded-xl bg-[#2a1062] border border-[#ffd23f]/25 hover:border-[#ffd23f]/55 text-emerald-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {showPlayerNames ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span>{showPlayerNames ? 'إخفاء أسماء المتسابقين' : 'إظهار أسماء المتسابقين'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={onResumePause}
                className="min-h-[46px] px-4 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 border border-emerald-300/40 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>متابعة السباق</span>
              </button>

              <button
                onClick={onExitToMenu}
                className="min-h-[46px] px-4 rounded-xl bg-rose-950/80 border border-rose-400/40 text-rose-100 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>القائمة الرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM HUD: Speedometer + Repositioned Main Race Progress Bar (Standard Mode Center / One-Handed Bottom-Left) */}
      {true ? (
        <div
          dir="ltr"
          className="fixed left-1/2 -translate-x-1/2 bottom-0.5 z-20 pointer-events-none flex flex-col items-center gap-1 pb-safe"
        >
          {/* Compact Digital Speedometer */}
          <div className="flex flex-col items-center">
            <div className="rounded-xl border border-white/12 bg-[#2a1062]/90 px-3 py-0.5 shadow-xl flex items-center gap-1.5 backdrop-blur-md">
              <Gauge
                className={`w-3.5 h-3.5 ${
                  playerCar.boostTimer > 0 ? 'text-cyan-400 animate-pulse' : 'text-emerald-400'
                }`}
              />
              <span
                className={`text-[clamp(0.95rem,4.6dvh,1.35rem)] leading-tight font-extrabold font-telemetry ${
                  playerCar.boostTimer > 0
                    ? 'text-cyan-300'
                    : speed > playerCar.maxSpeed * 0.94
                    ? 'text-[#ffd23f]'
                    : 'text-emerald-400'
                }`}
              >
                {speed}
              </span>
              <span className="text-[10px] font-racing font-bold text-slate-400">km/h</span>
            </div>

            <div className="w-[clamp(96px,20dvw,138px)] h-1.5 bg-[#1b0b44] border border-white/10 rounded-full mt-0.5 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  playerCar.boostLevel >= 3
                    ? 'bg-rose-500'
                    : playerCar.boostLevel === 2
                    ? 'bg-[#ffd23f]'
                    : playerCar.boostTimer > 0
                    ? 'bg-cyan-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.min(100, (speed / maxGaugeCap) * 100)}%` }}
              />
            </div>
          </div>

          {/* Bottom Start-to-Finish Race Progress Bar */}
          <div
            aria-label="شريط تقدم السباق"
            className="w-[clamp(164px,31dvw,290px)] bg-[#2a1062]/90 border border-white/14 rounded-xl px-2 py-0.5 sm:px-2.5 sm:py-1 shadow-xl backdrop-blur-md"
          >
            <div dir="ltr" className="flex items-center gap-1.5">
              <span className="text-[8.5px] sm:text-[9.5px] font-racing font-bold text-emerald-300 shrink-0 compact-hide-sub">
                START
              </span>

              <div className="relative flex-1 h-2 bg-[#1b0b44] rounded-full border border-white/10 flex items-center px-1">
                <div className="absolute inset-x-1.5 h-px border-b border-dashed border-slate-600" />
                {otherCars.map((car) => (
                  <div
                    key={car.id}
                    className="absolute transition-all duration-75"
                    style={{ left: `${car.progress * 94}%`, top: '1px' }}
                  >
                    <div
                      className="w-1.5 h-1.5 border border-black/80 rounded-full opacity-90"
                      style={{ backgroundColor: car.teamColorHex || car.colorHex }}
                    />
                  </div>
                ))}
                <div
                  className="absolute transition-all duration-75 z-10"
                  style={{ left: `${playerCar.progress * 94}%`, top: '-2px' }}
                >
                  <div
                    className="w-2.5 h-2.5 border border-white rounded-sm shadow flex items-center justify-center text-[6px] text-white font-bold"
                    style={{ backgroundColor: playerCar.teamColorHex || playerCar.colorHex }}
                  >
                    ★
                  </div>
                </div>
              </div>

              <span className="text-[9.5px] sm:text-[10.5px] font-telemetry font-bold text-[#ffd23f] shrink-0">
                {progressPercent}%
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          dir="ltr"
          className="fixed bottom-1.5 left-[max(8px,env(safe-area-inset-left))] z-20 pointer-events-none pb-safe"
        >
          <div
            aria-label="شريط تقدم السباق"
            className="w-[clamp(132px,26dvw,220px)] bg-[#2a1062]/90 border border-white/14 rounded-xl px-2 py-1 shadow-xl backdrop-blur-md"
          >
            <div className="flex items-center justify-between text-[8.5px] font-racing font-bold mb-0.5">
              <span className="text-emerald-300">START</span>
              <span className="font-telemetry text-[#ffd23f]">{progressPercent}%</span>
            </div>
            <div className="relative h-2 bg-[#1b0b44] rounded-full border border-white/10 flex items-center px-1">
              <div className="absolute inset-x-1.5 h-px border-b border-dashed border-slate-600" />
              {otherCars.map((car) => (
                <div
                  key={car.id}
                  className="absolute transition-all duration-75"
                  style={{ left: `${car.progress * 93}%`, top: '1px' }}
                >
                  <div
                    className="w-1.5 h-1.5 border border-black/80 rounded-full opacity-90"
                    style={{ backgroundColor: car.teamColorHex || car.colorHex }}
                  />
                </div>
              ))}
              <div
                className="absolute transition-all duration-75 z-10"
                style={{ left: `${playerCar.progress * 93}%`, top: '-2px' }}
              >
                <div
                  className="w-2.5 h-2.5 border border-white rounded-sm shadow flex items-center justify-center text-[6px] text-white font-bold"
                  style={{ backgroundColor: playerCar.teamColorHex || playerCar.colorHex }}
                >
                  ★
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PC TELEMETRY & KEYBIND ACTION STRIPS (Edge-anchored; keeps center road clear) */}
      {showPcTelemetryStrip && (
        <>
          <div
            dir="rtl"
            className="fixed bottom-3 left-3 z-20 pointer-events-none flex items-center gap-2"
          >
            <div className="px-3 py-2 rounded-2xl bg-[#2a1062]/88 border border-amber-400/40 backdrop-blur-md shadow-xl flex items-center gap-2.5">
              <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="leading-tight">
                <div className="text-[11px] font-black text-white">{weaponSpec.arabicName}</div>
                <div dir="ltr" className="font-telemetry text-xs font-bold text-amber-300">
                  {playerCar.ammo}/{playerCar.maxAmmo}
                </div>
              </div>
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-lg bg-[#34177a] border border-white/15 font-telemetry text-[10px] font-bold text-slate-200"
              >
                {useGamepadHints ? 'A/X' : formatKeyCodeLabel(keyBindings.fireWeapon)}
              </span>
            </div>

            <div className="px-2.5 py-2 rounded-2xl bg-[#2a1062]/88 border border-cyan-400/40 backdrop-blur-md shadow-xl flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-300 shrink-0" />
              <span dir="ltr" className="font-telemetry text-xs font-bold text-cyan-200">
                ×{playerCar.shieldCharges}
              </span>
              <span
                dir="ltr"
                className="px-1.5 py-0.5 rounded-md bg-[#34177a] border border-white/15 font-telemetry text-[10px] font-bold text-slate-200"
              >
                {useGamepadHints ? 'LB' : formatKeyCodeLabel(keyBindings.normalShield)}
              </span>
            </div>

            <div className="px-2.5 py-2 rounded-2xl bg-[#2a1062]/88 border border-purple-400/40 backdrop-blur-md shadow-xl flex items-center gap-2">
              <Zap className="w-4 h-4 text-purple-300 shrink-0" />
              <span dir="ltr" className="font-telemetry text-xs font-bold text-purple-200">
                ×{playerCar.electricShieldCharges}
              </span>
              <span
                dir="ltr"
                className="px-1.5 py-0.5 rounded-md bg-[#34177a] border border-white/15 font-telemetry text-[10px] font-bold text-slate-200"
              >
                {useGamepadHints ? 'RB' : formatKeyCodeLabel(keyBindings.electricShield)}
              </span>
            </div>
          </div>

          <div
            dir="rtl"
            className="fixed bottom-3 right-3 z-20 pointer-events-none flex items-center gap-2"
          >
            <div
              className={`px-3 py-2 rounded-2xl backdrop-blur-md shadow-xl border flex items-center gap-2.5 ${
                playerCar.boostTimer > 0
                  ? 'bg-cyan-950/88 border-cyan-400 text-cyan-100'
                  : turboCooldown <= 0
                  ? 'bg-[#2a1062]/88 border-[#ffd23f]/60 text-white'
                  : 'bg-[#2a1062]/80 border-white/12 text-slate-400'
              }`}
            >
              <Zap
                className={`w-4 h-4 shrink-0 ${
                  turboCooldown <= 0 || playerCar.boostTimer > 0 ? 'text-[#ffd23f]' : 'text-slate-500'
                }`}
              />
              <div className="leading-tight">
                <div className="text-[11px] font-black">تيربو Overdrive</div>
                <div className="font-telemetry text-[11px] font-bold text-[#ffd23f]">
                  {playerCar.boostTimer > 0
                    ? 'نشط الآن'
                    : turboCooldown <= 0
                    ? 'جاهز'
                    : `${turboCooldown}s`}
                </div>
              </div>
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-lg bg-[#34177a] border border-white/15 font-telemetry text-[10px] font-bold text-slate-200"
              >
                {useGamepadHints ? 'Y/B' : formatKeyCodeLabel(keyBindings.turbo)}
              </span>
            </div>

            <div className="px-2.5 py-2 rounded-2xl bg-[#2a1062]/88 border border-white/15 backdrop-blur-md shadow-xl flex items-center gap-1.5 text-[11px] text-slate-200">
              {useGamepadHints ? (
                <Gamepad2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Keyboard className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <span dir="ltr" className="font-telemetry font-bold">
                {useGamepadHints ? 'GAMEPAD' : formatKeyCodeLabel(keyBindings.pause)}
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

