/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Wrench, Coins, Check, Gauge, Zap, Disc3, Palette } from 'lucide-react';
import { VehiclePreview } from './VehiclePreview';
import { VehicleDesignId, getVehicleById } from '../game/vehicles';
import { getTotalCoins, saveTotalCoins } from '../utils/storage';
import {
  PAINTS,
  getPaintId,
  setPaintId,
  getUpgrades,
  setUpgrades,
  upgradeCost,
  UPGRADES,
  UPGRADE_KEYS,
  MAX_UPGRADE,
  UpgradeKey,
} from '../game/extras';
import { ScreenShell } from '../ui/ScreenShell';
import { GlassCard, StatChip } from '../ui/GlassCard';
import { Reveal, useParallax } from '../ui/motion';

interface GarageV2Props {
  vehicleId: VehicleDesignId;
  onBack: () => void;
  onCoinsChanged: (coins: number) => void;
}

const UPGRADE_ICONS: Record<UpgradeKey, React.ReactNode> = {
  engine: <Zap className="h-3.5 w-3.5" />,
  grip: <Disc3 className="h-3.5 w-3.5" />,
  brakes: <Gauge className="h-3.5 w-3.5" />,
};

const ACCENT = '#22d3ee';

/**
 * Redesigned garage: floating glass hero for the car, paint swatches as chips,
 * and the maintenance cards rebuilt as staggered glass tiles.
 */
