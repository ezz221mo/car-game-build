/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Gamepad2, Trophy, Users, Swords, Shield, QrCode, Check, ArrowLeft } from 'lucide-react';
import { ControlMode, MultiplayerMode, RaceFormat } from '../types';
import { UiProfile } from '../platform/platformConfig';
import { ScreenShell } from '../ui/ScreenShell';
import { GlassCard } from '../ui/GlassCard';
import { Reveal } from '../ui/motion';

interface ModeSelectionV2Props {
  controlMode: ControlMode;
  raceFormat: RaceFormat;
  uiProfile?: UiProfile;
  onSelectControlMode: (mode: ControlMode) => void;
  onSelectRaceFormat: (format: RaceFormat) => void;
  onContinue: () => void;
  onStartMultiplayer: (mpMode: MultiplayerMode) => void;
  onBack: () => void;
}

const ACCENT = '#22d3ee';

const OptionButton: React.FC<{
  label: string;
  hint?: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
  tone?: 'cyan' | 'emerald' | 'violet';
}> = ({ label, hint, icon, active = false, onClick, tone = 'cyan' }) => {
  const tones = {
    cyan: { border: '#22d3ee', bg: 'rgba(34,211,238,0.14)', text: '#a5f3fc' },
    emerald: { border: '#34d399', bg: 'rgba(52,211,153,0.14)', text: '#6ee7b7' },
    violet: { border: '#a78bfa', bg: 'rgba(167,139,250,0.16)', text: '#ddd6fe' },
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-right transition-all active:scale-[0.985]"
      style={{
        borderColor: active ? tones.border : 'rgba(255,255,255,0.12)',
        background: active ? tones.bg : 'rgba(8,13,20,0.55)',
        color: active ? tones.text : '#e2e8f0',
      }}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="shrink-0" style={{ color: active ? tones.border : '#94a3b8' }}>
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[11.5px] font-black">{label}</span>
          {hint && <span className="block truncate text-[9px] font-bold opacity-70">{hint}</span>}
        </span>
      </span>
      {active && (
        <span
          className="flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[8.5px] font-black"
          style={{ background: tones.bg, color: tones.text }}
        >
          <Check className="h-2.5 w-2.5" />
          محدد
        </span>
      )}
    </button>
  );
};

/**
 * Race setup rebuilt as three floating glass columns: controls, solo vs AI,
 * and local multiplayer.
 */
export const ModeSelectionV2: React.FC<ModeSelectionV2Props> = ({
  controlMode,
  raceFormat,
  uiProfile = 'mobile',
  onSelectControlMode,
  onSelectRaceFormat,
  onContinue,
  onStartMultiplayer,
  onBack,
}) => {
  const isPcUi = uiProfile === 'pc';

  return (
    <ScreenShell
      screenKey="mode-select"
      eyebrow="RACE SETUP"
      title="إعداد السباق ونمط اللعب"
      subtitle="اختر التحكم، نظام السباق، أو العب جماعي بدون إنترنت"
      onBack={onBack}
      footer={
        <button
          type="button"
          onClick={onContinue}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300/40 bg-gradient-to-b from-emerald-500 to-emerald-700 px-3 py-2 text-[12px] font-black text-white"
        >
          <span>اختيار السيارة</span>
          <ArrowLeft className="h-4 w-4" />
        </button>
      }
    >
      <div className="flex h-full items-stretch justify-center"><div className="grid w-full max-w-5xl auto-rows-fr grid-cols-1 gap-2 sm:grid-cols-3">
        {/* Controls */}
        <Reveal index={0} y={18} className="h-full">
          <GlassCard depth={2} accent={ACCENT} className="flex h-full flex-col gap-2 p-2.5">
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#22d3ee]/15 text-[#67e8f9]">
                <Gamepad2 className="h-3.5 w-3.5" />
              </span>
              <span className="text-[10px] font-black text-slate-300">١. التحكم</span>
            </div>
            <OptionButton
              label={isPcUi ? 'كيبورد / يد تحكم' : 'الوضع الكلاسيكي'}
              hint={isPcUi ? 'Xbox / PlayStation + تيربو وأسلحة' : 'مقود تفاعلي ودواستا وأزرار'}
              icon={<Gamepad2 className="h-3.5 w-3.5" />}
              active={controlMode === 'STANDARD'}
              onClick={() => onSelectControlMode('STANDARD')}
            />
            <p className="mt-auto text-[9px] leading-relaxed text-slate-400">
              تقدر تبدّل التحكم في أي وقت من الإعدادات أثناء السباق.
            </p>
          </GlassCard>
        </Reveal>

        {/* Solo vs AI */}
        <Reveal index={1} y={18} className="h-full">
          <GlassCard depth={2} accent="#34d399" className="flex h-full flex-col gap-2 p-2.5">
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#34d399]/15 text-[#6ee7b7]">
                <Trophy className="h-3.5 w-3.5" />
              </span>
              <span className="text-[10px] font-black text-slate-300">٢. ضد الذكاء الاصطناعي</span>
            </div>
            <OptionButton
              label="١ ضد ١"
              hint="تحدٍ ثنائي سريع"
              icon={<Swords className="h-3.5 w-3.5" />}
              active={raceFormat === '1v1'}
              tone="emerald"
              onClick={() => onSelectRaceFormat('1v1')}
            />
            <OptionButton
              label="سباق البطولة"
              hint="١٢ سيارة على المضمار"
              icon={<Trophy className="h-3.5 w-3.5" />}
              active={raceFormat === 'FULL_RACE'}
              tone="emerald"
              onClick={() => onSelectRaceFormat('FULL_RACE')}
            />
            <p className="mt-auto text-[9px] leading-relaxed text-slate-400">مكافأة منصة حتى ١٥٠ عملة.</p>
          </GlassCard>
        </Reveal>

        {/* Multiplayer */}
        <Reveal index={2} y={18} className="h-full">
          <GlassCard depth={2} accent="#a78bfa" className="flex h-full flex-col gap-2 p-2.5">
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#a78bfa]/15 text-[#ddd6fe]">
                <Users className="h-3.5 w-3.5" />
              </span>
              <span className="text-[10px] font-black text-slate-300">٣. اللعب الجماعي</span>
            </div>
            <OptionButton
              label="سباق جماعي حر"
              hint="٢ – ١٢ لاعب • الكل للكل"
              icon={<Users className="h-3.5 w-3.5" />}
              tone="violet"
              onClick={() => onStartMultiplayer('FFA')}
            />
            <OptionButton
              label="سباق الفرق"
              hint="١ضد١ حتى ٦ضد٦ • ألوان وتكتيك"
              icon={<Shield className="h-3.5 w-3.5" />}
              tone="violet"
              onClick={() => onStartMultiplayer('TEAM')}
            />
            <p className="mt-auto flex items-center gap-1 text-[9px] leading-relaxed text-slate-400">
              <QrCode className="h-3 w-3 shrink-0" />
              بدون إنترنت · امسح الرمز للانضمام.
            </p>
          </GlassCard>
        </Reveal>
      </div></div>
    </ScreenShell>
  );
};
