/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Play,
  HelpCircle,
  Volume2,
  VolumeX,
  Sliders,
  Wrench,
  Trophy,
  Coins,
  Timer,
  Crown,
  Zap,
  ChevronLeft,
  Target,
  Flame,
} from 'lucide-react';
import { VehiclePreview } from './VehiclePreview';
import { VehicleDesignId, getVehicleById } from '../game/vehicles';
import { PlatformTarget, UiProfile } from '../platform/platformConfig';
import { KeyBindings } from '../utils/settingsStorage';
import { SpecialMode, MODE_ORDER, MODE_RULES } from '../game/extras';
import { getRank, getDivision, nextDivision, divisionProgress, getContracts, claimContract } from '../game/progression';
import { GlassCard } from '../ui/GlassCard';
import { Reveal, useParallax } from '../ui/motion';

interface Props {
  totalCoins: number;
  playerName: string;
  onChangePlayerName?: (name: string) => void;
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

const ACCENT = '#22d3ee';

const MODE_ICON: Record<SpecialMode, React.ReactNode> = {
  NORMAL: <Trophy className="h-3.5 w-3.5" />,
  TIME_ATTACK: <Timer className="h-3.5 w-3.5" />,
  PRO: <Crown className="h-3.5 w-3.5" />,
  COIN_RUSH: <Coins className="h-3.5 w-3.5" />,
};

const MODE_TONE: Record<SpecialMode, string> = {
  NORMAL: '#22d3ee',
  TIME_ATTACK: '#a78bfa',
  PRO: '#fbbf24',
  COIN_RUSH: '#34d399',
};

/**
 * Main menu in the approved glass language: brand header, floating hero with the
 * selected car, the four race modes as glass cards, contracts, and one clear CTA.
 */
export const MainMenuV3: React.FC<Props> = ({
  totalCoins,
  playerName,
  unlockedVehicles,
  selectedVehicleId,
  onStartGame,
  onOpenInstructions,
  onOpenSettings,
  onOpenGarage,
  onOpenRecords,
  specialMode = 'NORMAL',
  onSelectSpecialMode,
  isMuted,
  onToggleMute,
}) => {
  const parallax = useParallax(16);
  const vehicle = getVehicleById(selectedVehicleId);
  const rank = getRank();
  const division = getDivision(rank.rating);
  const next = nextDivision(rank.rating);
  const progress = divisionProgress(rank.rating);
  const { items: contracts } = getContracts();
  const [claimed, setClaimed] = useState<Record<string, boolean>>({});

  return (
    <div
      dir="rtl"
      className="relative flex h-full w-full flex-col overflow-hidden px-3 pt-2.5 pb-2 sm:px-4"
      onPointerMove={parallax.onPointerMove}
      onPointerLeave={parallax.onPointerLeave}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 hr-bg-stage" />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-[-8%] h-[52vh] w-[52vh] rounded-full opacity-40 blur-3xl"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${ACCENT}44, transparent 66%)`,
          transform: `translate3d(${parallax.offset.x}px, ${parallax.offset.y}px, 0)`,
          transition: 'transform 600ms cubic-bezier(0.22,1,0.36,1)',
        }}
      />

      {/* Header */}
      <Reveal index={0} y={12} className="relative z-10 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={onOpenSettings} className="hr-icon-btn" aria-label="الإعدادات">
              <Sliders className="h-4 w-4" />
            </button>
            <button type="button" onClick={onOpenInstructions} className="hr-icon-btn" aria-label="طريقة اللعب">
              <HelpCircle className="h-4 w-4" />
            </button>
            <button type="button" onClick={onToggleMute} className="hr-icon-btn" aria-label="كتم الصوت">
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1 rounded-xl border border-[#22d3ee]/35 bg-[#0b1220]/80 px-2 py-1 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: division.color }} />
              <span className="text-[10px] font-black" style={{ color: division.color }}>
                {division.name}
              </span>
            </span>
            <span
              dir="ltr"
              className="flex items-center gap-1 rounded-xl border border-[#22d3ee]/35 bg-[#0b1220]/80 px-2 py-1 font-telemetry text-[12px] font-black tabular-nums text-[#67e8f9] backdrop-blur"
            >
              <Coins className="h-3 w-3" />
              {totalCoins.toLocaleString('en-US')}
            </span>
          </div>
        </div>
      </Reveal>

      {/* Hero */}
      <Reveal index={1} y={18} className="relative z-10 mt-2 flex min-h-[clamp(96px,20dvh,240px)] flex-1">
        <GlassCard depth={3} accent={ACCENT} className="relative flex h-full w-full flex-col justify-between p-3">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 opacity-70"
            style={{
              background: `radial-gradient(60% 90% at 50% 100%, ${vehicle.accentHex || ACCENT}30, transparent 72%)`,
            }}
          />
          <div className="relative flex min-h-0 flex-1 flex-col justify-between gap-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[9px] font-black tracking-[0.24em] text-[#67e8f9]">HEROES RACE</span>
                <h1 className="mt-0.5 text-[clamp(1.1rem,3.4dvh,1.7rem)] font-black leading-tight text-white">
                  سباق الأبطال
                </h1>
                <p className="mt-0.5 truncate text-[10px] text-slate-300/85">
                  {playerName} • {vehicle.name} • {vehicle.speedClassLabel}
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-lg border border-[#22d3ee]/30 bg-[#0b1220]/70 px-1.5 py-0.5 text-[9px] font-black text-[#67e8f9]">
                <Flame className="h-3 w-3 text-[#fbbf24]" />
                {rank.rating}
              </span>
            </div>

            <div
              className="flex min-h-0 flex-1 items-center justify-center py-1"
              style={{
                transform: `translate3d(${parallax.offset.x * 0.7}px, ${parallax.offset.y * 0.35}px, 0)`,
                transition: 'transform 500ms cubic-bezier(0.22,1,0.36,1)',
              }}
            >
              <VehiclePreview
                vehicleId={selectedVehicleId}
                scale={1}
                className="h-full max-h-[clamp(72px,22dvh,200px)] w-auto"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-[9px] font-black text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: division.color }} />
                {division.name}
              </span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.round(progress * 100)}%`, background: division.color }}
                />
              </span>
              <span className="text-[9px] font-bold text-slate-400">
                {next ? `للترقية: ${next.name}` : 'أعلى رتبة'}
              </span>
            </div>
          </div>
        </GlassCard>
      </Reveal>

      {/* Modes */}
      <div className="relative z-10 mt-2 grid shrink-0 grid-cols-2 gap-1.5 sm:grid-cols-4">
        {MODE_ORDER.map((mode, i) => {
          const rules = MODE_RULES[mode];
          const active = specialMode === mode;
          return (
            <Reveal key={mode} index={2 + i} y={14}>
              <GlassCard
                depth={2}
                accent={MODE_TONE[mode]}
                selected={active}
                onClick={() => onSelectSpecialMode?.(mode)}
                className="h-full p-2"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-[11px] font-black text-white">
                    <span style={{ color: MODE_TONE[mode] }}>{MODE_ICON[mode]}</span>
                    <span className="truncate">{rules.label}</span>
                  </span>
                  <span className="text-[8px] font-black tracking-widest" style={{ color: MODE_TONE[mode] }}>
                    {mode === 'NORMAL' ? 'RACE' : mode === 'TIME_ATTACK' ? 'TIME' : mode === 'PRO' ? 'PRO' : 'COINS'}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-300/80">{rules.desc}</p>
              </GlassCard>
            </Reveal>
          );
        })}
      </div>

      {/* Contracts */}
      {contracts.length > 0 && (
        <Reveal index={7} y={14} className="relative z-10 mt-2 shrink-0">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 hr-hide-scroll">
            {contracts.slice(0, 3).map((c) => {
              const done = c.progress >= c.target;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    if (!done || claimed[c.id]) return;
                    claimContract(c.id);
                    setClaimed((prev) => ({ ...prev, [c.id]: true }));
                  }}
                  className="shrink-0 rounded-xl border px-2 py-1.5 text-right transition-all"
                  style={{
                    borderColor: done ? '#34d39966' : 'rgba(255,255,255,0.10)',
                    background: done ? 'rgba(52,211,153,0.10)' : 'rgba(11,16,24,0.75)',
                  }}
                >
                  <span className="flex items-center gap-1 text-[9.5px] font-black text-white">
                    <Target className="h-3 w-3 text-[#22d3ee]" />
                    {c.title}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[8.5px] font-bold text-slate-400">
                    <span dir="ltr" className="font-telemetry">
                      {Math.min(c.progress, c.target)}/{c.target}
                    </span>
                    <span style={{ color: done ? '#6ee7b7' : '#67e8f9' }}>
                      {claimed[c.id] ? 'تم الاستلام' : done ? 'استلم' : `+${c.reward}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Reveal>
      )}

      {/* CTA */}
      <Reveal index={9} y={16} className="relative z-10 mt-auto shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onStartGame}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300/40 bg-gradient-to-b from-emerald-500 to-emerald-700 px-3 py-2.5 text-[13px] font-black text-white"
          >
            <Play className="h-4 w-4" />
            <span>ابدأ السباق</span>
          </button>
          {onOpenGarage && (
            <button type="button" onClick={onOpenGarage} className="hr-pill-btn flex items-center gap-1 rounded-xl px-2.5 py-2.5 text-[11px] font-black">
              <Wrench className="h-3.5 w-3.5" />
              <span>الجراج</span>
            </button>
          )}
          {onOpenRecords && (
            <button type="button" onClick={onOpenRecords} className="hr-pill-btn flex items-center gap-1 rounded-xl px-2.5 py-2.5 text-[11px] font-black">
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>سجلي</span>
            </button>
          )}
        </div>
      </Reveal>
    </div>
  );
};
