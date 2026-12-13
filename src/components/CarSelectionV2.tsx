/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Lock, LockOpen, Coins, Crosshair, Gauge, Star, Play } from 'lucide-react';
import { VEHICLES, VehicleDesignId } from '../game/vehicles';
import { getWeaponForVehicle } from '../game/weapons';
import { getVehicleUnlockCost } from '../utils/storage';
import { VehiclePreview } from './VehiclePreview';
import { UiProfile } from '../platform/platformConfig';
import { ScreenShell } from '../ui/ScreenShell';
import { GlassCard, StatChip } from '../ui/GlassCard';
import { Reveal, useParallax } from '../ui/motion';

interface CarSelectionV2Props {
  selectedVehicleId: VehicleDesignId;
  unlockedVehicles: VehicleDesignId[];
  totalCoins: number;
  uiProfile?: UiProfile;
  onSelect: (vehicleId: VehicleDesignId) => void;
  onUnlockVehicle: (vehicleId: VehicleDesignId) => void;
  onConfirmAndStart: (vehicleId: VehicleDesignId) => void;
  onBack: () => void;
}

const ACCENT = '#22d3ee';

/**
 * Redesigned car picker: one floating hero card for the active car, and the
 * garage list rebuilt as a horizontal strip of glass cards with lock states.
 */
