/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  RaceResult,
  TeamColorId,
  TeamColorOption,
  TeamId,
  TeamRaceOutcome,
  TeamStandingSummary,
} from '../types';

export const SUPPORTED_TEAM_SIZES = [2, 4, 6, 8, 10, 12] as const;
export type SupportedTeamSize = (typeof SUPPORTED_TEAM_SIZES)[number];

export const TEAM_COLORS: TeamColorOption[] = [
  {
    id: 'emerald',
    arabicName: 'الفريق الأخضر',
    primaryHex: '#10b981',
    secondaryHex: '#065f46',
    lightHex: '#6ee7b7',
    accentHex: '#ffffff',
    hueBucket: 150,
  },
  {
    id: 'gold',
    arabicName: 'الفريق الأصفر',
    primaryHex: '#eab308',
    secondaryHex: '#854d0e',
    lightHex: '#fef08a',
    accentHex: '#0f172a',
    hueBucket: 50,
  },
  {
    id: 'cobalt',
    arabicName: 'الفريق الأزرق',
    primaryHex: '#2563eb',
    secondaryHex: '#1e3a8a',
    lightHex: '#93c5fd',
    accentHex: '#f8fafc',
    hueBucket: 220,
  },
  {
    id: 'crimson',
    arabicName: 'الفريق الأحمر',
    primaryHex: '#e11d48',
    secondaryHex: '#881337',
    lightHex: '#fda4af',
    accentHex: '#f8fafc',
    hueBucket: 348,
  },
  {
    id: 'violet',
    arabicName: 'الفريق البنفسجي',
    primaryHex: '#9333ea',
    secondaryHex: '#4c1d95',
    lightHex: '#d8b4fe',
    accentHex: '#fde047',
    hueBucket: 272,
  },
  {
    id: 'amber',
    arabicName: 'الفريق البرتقالي',
    primaryHex: '#f97316',
    secondaryHex: '#9a3412',
    lightHex: '#fdba74',
    accentHex: '#0f172a',
    hueBucket: 24,
  },
];

export function getTeamColorById(id?: TeamColorId | string): TeamColorOption {
  return TEAM_COLORS.find((c) => c.id === id) || TEAM_COLORS[0];
}

/**
 * Prevents identical or visually confusing adjacent colors (e.g. Gold vs Amber, Crimson vs Amber).
 */
export function areTeamColorsTooSimilar(colorAId: TeamColorId, colorBId: TeamColorId): boolean {
  if (colorAId === colorBId) return true;
  const a = getTeamColorById(colorAId);
  const b = getTeamColorById(colorBId);
  const rawDiff = Math.abs(a.hueBucket - b.hueBucket);
  const circularHueDiff = Math.min(rawDiff, 360 - rawDiff);
  return circularHueDiff < 42;
}

export function pickSafeOpposingColor(primaryId: TeamColorId, fallback: TeamColorId = 'gold'): TeamColorId {
  if (!areTeamColorsTooSimilar(primaryId, fallback)) return fallback;
  const safe = TEAM_COLORS.find((c) => !areTeamColorsTooSimilar(primaryId, c.id));
  return safe ? safe.id : 'cobalt';
}

export function isValidEvenTeamSize(count: number): boolean {
  return count >= 2 && count <= 12 && count % 2 === 0;
}

/**
 * Deterministically assigns equal alternating slots across Team A and Team B.
 */
export function assignBalancedTeams<T>(items: T[]): Array<T & { teamId: TeamId }> {
  const half = Math.ceil(items.length / 2);
  let countA = 0;
  let countB = 0;
  return items.map((item, idx) => {
    const preferA = idx % 2 === 0;
    let teamId: TeamId;
    if (preferA && countA < half) {
      teamId = 'A';
      countA++;
    } else if (!preferA && countB < items.length - half) {
      teamId = 'B';
      countB++;
    } else if (countA < half) {
      teamId = 'A';
      countA++;
    } else {
      teamId = 'B';
      countB++;
    }
    return { ...item, teamId };
  });
}

/**
 * Computes Team Racing points, tie-breaking by lower combined finish time.
 * Position points: 1st = N pts, 2nd = N-1 pts, ..., Nth = 1 pt.
 */
export function calculateTeamRaceStandings(
  results: RaceResult[],
  teamAColor: TeamColorOption,
  teamBColor: TeamColorOption
): TeamRaceOutcome {
  const n = Math.max(2, results.length);
  const scoredResults: RaceResult[] = results.map((r) => {
    const teamId: TeamId = r.teamId === 'B' ? 'B' : 'A';
    const teamColor = teamId === 'A' ? teamAColor : teamBColor;
    const points = Math.max(1, n + 1 - r.rank);
    return {
      ...r,
      teamId,
      teamColorHex: teamColor.primaryHex,
      points,
    };
  });

  const summarize = (teamId: TeamId, color: TeamColorOption): TeamStandingSummary => {
    const members = scoredResults.filter((r) => r.teamId === teamId);
    const totalPoints = members.reduce((sum, m) => sum + (m.points || 0), 0);
    const combinedTime = Math.round(members.reduce((sum, m) => sum + m.finishTime, 0) * 100) / 100;
    const bestRank = members.length > 0 ? Math.min(...members.map((m) => m.rank)) : 99;
    return {
      teamId,
      color,
      totalPoints,
      combinedTime,
      memberCount: members.length,
      bestRank,
    };
  };

  const teamA = summarize('A', teamAColor);
  const teamB = summarize('B', teamBColor);

  let winningTeamId: TeamId = 'A';
  let isTiebreakerWin = false;

  if (teamA.totalPoints > teamB.totalPoints) {
    winningTeamId = 'A';
  } else if (teamB.totalPoints > teamA.totalPoints) {
    winningTeamId = 'B';
  } else {
    isTiebreakerWin = true;
    winningTeamId = teamA.combinedTime <= teamB.combinedTime ? 'A' : 'B';
  }

  return {
    winningTeamId,
    isTiebreakerWin,
    teamA,
    teamB,
    scoredResults,
  };
}
