/**
 * Progression layer: skill rating + divisions (season ladder) and daily contracts.
 * All stored locally, same style as extras.ts.
 */

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
};

// ---------------------------------------------------------------- rating

export interface RankState {
  rating: number;
  peak: number;
  races: number;
  season: number;
}

export interface Division {
  id: string;
  name: string;
  short: string;
  min: number;
  color: string;
  glow: string;
}

export const DIVISIONS: Division[] = [
  { id: 'bronze', name: 'برونزي', short: 'BRONZE', min: 0, color: '#b45309', glow: 'rgba(180,83,9,0.35)' },
  { id: 'silver', name: 'فضي', short: 'SILVER', min: 900, color: '#94a3b8', glow: 'rgba(148,163,184,0.35)' },
  { id: 'gold', name: 'ذهبي', short: 'GOLD', min: 1100, color: '#f59e0b', glow: 'rgba(245,158,11,0.35)' },
  { id: 'platinum', name: 'بلاتيني', short: 'PLATINUM', min: 1300, color: '#22d3ee', glow: 'rgba(34,211,238,0.35)' },
  { id: 'diamond', name: 'ماسي', short: 'DIAMOND', min: 1500, color: '#60a5fa', glow: 'rgba(96,165,250,0.4)' },
  { id: 'master', name: 'ماستر', short: 'MASTER', min: 1700, color: '#a78bfa', glow: 'rgba(167,139,250,0.4)' },
  { id: 'legend', name: 'أسطوري', short: 'LEGEND', min: 1900, color: '#f43f5e', glow: 'rgba(244,63,94,0.45)' },
];

const RATING_KEY = 'hr_rank_v1';
const DEFAULT_RATING = 1000;

export const getRank = (): RankState => {
  const raw = read<Partial<RankState>>(RATING_KEY, {});
  return {
    rating: typeof raw.rating === 'number' ? raw.rating : DEFAULT_RATING,
    peak: typeof raw.peak === 'number' ? raw.peak : DEFAULT_RATING,
    races: typeof raw.races === 'number' ? raw.races : 0,
    season: typeof raw.season === 'number' ? raw.season : 1,
  };
};

export const getDivision = (rating: number): Division => {
  let out = DIVISIONS[0];
  for (const d of DIVISIONS) if (rating >= d.min) out = d;
  return out;
};

export const nextDivision = (rating: number): Division | null => {
  for (const d of DIVISIONS) if (rating < d.min) return d;
  return null;
};

export const divisionProgress = (rating: number): number => {
  const cur = getDivision(rating);
  const next = nextDivision(rating);
  if (!next) return 1;
  return Math.max(0, Math.min(1, (rating - cur.min) / (next.min - cur.min)));
};

/**
 * Rating delta for a finished race.
 * Solo/time-attack runs never lose rating; full races swing by field size and finish.
 */
export const ratingDelta = (opts: {
  rank: number;
  totalRacers: number;
  mode: string;
  divisionRating: number;
}): number => {
  const { rank, totalRacers, mode, divisionRating } = opts;
  if (mode === 'TIME_ATTACK') return 0;
  const field = Math.max(2, totalRacers);
  const expected = 1 - (rank - 1) / (field - 1); // 1 for win, 0 for last
  const base = (expected - 0.5) * 2; // -1..+1
  // Higher divisions move slower so climbing stays meaningful.
  const scale = divisionRating >= 1500 ? 18 : divisionRating >= 1300 ? 22 : 26;
  let delta = Math.round(base * scale);
  if (rank === 1) delta += 6;
  if (rank <= 3) delta += 3;
  if (mode === 'PRO') delta = Math.round(delta * 1.4);
  return Math.max(-30, Math.min(38, delta));
};

export interface RankUpdate {
  before: number;
  after: number;
  delta: number;
  divisionBefore: Division;
  divisionAfter: Division;
  promoted: boolean;
  demoted: boolean;
}

export const applyRaceRating = (opts: { rank: number; totalRacers: number; mode: string }): RankUpdate => {
  const state = getRank();
  const before = state.rating;
  const delta = ratingDelta({ ...opts, divisionRating: before });
  const after = Math.max(600, Math.min(2400, before + delta));
  const next: RankState = {
    rating: after,
    peak: Math.max(state.peak, after),
    races: state.races + 1,
    season: state.season,
  };
  write(RATING_KEY, next);
  const divisionBefore = getDivision(before);
  const divisionAfter = getDivision(after);
  return {
    before,
    after,
    delta: after - before,
    divisionBefore,
    divisionAfter,
    promoted: divisionAfter.id !== divisionBefore.id && after > before,
    demoted: divisionAfter.id !== divisionBefore.id && after < before,
  };
};