export const CarSelectionV2: React.FC<CarSelectionV2Props> = ({
  selectedVehicleId,
  unlockedVehicles,
  totalCoins,
  onSelect,
  onUnlockVehicle,
  onConfirmAndStart,
  onBack,
}) => {
  const activeSpec = VEHICLES.find((v) => v.id === selectedVehicleId) || VEHICLES[0];
  const weapon = getWeaponForVehicle(activeSpec.id);
  const isUnlocked = unlockedVehicles.includes(activeSpec.id);
  const unlockCost = getVehicleUnlockCost(activeSpec.id);
  const canAfford = totalCoins >= unlockCost;
  const parallax = useParallax(12);

  return (
    <ScreenShell
      screenKey="car-select"
      eyebrow="GARAGE"
      title="اختر سيارتك"
      subtitle={`${unlockedVehicles.length}/${VEHICLES.length} سيارة مفتوحة`}
      onBack={onBack}
      right={
        <div
          dir="ltr"
          className="flex items-center gap-1.5 rounded-xl border border-[#22d3ee]/40 bg-[#0b1220]/80 px-2.5 py-1.5 backdrop-blur"
        >
          <Coins className="h-3.5 w-3.5 text-[#22d3ee]" />
          <span className="font-telemetry text-sm font-black tabular-nums text-[#67e8f9]">
            {totalCoins.toLocaleString('en-US')}
          </span>
        </div>
      }
      footer={
        <div className="flex items-center gap-2">
          {!isUnlocked ? (
            <button
              type="button"
              onClick={() => onUnlockVehicle(activeSpec.id)}
              disabled={!canAfford}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#22d3ee]/60 bg-[#22d3ee]/15 px-3 py-2 text-[12px] font-black text-[#a5f3fc] disabled:opacity-45"
            >
              <LockOpen className="h-4 w-4" />
              <span>افتحها</span>
              <span dir="ltr" className="font-telemetry">{unlockCost}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onConfirmAndStart(activeSpec.id)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300/40 bg-gradient-to-b from-emerald-500 to-emerald-700 px-3 py-2 text-[12px] font-black text-white"
            >
              <Play className="h-4 w-4" />
              <span>ابدأ السباق</span>
            </button>
          )}
          <div className="grid flex-1 grid-cols-3 gap-1.5">
            <StatChip label="السرعة" value={`${activeSpec.maxSpeed}`} accent="#22d3ee" ltr />
            <StatChip label="التقييم" value={`${activeSpec.overallRating}`} accent="#a78bfa" ltr />
            <StatChip label="المستوى" value={`${activeSpec.tier}`} accent="#34d399" ltr />
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-2.5">
        {/* Hero for the active car */}
        <Reveal index={0} y={20}>
          <GlassCard depth={3} accent={ACCENT} className="relative p-2.5">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 opacity-60"
              style={{
                background: `radial-gradient(60% 90% at 50% 100%, ${activeSpec.accentHex || ACCENT}33, transparent 70%)`,
              }}
            />
            <div
              className="relative flex items-center justify-center"
              onPointerMove={parallax.onPointerMove}
              onPointerLeave={parallax.onPointerLeave}
              style={{
                transform: `translate3d(${parallax.offset.x * 0.6}px, ${parallax.offset.y * 0.3}px, 0)`,
                transition: 'transform 500ms cubic-bezier(0.22,1,0.36,1)',
              }}
            >
              <VehiclePreview
                vehicleId={activeSpec.id}
                scale={1}
                className="h-[clamp(110px,28dvh,190px)] w-auto"
              />
            </div>
            <div className="relative mt-1 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-md border border-white/12 bg-white/5 px-1.5 py-0.5 font-telemetry text-[10px] font-black text-slate-200">
                    {activeSpec.number}
                  </span>
                  <span className="truncate text-[13px] font-black text-white">{activeSpec.name}</span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[9.5px] text-slate-300/80">{activeSpec.tagline}</p>
              </div>
              <div className="shrink-0 text-left">
                <span className="block text-[9px] font-bold text-slate-400">السلاح</span>
                <span className="flex items-center gap-1 text-[10px] font-black text-[#67e8f9]">
                  <Crosshair className="h-3 w-3" />
                  {weapon.arabicName}
                </span>
              </div>
            </div>
          </GlassCard>
        </Reveal>

        {/* Car strip */}
        <div className="flex items-center justify-between px-0.5">
          <span className="flex items-center gap-1.5 text-[11px] font-black text-[#22d3ee]">
            <Star className="h-3.5 w-3.5" />
            كل العربيات
          </span>
          <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400">
            <Gauge className="h-3 w-3" />
            اضغط على عربية لاختيارها
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1 scroll-pan-y hr-hide-scroll">
          {VEHICLES.map((car, i) => {
            const unlocked = unlockedVehicles.includes(car.id);
            const active = car.id === activeSpec.id;
            return (
              <Reveal key={car.id} index={1 + i} y={14} className="shrink-0">
                <GlassCard
                  depth={2}
                  accent={ACCENT}
                  selected={active}
                  className="w-[112px] p-1.5"
                  onClick={() => onSelect(car.id)}
                >
                  <div className="relative flex h-[62px] items-center justify-center">
                    <VehiclePreview vehicleId={car.id} scale={0.5} className="h-[58px] w-auto" />
                    {!unlocked && (
                      <span className="absolute right-0 top-0 rounded-md bg-black/70 p-0.5">
                        <Lock className="h-3 w-3 text-slate-300" />
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-center">
                    <span className="block truncate text-[10px] font-black leading-tight text-white">
                      {car.name}
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/30 px-1 py-0.5">
                      <span className="font-telemetry text-[9px] font-black text-[#67e8f9]">
                        {car.overallRating}
                      </span>
                      <span className="text-[8px] font-bold text-slate-400">OVR</span>
                    </span>
                  </div>
                  <div className="mt-1 flex gap-0.5" dir="ltr">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-1 flex-1 rounded-full"
                        style={{
                          background:
                            idx < Math.round((car.overallRating - 60) / 8)
                              ? active
                                ? ACCENT
                                : 'rgba(34,211,238,0.55)'
                              : 'rgba(255,255,255,0.12)',
                        }}
                      />
                    ))}
                  </div>
                </GlassCard>
              </Reveal>
            );
          })}
        </div>

        <Reveal index={13} y={16}>
          <GlassCard depth={1} className="p-2.5">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 text-[#22d3ee]">
                <Crosshair className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-black text-white">
                  {weapon.arabicName}
                  <span className="mr-1.5 rounded-md border border-white/10 bg-white/5 px-1 py-0.5 text-[8px] font-bold text-slate-300">
                    {weapon.categoryLabel}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-relaxed text-slate-300/85">
                  {weapon.shortDesc}
                </p>
              </div>
            </div>
          </GlassCard>
        </Reveal>
      </div>
    </ScreenShell>
  );
};
