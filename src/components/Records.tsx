/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowRight, Trophy, Target, Timer, Coins } from 'lucide-react';
import { DESIGN_TOKENS } from '../ui/designTokens';
import { addCoinsToBalance } from '../utils/storage';
import {
  getStats,
  MISSIONS,
  getClaimed,
  claimMission,
  getBestTime,
} from '../game/extras';

interface RecordsProps {
  onBack: () => void;
  onCoinsChanged: (coins: number) => void;
}

const ENV_LABELS: { id: string; name: string }[] = [
  { id: 'FOREST', name: 'الغابة الخضراء' },
  { id: 'FROZEN', name: 'البيئة الجليدية' },
  { id: 'DESERT', name: 'البيئة الصحراوية' },
  { id: 'CITY', name: 'مدينة النيون' },
  { id: 'VOLCANO', name: 'البركان' },
  { id: 'COAST', name: 'الساحل' },
];

const formatTime = (t: number): string => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const arNum = (n: number): string => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);

export const Records: React.FC<RecordsProps> = ({ onBack, onCoinsChanged }) => {
  const [stats] = useState(() => getStats());
  const [claimed, setClaimed] = useState<string[]>(() => getClaimed());

  const claim = (id: string) => {
    const reward = claimMission(id);
    if (reward > 0) {
      const balance = addCoinsToBalance(reward);
      onCoinsChanged(balance);
      setClaimed(getClaimed());
    }
  };

  const statItems: { label: string; value: number }[] = [
    { label: 'سباقات', value: stats.races },
    { label: 'انتصارات', value: stats.wins },
    { label: 'منصات تتويج', value: stats.podiums },
    { label: 'تجاوزات', value: stats.overtakes },
    { label: 'تيربو دريفت', value: stats.driftTurbos },
    { label: 'انطلاقات مثالية', value: stats.perfectStarts },
  ];

  return (
    <div className={`${DESIGN_TOKENS.screen.shell} items-center`}>
      <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-2 z-10 shrink-0">
        <button onClick={onBack} className={DESIGN_TOKENS.buttons.back}>
          <ArrowRight className="w-4 h-4" />
          <span>رجوع</span>
        </button>
        <h2 className="text-[clamp(1.1rem,4dvh,1.6rem)] font-display font-black text-white [text-shadow:0_3px_0_#12062e]">
          إنجازاتي
        </h2>
        <span className="w-[86px]" />
      </div>

      <div className="w-full max-w-4xl mx-auto mt-[clamp(8px,2dvh,20px)] flex flex-col gap-[clamp(8px,2dvh,18px)] z-10 pb-4">
        {/* Stats */}
        <div className={`${DESIGN_TOKENS.cards.surface} p-[clamp(10px,2dvh,18px)]`}>
          <div className="flex items-center gap-1.5 text-[#ffd23f] font-black text-[clamp(0.85rem,2.4dvh,1.05rem)] mb-2">
            <Trophy className="w-4 h-4" />
            <span>إحصائياتي</span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {statItems.map((it) => (
              <div key={it.label} className="rounded-xl bg-black/25 border border-white/12 py-2 px-1 flex flex-col items-center gap-0.5">
                <span className="font-telemetry font-black text-[clamp(0.95rem,3dvh,1.3rem)] text-white tabular-nums">
                  {it.value.toLocaleString('en-US')}
                </span>
                <span className="text-[10px] font-bold text-slate-300">{it.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Best times */}
        <div className={`${DESIGN_TOKENS.cards.surface} p-[clamp(10px,2dvh,18px)]`}>
          <div className="flex items-center gap-1.5 text-[#ffd23f] font-black text-[clamp(0.85rem,2.4dvh,1.05rem)] mb-2">
            <Timer className="w-4 h-4" />
            <span>أفضل أوقاتي</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {ENV_LABELS.map((env) => {
              const best = getBestTime(env.id);
              return (
                <div key={env.id} className="rounded-xl bg-black/25 border border-white/12 py-2 px-3 flex items-center justify-between gap-2">
                  <span className="text-[clamp(0.7rem,2dvh,0.85rem)] font-bold text-slate-200">{env.name}</span>
                  <span dir="ltr" className="font-telemetry font-black text-[clamp(0.85rem,2.4dvh,1.05rem)] text-emerald-300 tabular-nums">
                    {best !== null ? formatTime(best) : '--:--'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Missions */}
        <div className={`${DESIGN_TOKENS.cards.surface} p-[clamp(10px,2dvh,18px)]`}>
          <div className="flex items-center gap-1.5 text-[#ffd23f] font-black text-[clamp(0.85rem,2.4dvh,1.05rem)] mb-2">
            <Target className="w-4 h-4" />
            <span>المهمات</span>
          </div>
          <div className="flex flex-col gap-2">
            {MISSIONS.map((m) => {
              const value = m.value(stats);
              const done = value >= m.target;
              const isClaimed = claimed.includes(m.id);
              return (
                <div key={m.id} className="rounded-xl bg-black/25 border border-white/12 p-[clamp(8px,1.6dvh,14px)] flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="text-white font-bold text-[clamp(0.72rem,2dvh,0.9rem)]">{m.title}</div>
                    <div className="h-2 rounded-full bg-white/12 overflow-hidden" dir="ltr">
                      <div
                        className={`h-full rounded-full ${done ? 'bg-emerald-400' : 'bg-[#35e0ff]'}`}
                        style={{ width: `${Math.min(100, (value / m.target) * 100)}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-400 font-telemetry" dir="ltr">
                      {Math.min(value, m.target)}/{m.target}
                    </div>
                  </div>
                  <button
                    onClick={() => claim(m.id)}
                    disabled={!done || isClaimed}
                    className={`${DESIGN_TOKENS.buttons.primary} shrink-0 text-[clamp(0.7rem,2dvh,0.85rem)]`}
                  >
                    {isClaimed ? (
                      <span>اتاستلمت</span>
                    ) : (
                      <>
                        <Coins className="w-3.5 h-3.5" />
                        <span>{arNum(m.reward)}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

