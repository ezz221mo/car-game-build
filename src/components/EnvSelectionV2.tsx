/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Snowflake, Sun, Trees, Building2, Flame, Waves, Mountain } from 'lucide-react';
import { EnvironmentType } from '../types';
import { getBiomeConfig } from '../game/biomes';
import { ScreenShell } from '../ui/ScreenShell';
import { GlassCard } from '../ui/GlassCard';
import { Reveal } from '../ui/motion';

interface EnvSelectionV2Props {
  onSelect: (env: EnvironmentType) => void;
  onBack: () => void;
}

interface BiomeEntry {
  type: EnvironmentType;
  name: string;
  desc: string;
  obstacleHint: string;
  icon: React.ReactNode;
  accent: string;
}

const ENVS: BiomeEntry[] = [
  {
    type: 'FOREST',
    name: 'الغابة الخضراء',
    desc: 'مسار عشبي ومنعطفات بين الأشجار',
    obstacleHint: 'جذوع وصنوبر',
    icon: <Trees className="h-3.5 w-3.5" />,
    accent: '#34d399',
  },
  {
    type: 'FROZEN',
    name: 'البيئة الجليدية',
    desc: 'ثلوج متساقطة وحواجز جليدية',
    obstacleHint: 'رجال ثلج وكتل جليد',
    icon: <Snowflake className="h-3.5 w-3.5" />,
    accent: '#7dd3fc',
  },
  {
    type: 'DESERT',
    name: 'البيئة الصحراوية',
    desc: 'كثبان رملية ورمال ذهبية',
    obstacleHint: 'صبار وصخور',
    icon: <Sun className="h-3.5 w-3.5" />,
    accent: '#fbbf24',
  },
  {
    type: 'CITY',
    name: 'مدينة النيون',
    desc: 'شوارع ليلية وأبراج متوهجة',
    obstacleHint: 'حواجز الطرق',
    icon: <Building2 className="h-3.5 w-3.5" />,
    accent: '#22d3ee',
  },
  {
    type: 'VOLCANO',
    name: 'البركان',
    desc: 'حمم وصخور بركانية متوهجة',
    obstacleHint: 'صخور الحمم',
    icon: <Flame className="h-3.5 w-3.5" />,
    accent: '#fb923c',
  },
  {
    type: 'COAST',
    name: 'الساحل',
    desc: 'طريق ساحلي ونخيل',
    obstacleHint: 'جذوع النخيل',
    icon: <Waves className="h-3.5 w-3.5" />,
    accent: '#2dd4bf',
  },
];

/**
 * Biome picker rebuilt as six glass cards with a live colour strip taken from
 * each biome's own sky palette.
 */
export const EnvSelectionV2: React.FC<EnvSelectionV2Props> = ({ onSelect, onBack }) => {
  return (
    <ScreenShell
      screenKey="env-select"
      eyebrow="TRACK BIOME"
      title="اختر بيئة السباق"
      subtitle="حلبة ٢٥ كم بمنظور السائق — كل بيئة بعقباتها وأجوائها"
      onBack={onBack}
    >
      <div className="flex h-full items-stretch justify-center"><div className="grid w-full max-w-5xl auto-rows-fr grid-cols-2 gap-2 sm:grid-cols-3">
        {ENVS.map((env, i) => {
          const biome = getBiomeConfig(env.type);
          return (
            <Reveal key={env.type} index={i} y={18} className="h-full">
              <GlassCard
                depth={2}
                accent={env.accent}
                onClick={() => onSelect(env.type)}
                className="group flex h-full flex-col p-2.5"
              >
                <div
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-[3px]"
                  style={{
                    background: `linear-gradient(90deg, ${biome.skyTopColor}, ${biome.skyBottomColor})`,
                  }}
                />
                <div
                  aria-hidden
                  className="relative mt-1.5 min-h-[24px] flex-1 overflow-hidden rounded-lg border border-black/40"
                  style={{
                    background: `linear-gradient(160deg, ${biome.skyTopColor} 0%, ${biome.skyBottomColor} 62%, ${biome.mountainColorA} 100%)`,
                  }}
                >
                  <span
                    className="absolute inset-x-0 bottom-0 h-1/3"
                    style={{ background: biome.groundColor || biome.mountainColorB, opacity: 0.85 }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5 text-[11.5px] font-black text-white">
                    <span style={{ color: env.accent }}>{env.icon}</span>
                    <span className="truncate">{env.name}</span>
                  </span>
                  <Mountain className="h-3 w-3 shrink-0 text-slate-500" />
                </div>
                <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-slate-300/85">{env.desc}</p>
                <div className="mt-1.5 flex items-center justify-between gap-1.5">
                  <span
                    className="truncate rounded-md border px-1.5 py-0.5 text-[8.5px] font-bold"
                    style={{
                      borderColor: `${env.accent}55`,
                      color: env.accent,
                      background: `${env.accent}14`,
                    }}
                  >
                    {env.obstacleHint}
                  </span>
                  <span className="flex gap-0.5" dir="ltr">
                    {[biome.skyTopColor, biome.skyBottomColor, biome.mountainColorA].map((c, idx) => (
                      <span
                        key={idx}
                        className="h-3 w-3 rounded-full border border-black/40"
                        style={{ background: c }}
                      />
                    ))}
                  </span>
                </div>
              </GlassCard>
            </Reveal>
          );
        })}
      </div></div>
    </ScreenShell>
  );
};