// ------------------------------------------------------------- contracts

export type ContractMetric = 'overtakes' | 'coins' | 'drifts' | 'races' | 'wins' | 'perfectStarts' | 'cleanRaces';

export interface Contract {
  id: string;
  title: string;
  metric: ContractMetric;
  target: number;
  reward: number;
  progress: number;
  claimed: boolean;
}

interface ContractDay {
  day: string;
  items: Contract[];
  streak: number;
  lastClaimDay: string;
}

const CONTRACT_KEY = 'hr_contracts_v1';
const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const CONTRACT_POOL: Array<{ title: string; metric: ContractMetric; target: number; reward: number }> = [
  { title: 'اتخطّى ٨ عربيات', metric: 'overtakes', target: 8, reward: 90 },
  { title: 'اعمل ٤ دريفتات', metric: 'drifts', target: 4, reward: 80 },
  { title: 'اجمع ٣٠٠ عملة', metric: 'coins', target: 300, reward: 100 },
  { title: 'كمّل ٢ سباقين', metric: 'races', target: 2, reward: 70 },
  { title: 'اربح سباق', metric: 'wins', target: 1, reward: 120 },
  { title: 'انطلاقة مثالية مرتين', metric: 'perfectStarts', target: 2, reward: 85 },
  { title: 'سباق من غير ما تخبط حاجة', metric: 'cleanRaces', target: 1, reward: 110 },
];

const seededPick = (seed: number, count: number) => {
  const pool = [...CONTRACT_POOL];
  const out: typeof CONTRACT_POOL = [];
  let s = seed || 1;
  while (out.length < count && pool.length) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const i = s % pool.length;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
};

const daySeed = (key: string) => key.split('-').reduce((a, p) => a + Number(p) * 97, 7);

export const getContracts = (): { items: Contract[]; streak: number } => {
  const today = dayKey();
  const stored = read<ContractDay | null>(CONTRACT_KEY, null);
  if (stored && stored.day === today) return { items: stored.items, streak: stored.streak };

  const prevStreak = stored && stored.day !== today ? stored.streak : 0;
  // A streak survives only if the player claimed something yesterday.
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  const streak = stored && stored.lastClaimDay === yesterday ? prevStreak : stored?.lastClaimDay === today ? prevStreak : 0;
  const items: Contract[] = seededPick(daySeed(today), 3).map((c, i) => ({
    id: `ct_${today}_${i}`,
    title: c.title,
    metric: c.metric,
    target: c.target,
    reward: c.reward,
    progress: 0,
    claimed: false,
  }));
  write(CONTRACT_KEY, { day: today, items, streak, lastClaimDay: stored?.lastClaimDay || '' } satisfies ContractDay);
  return { items, streak };
};

/** Adds progress to every active contract tracking that metric. */
export const addContractProgress = (metric: ContractMetric, amount = 1): Contract[] => {
  const { items, streak } = getContracts();
  const next = items.map((c) =>
    c.metric === metric && !c.claimed ? { ...c, progress: Math.min(c.target, c.progress + amount) } : c
  );
  write(CONTRACT_KEY, { day: dayKey(), items: next, streak, lastClaimDay: read<ContractDay | null>(CONTRACT_KEY, null)?.lastClaimDay || '' });
  return next;
};

/** Claims a completed contract; returns coins earned (0 when not claimable). */
export const claimContract = (id: string): number => {
  const { items, streak } = getContracts();
  const target = items.find((c) => c.id === id);
  if (!target || target.claimed || target.progress < target.target) return 0;
  const nextStreak = streak + 1;
  const bonus = 1 + Math.min(0.5, (nextStreak - 1) * 0.1);
  const earned = Math.round(target.reward * bonus);
  const next = items.map((c) => (c.id === id ? { ...c, claimed: true } : c));
  write(CONTRACT_KEY, { day: dayKey(), items: next, streak: nextStreak, lastClaimDay: dayKey() });
  return earned;
};

export const contractStreakBonus = (streak: number): number => 1 + Math.min(0.5, Math.max(0, streak - 1) * 0.1);
