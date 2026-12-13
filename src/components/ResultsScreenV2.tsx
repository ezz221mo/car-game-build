/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Trophy, RotateCcw, Home, Clock, Award, Coins, Sparkles, Shield, Camera, Share2 } from 'lucide-react';
import { RaceFormat, RaceResult, TeamColorOption, TeamRaceOutcome } from '../types';
import { formatRaceTime, getPodiumReward } from '../game/raceEngine';
import { SpecialMode, getModeRules } from '../game/extras';
import type { RankUpdate } from '../game/progression';
import { VehiclePreview } from './VehiclePreview';
import { getHighlight, buildShareCard, shareCardBlob } from '../game/highlight';
import { GlassCard, StatChip } from '../ui/GlassCard';
import { Reveal } from '../ui/motion';

interface ResultsScreenV2Props {
  results: RaceResult[];
  totalRaceTime: number;
  trackCoins: number;
  podiumReward?: number;
  totalCoins: number;
  raceFormat: RaceFormat;
  isMultiplayer?: boolean;
  teamOutcome?: TeamRaceOutcome | null;
  teamAColor?: TeamColorOption;
  teamBColor?: TeamColorOption;
  mode?: SpecialMode;
  bestTimeInfo?: { isNew: boolean; time: number | null };
  rankUpdate?: RankUpdate | null;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

const ACCENT = '#22d3ee';

const getRankBadge = (rank: number) => {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
};

/**
 * Results rebuilt with the shared glass language: outcome hero, highlight card,
 * stat chips, and the standings list as floating rows.
 */
export const ResultsScreenV2: React.FC<ResultsScreenV2Props> = ({
  results,
  totalRaceTime,
  trackCoins,
  podiumReward,
  totalCoins,
  raceFormat,
  isMultiplayer = false,
  teamOutcome = null,
  teamAColor,
  teamBColor,
  mode = 'NORMAL',
  bestTimeInfo,
  rankUpdate,
  onPlayAgain,
  onMainMenu,
}) => {
  const highlight = getHighlight();
  const [shareNote, setShareNote] = React.useState<string>('');
  const [shareBusy, setShareBusy] = React.useState<boolean>(false);

  const playerResult = results.find((r) => r.isPlayer);
  const winnerResult = results[0];
  const playerRank = playerResult ? playerResult.rank : results.length;
  const computedPodium =
    teamOutcome ? 0 : podiumReward !== undefined ? podiumReward : getPodiumReward(playerRank, raceFormat);
  const totalEarnedThisRace = trackCoins + computedPodium;

  const outcome = (() => {
    if (teamOutcome && teamAColor && teamBColor) {
      const winColor = teamOutcome.winningTeamId === 'A' ? teamAColor : teamBColor;
      const winName =
        teamOutcome.winningTeamId === 'A'
          ? `الفريق أ (${winColor.arabicName})`
          : `الفريق ب (${winColor.arabicName})`;
      const playerWon = playerResult?.teamId === teamOutcome.winningTeamId;
      return {
        title: `انتصار ${winName}!`,
        subtitle: teamOutcome.isTiebreakerWin
          ? 'حُسم الانتصار بأفضلية الزمن الإجمالي الأقل بعد تساوي النقاط!'
          : playerWon
          ? 'مبروك! ساهمت مع فريقك في حسم البطولة الجماعية.'
          : 'منافسة جماعية حماسية! نسّق التموضع مع فريقك في الجولة القادمة.',
      };
    }
    if (playerRank === 1) {
      return {
        title: isMultiplayer ? 'مبروك! تصدّرت السباق الجماعي!' : 'مبروك! أنت بطل السباق!',
        subtitle: 'قيادة حاسمة بالمنعطفات وتفوق مستحق حتى خط النهاية!',
      };
    }
    if (playerRank <= 3) {
      return {
        title: `المركز ${playerRank} — صعدت على منصة التتويج!`,
        subtitle: 'سباق قوي ومكافأة منصة مستحقة تضاف إلى رصيدك!',
      };
    }
    return {
      title: 'انتهى السباق!',
      subtitle: 'حافظ على زاوية الدخول في المنعطفات الحادة واستفد من التيربو لتحقيق الصدارة.',
    };
  })();

  const handleShareHighlight = async () => {
    if (shareBusy) return;
    setShareBusy(true);
    setShareNote('');
    try {
      const blob = await buildShareCard({
        highlight,
        title: outcome.title,
        subtitle: `${playerResult ? playerResult.vehicleName : 'سباق'} • ${getModeRules(mode).label}`,
        badge: highlight ? highlight.label : 'هايلايت السباق',
        lines: [
          { label: 'المركز', value: `#${playerRank}` },
          { label: 'الزمن', value: formatRaceTime(totalRaceTime) },
          { label: 'عملات المضمار', value: `+${trackCoins}` },
          { label: 'إجمالي الرصيد', value: totalCoins.toLocaleString('en-US') },
        ],
      });
      if (!blob) {
        setShareNote('تعذّر إنشاء صورة الهايلايت');
        return;
      }
      const res = await shareCardBlob(blob, 'heroes-race-highlight.jpg');
      if (res === 'downloaded') setShareNote('تم تنزيل صورة الهايلايت');
      else if (res === 'failed') setShareNote('تعذّر فتح نافذة المشاركة');
      else if (res === 'shared') setShareNote('تمت المشاركة');
    } catch {
      setShareNote('تعذّر إنشاء صورة الهايلايت');
    } finally {
      setShareBusy(false);
    }
  };

  return (
    <div dir="rtl" className="absolute inset-0 z-30 flex h-full w-full flex-col overflow-hidden px-3 pt-2 pb-2 sm:px-4">
      <div aria-hidden className="pointer-events-none absolute inset-0 hr-bg-stage" />

      {/* Outcome hero */}
      <Reveal index={0} y={16} className="relative z-10 shrink-0">
        <GlassCard depth={3} accent={ACCENT} className="flex items-center gap-2.5 p-2.5">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#22d3ee]/35 bg-[#22d3ee]/10">
            <Trophy className="h-6 w-6 text-[#67e8f9]" />
            <span className="absolute -bottom-1 -left-1 rounded-md border border-[#22d3ee]/40 bg-[#08111a] px-1 text-[10px] font-black text-[#67e8f9]">
              {getRankBadge(playerRank)}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[clamp(0.9rem,2.6dvh,1.15rem)] font-black text-white">{outcome.title}</h2>
            <p className="truncate text-[clamp(0.62rem,1.8dvh,0.76rem)] text-slate-300/85">{outcome.subtitle}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-black text-slate-200">
              {getModeRules(mode).label}
            </span>
            {bestTimeInfo && bestTimeInfo.time !== null && (
              <span
                className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-black ${
                  bestTimeInfo.isNew
                    ? 'border-[#34d399]/60 bg-[#34d399]/12 text-[#6ee7b7]'
                    : 'border-white/10 bg-white/5 text-slate-300'
                }`}
              >
                <Clock className="h-2.5 w-2.5" />
                <span dir="ltr" className="font-telemetry">{formatRaceTime(bestTimeInfo.time)}</span>
                <span>{bestTimeInfo.isNew ? 'رقم قياسي!' : 'أفضل رقم'}</span>
              </span>
            )}
            {rankUpdate && rankUpdate.delta !== 0 && (
              <span className="flex items-center gap-1 rounded-md border border-white/10 bg-[#0e1620] px-1.5 py-0.5 text-[9px] font-black">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: rankUpdate.divisionAfter.color }} />
                <span style={{ color: rankUpdate.divisionAfter.color }}>{rankUpdate.divisionAfter.name}</span>
                <span
                  dir="ltr"
                  className={`font-telemetry ${rankUpdate.delta > 0 ? 'text-[#34d399]' : 'text-[#fb7185]'}`}
                >
                  {rankUpdate.delta > 0 ? '+' : ''}
                  {rankUpdate.delta}
                </span>
              </span>
            )}
          </div>
        </GlassCard>
      </Reveal>

      <div className="relative z-10 mt-2 grid min-h-0 flex-1 grid-cols-1 gap-2 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Left: highlight + rewards */}
        <div className="flex min-h-0 flex-col gap-2">
          <Reveal index={1} y={16}>
            <GlassCard depth={2} accent={ACCENT} className="relative overflow-hidden">
              {highlight ? (
                <img
                  src={highlight.dataUrl}
                  alt="هايلايت السباق"
                  className="h-[clamp(64px,15dvh,124px)] w-full object-cover"
                />
              ) : (
                <div className="h-[clamp(64px,15dvh,124px)] w-full hr-bg-stage" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#080d16] via-[#080d16]/25 to-transparent" />
              <div className="absolute inset-x-2 bottom-1.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <span className="flex items-center gap-1 text-[11px] font-black text-[#22d3ee]">
                    <Camera className="h-3 w-3 shrink-0" />
                    {highlight ? highlight.label : 'هايلايت السباق'}
                  </span>
                  <span className="block truncate text-[9.5px] text-slate-300">
                    {highlight ? highlight.detail : 'لم تُلتقط لقطة قوية في هذا السباق'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleShareHighlight}
                  disabled={shareBusy}
                  className="flex shrink-0 items-center gap-1 rounded-lg bg-[#22d3ee] px-2.5 py-1.5 text-[11px] font-black text-[#06131a] disabled:opacity-60"
                >
                  <Share2 className="h-3 w-3" />
                  <span>{shareBusy ? '...' : 'مشاركة'}</span>
                </button>
              </div>
            </GlassCard>
            {shareNote && <p className="mt-1 text-center text-[9px] text-slate-400">{shareNote}</p>}
          </Reveal>

          <Reveal index={2} y={16} className="min-h-0">
            {teamOutcome && teamAColor && teamBColor ? (
              <div className="grid grid-cols-2 gap-2">
                {[teamOutcome.teamA, teamOutcome.teamB].map((team) => {
                  const tc = team.teamId === 'A' ? teamAColor : teamBColor;
                  const isWinner = teamOutcome.winningTeamId === team.teamId;
                  return (
                    <GlassCard key={team.teamId} depth={2} accent={isWinner ? tc.primaryHex : '#334155'} className="p-2">
                      <div className="flex items-center justify-center gap-1.5 text-[10px] font-black text-white">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tc.primaryHex }} />
                        فريق {team.teamId === 'A' ? 'أ' : 'ب'} {isWinner ? '🏆' : ''}
                      </div>
                      <div className="mt-0.5 text-center font-telemetry text-base font-black text-[#67e8f9]">
                        {team.totalPoints}
                      </div>
                      <div dir="ltr" className="text-center font-telemetry text-[9px] text-slate-400">
                        Σ {formatRaceTime(team.combinedTime)}
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <StatChip label="عملات المضمار" value={`+${trackCoins}`} accent="#fbbf24" icon={<Coins className="h-3 w-3" />} ltr />
                <StatChip label="مكافأة المنصة" value={`+${computedPodium}`} accent="#22d3ee" icon={<Award className="h-3 w-3" />} ltr />
                <StatChip label="إجمالي الربح" value={`+${totalEarnedThisRace}`} accent="#34d399" icon={<Sparkles className="h-3 w-3" />} ltr />
                <StatChip label="الزمن" value={formatRaceTime(totalRaceTime)} accent="#a78bfa" icon={<Clock className="h-3 w-3" />} ltr />
              </div>
            )}
          </Reveal>

          <Reveal index={3} y={16} className="mt-auto">
            <GlassCard depth={1} className="flex items-center justify-between px-2.5 py-1.5">
              <span className="text-[10px] font-bold text-slate-300">الرصيد الدائم الكلي</span>
              <span dir="ltr" className="font-telemetry text-[13px] font-black text-[#67e8f9]">
                {totalCoins.toLocaleString('en-US')} $
              </span>
            </GlassCard>
          </Reveal>
        </div>

        {/* Right: standings */}
        <div className="flex min-h-0 flex-col gap-1.5">
          <div className="flex shrink-0 items-center justify-between px-0.5">
            <span className="text-[11px] font-black text-[#22d3ee]">
              {teamOutcome ? 'نتائج الفريقين' : 'الترتيب النهائي'}
            </span>
            {winnerResult && (
              <span className="max-w-[55%] truncate text-[9.5px] font-bold text-emerald-300">
                الأول: {winnerResult.name} ({winnerResult.vehicleName})
              </span>
            )}
          </div>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pl-1">
            {results.map((res, i) => {
              const memberColor =
                res.teamId === 'A' ? teamAColor : res.teamId === 'B' ? teamBColor : undefined;
              return (
                <Reveal key={res.carId} index={4 + i} y={12}>
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2 py-1.5 ${
                      res.isPlayer
                        ? 'border-[#22d3ee]/70 bg-[#22d3ee]/10'
                        : 'border-white/10 bg-[#0b1220]/70'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="w-6 shrink-0 text-center text-[11px] font-black text-[#67e8f9]">
                        {getRankBadge(res.rank)}
                      </span>
                      <VehiclePreview
                        vehicleId={res.vehicleId}
                        teamColorHex={memberColor?.primaryHex}
                        teamSecondaryHex={memberColor?.secondaryHex}
                        teamLightHex={memberColor?.lightHex}
                        scale={0.4}
                        className="h-7 w-auto shrink-0"
                      />
                      <div className="min-w-0 text-right">
                        <span className="block truncate text-[11px] font-black text-white">
                          {res.name} {res.isPlayer ? '(أنت)' : ''}
                        </span>
                        <span className="block truncate text-[9px] text-slate-300">
                          <span className="font-racing">{res.vehicleName}</span>
                          {' • '}
                          <span dir="ltr" className="font-telemetry text-[#67e8f9]">{res.maxSpeed} km/h</span>
                        </span>
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-[#080d16] px-1.5 py-0.5 font-telemetry text-[10px] text-[#a5f3fc]">
                      <Clock className="h-2.5 w-2.5 text-slate-500" />
                      <span className="tabular-nums">{formatRaceTime(res.finishTime)}</span>
                    </span>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>

      {/* Actions */}
      <Reveal index={12} y={14} delay={60} className="relative z-10 mt-2 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300/40 bg-gradient-to-b from-emerald-500 to-emerald-700 px-3 py-2 text-[12px] font-black text-white"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{isMultiplayer ? 'غرفة اللعب الجماعي' : 'العب مرة أخرى'}</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="hr-pill-btn flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-black"
          >
            <Home className="h-4 w-4" />
            <span>القائمة الرئيسية</span>
          </button>
        </div>
      </Reveal>
    </div>
  );
};