export const GarageV2: React.FC<GarageV2Props> = ({ vehicleId, onBack, onCoinsChanged }) => {
  const [coins, setCoins] = useState(() => getTotalCoins());
  const [paintId, setPaintIdState] = useState(() => getPaintId());
  const [upgrades, setUpgradesState] = useState(() => getUpgrades());
  const parallax = useParallax(14);

  const vehicle = getVehicleById(vehicleId);
  const activePaint = PAINTS.find((p) => p.id === paintId) || PAINTS[0];
  const totalLevel = UPGRADE_KEYS.reduce((sum, key) => sum + upgrades[key], 0);
  const maxLevel = UPGRADE_KEYS.length * MAX_UPGRADE;

  const pickPaint = (id: string) => {
    setPaintId(id);
    setPaintIdState(id);
  };

  const buyUpgrade = (key: UpgradeKey) => {
    const level = upgrades[key];
    if (level >= MAX_UPGRADE) return;
    const cost = upgradeCost(level);
    if (coins < cost) return;
    const next = { ...upgrades, [key]: level + 1 };
    const newBalance = saveTotalCoins(coins - cost);
    setUpgrades(next);
    setUpgradesState(next);
    setCoins(newBalance);
    onCoinsChanged(newBalance);
  };

  return (
    <ScreenShell
      screenKey="garage"
      eyebrow="GARAGE"
      title="الجراج"
      subtitle={`${vehicle.name} • ${vehicle.categoryLabel}`}
      onBack={onBack}
      right={
        <div
          dir="ltr"
          className="flex items-center gap-1.5 rounded-xl border border-[#22d3ee]/40 bg-[#0b1220]/80 px-2.5 py-1.5 backdrop-blur"
        >
          <Coins className="h-3.5 w-3.5 text-[#22d3ee]" />
          <span className="font-telemetry text-sm font-black tabular-nums text-[#67e8f9]">
            {coins.toLocaleString('en-US')}
          </span>
        </div>
      }
      footer={
        <div className="grid grid-cols-3 gap-2">
          <StatChip label="أقصى سرعة" value={`${vehicle.maxSpeed}`} accent="#22d3ee" ltr />
          <StatChip label="التقييم" value={`${vehicle.overallRating}`} accent="#a78bfa" ltr />
          <StatChip label="الترقيات" value={`${totalLevel}/${maxLevel}`} accent="#34d399" ltr />
        </div>
      }
    >
      <div className="flex flex-col gap-2.5">
        {/* Hero: floating car on a glass stage */}
        <Reveal index={0} y={22}>
          <GlassCard
            depth={3}
            accent={ACCENT}
            className="relative p-2.5"
            style={{ background: 'linear-gradient(155deg, rgba(20,29,42,0.9), rgba(8,13,20,0.97))' }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-70"
              style={{
                background: `radial-gradient(60% 90% at 50% 100%, ${activePaint.primary || ACCENT}33, transparent 70%)`,
                transform: `translate3d(${parallax.offset.x * 0.4}px, 0, 0)`,
                transition: 'transform 600ms cubic-bezier(0.22,1,0.36,1)',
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
                vehicleId={vehicleId}
                scale={1}
                className="h-[clamp(72px,17dvh,120px)] w-auto"
                teamColorHex={activePaint.primary || undefined}
                teamSecondaryHex={activePaint.secondary || undefined}
              />
            </div>
            <div className="relative mt-1 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-black text-white">
                <Palette className="h-3.5 w-3.5 text-[#22d3ee]" />
                {activePaint.name}
              </span>
              <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
                {vehicle.speedClassLabel}
              </span>
            </div>
          </GlassCard>
        </Reveal>

        {/* Paint chips */}
        <Reveal index={1} y={16}>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 scroll-pan-y">
            {PAINTS.map((p) => {
              const active = p.id === paintId;
              return (
                <button
                  key={p.id}
                  onClick={() => pickPaint(p.id)}
                  aria-label={p.name}
                  className="relative shrink-0 rounded-xl border px-2 py-1.5 transition-all"
                  style={{
                    borderColor: active ? ACCENT : 'rgba(255,255,255,0.10)',
                    background: active ? 'rgba(34,211,238,0.12)' : 'rgba(11,16,24,0.75)',
                    boxShadow: active ? `0 0 0 1px ${ACCENT}44, 0 10px 24px -18px ${ACCENT}` : 'none',
                  }}
                >
                  <span dir="ltr" className="flex items-center gap-1">
                    <span
                      className="h-4 w-4 rounded-full border border-black/50"
                      style={{ background: p.primary || '#1f2937' }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-black/50"
                      style={{ background: p.secondary || '#111827' }}
                    />
                  </span>
                  <span className="mt-0.5 block text-[9px] font-bold text-slate-200">{p.name}</span>
                  {active && <Check className="absolute right-1 top-1 h-3 w-3 text-[#22d3ee]" />}
                </button>
              );
            })}
          </div>
        </Reveal>

        {/* Maintenance cards */}
        <div className="flex items-center justify-between px-0.5">
          <span className="flex items-center gap-1.5 text-[11px] font-black text-[#22d3ee]">
            <Wrench className="h-3.5 w-3.5" />
            كروت الصيانة
          </span>
          <span className="text-[9px] font-bold text-slate-400">التطوير بيأثر على السباقات الفردية بس</span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {UPGRADE_KEYS.map((key, i) => {
            const level = upgrades[key];
            const maxed = level >= MAX_UPGRADE;
            const cost = upgradeCost(level);
            const affordable = coins >= cost;
            return (
              <Reveal key={key} index={2 + i} y={18}>
                <GlassCard depth={2} accent={maxed ? '#34d399' : ACCENT} selected={maxed} className="h-full p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[12px] font-black text-white">
                        <span className="text-[#22d3ee]">{UPGRADE_ICONS[key]}</span>
                        {UPGRADES[key].label}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-slate-300/85">
                        {UPGRADES[key].desc}
                      </p>
                      <p className="mt-1 text-[9px] font-black" style={{ color: maxed ? '#6ee7b7' : '#a5f3fc' }}>
                        {maxed ? 'أقصى مستوى — الأداء كامل' : `المستوى التالي: +${(((level + 1) / MAX_UPGRADE) * 100).toFixed(0)}%`}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-white/10 bg-black/30 px-1.5 py-0.5 font-telemetry text-[10px] font-black text-slate-200">
                      {level}/{MAX_UPGRADE}
                    </span>
                  </div>

                  <div className="mt-2 flex gap-1" dir="ltr">
                    {Array.from({ length: MAX_UPGRADE }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-1.5 flex-1 rounded-full transition-colors"
                        style={{
                          background:
                            idx < level
                              ? maxed
                                ? '#34d399'
                                : ACCENT
                              : 'rgba(255,255,255,0.13)',
                        }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => buyUpgrade(key)}
                    disabled={maxed || !affordable}
                    className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-black transition-all disabled:opacity-45"
                    style={{
                      borderColor: maxed ? '#34d39988' : `${ACCENT}88`,
                      background: maxed ? 'rgba(52,211,153,0.14)' : 'rgba(34,211,238,0.14)',
                      color: maxed ? '#6ee7b7' : '#a5f3fc',
                    }}
                  >
                    {maxed ? (
                      <span>مكتمل</span>
                    ) : (
                      <>
                        <Coins className="h-3 w-3" />
                        <span dir="ltr">{cost}</span>
                      </>
                    )}
                  </button>
                </GlassCard>
              </Reveal>
            );
          })}
        </div>

        <Reveal index={6} y={16}>
          <GlassCard depth={1} className="p-2.5">
            <p className="text-[9.5px] leading-relaxed text-slate-300/85">
              الترقيات والطلاء بيتطبقوا على سباقاتك الفردية بس، مش على سباقات الأونلاين — عشان العدالة بين اللاعبين.
            </p>
          </GlassCard>
        </Reveal>
      </div>
    </ScreenShell>
  );
};
