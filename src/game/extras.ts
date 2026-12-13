/**
 * Garage, special modes, stats and missions (all stored locally on the device).
 */
import type { Car } from '../types';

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

// ---------- Special modes ----------
export type SpecialMode = 'NORMAL' | 'TIME_ATTACK' | 'PRO' | 'COIN_RUSH';
export type ModeHud = 'STANDARD' | 'TIME' | 'COINS' | 'PRO';

export interface ModeRules {
  id: SpecialMode;
  label: string;
  short: string;
  desc: string;
  /** Arabic rule bullets shown on the mode picker */
  rules: string[];
  coinMult: number;
  rewardMult: number;
  /** AI top-speed / acceleration multiplier */
  aiSpeedMult: number;
  /** No opponents at all (time attack) */
  solo: boolean;
  /** Live timer + best-time delta in the HUD */
  timer: boolean;
  /** Coin spawn density multiplier on the track */
  coinDensity: number;
  /** Coins collected in quick succession raise a combo multiplier */
  coinStreak: boolean;
  hud: ModeHud;
}

export const MODE_RULES: Record<SpecialMode, ModeRules> = {
  NORMAL: {
    id: 'NORMAL',
    label: 'عادي',
    short: 'RACE',
    desc: 'سباق كامل ضد ١١ خصم',
    rules: ['١١ خصم على المضمار', 'عملات ومكافآت أساسية', 'كل الإحصاءات بتتحسب'],
    coinMult: 1,
    rewardMult: 1,
    aiSpeedMult: 1,
    solo: false,
    timer: false,
    coinDensity: 1,
    coinStreak: false,
    hud: 'STANDARD',
  },
  TIME_ATTACK: {
    id: 'TIME_ATTACK',
    label: 'تحدي الوقت',
    short: 'TIME',
    desc: 'لوحدك على المضمار ضد رقمك القياسي',
    rules: ['مضمار فاضي بدون خصوم', 'عداد وقت حي وفرقك عن القياسي', 'رقم قياسي جديد لكل بيئة'],
    coinMult: 1,
    rewardMult: 0,
    aiSpeedMult: 1,
    solo: true,
    timer: true,
    coinDensity: 1,
    coinStreak: false,
    hud: 'TIME',
  },
  PRO: {
    id: 'PRO',
    label: 'دوري المحترفين',
    short: 'PRO',
    desc: 'خصوم أسرع وذكي، ومكافآت أكبر',
    rules: ['الخصوم أسرع ٨٪ وأدق في المنعطفات', 'مكافآت السباق ×١٫٥', 'عملات ×١٫٥'],
    coinMult: 1.5,
    rewardMult: 1.5,
    aiSpeedMult: 1.08,
    solo: false,
    timer: true,
    coinDensity: 1,
    coinStreak: false,
    hud: 'PRO',
  },
  COIN_RUSH: {
    id: 'COIN_RUSH',
    label: 'سباق العملات',
    short: 'COINS',
    desc: 'عملات ×٣ وكومبو استمرار',
    rules: ['عملات على المضمار ٢٫٥ ضعف', 'كومبو: كل عملة ورا التانية تزود المضاعف لحد ×٥', 'إجمالي العملات ×٣ في نهاية السباق'],
    coinMult: 3,
    rewardMult: 1,
    aiSpeedMult: 1,
    solo: false,
    timer: false,
    coinDensity: 2.5,
    coinStreak: true,
    hud: 'COINS',
  },
};

export const MODE_INFO: Record<SpecialMode, { label: string; desc: string; coinMult: number; rewardMult: number }> =
  Object.fromEntries(
    (Object.keys(MODE_RULES) as SpecialMode[]).map((k) => [
      k,
      { label: MODE_RULES[k].label, desc: MODE_RULES[k].desc, coinMult: MODE_RULES[k].coinMult, rewardMult: MODE_RULES[k].rewardMult },
    ])
  ) as Record<SpecialMode, { label: string; desc: string; coinMult: number; rewardMult: number }>;

export const getModeRules = (mode: SpecialMode): ModeRules => MODE_RULES[mode] || MODE_RULES.NORMAL;
export const MODE_ORDER: SpecialMode[] = ['NORMAL', 'TIME_ATTACK', 'PRO', 'COIN_RUSH'];
export const getSpecialMode = (): SpecialMode => {
  const v = read<SpecialMode>('hr_mode', 'NORMAL');
  return MODE_ORDER.includes(v) ? v : 'NORMAL';
};
export const setSpecialMode = (m: SpecialMode) => write('hr_mode', m);

// ---------- Paint ----------
export interface Paint {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  light: string;
}
export const PAINTS: Paint[] = [
  { id: 'default', name: 'الأصلي', primary: '', secondary: '', light: '' },
  { id: 'red', name: 'أحمر ناري', primary: '#ef4444', secondary: '#7f1d1d', light: '#fecaca' },
  { id: 'blue', name: 'أزرق ملكي', primary: '#2563eb', secondary: '#1e3a8a', light: '#bfdbfe' },
  { id: 'gold', name: 'ذهبي', primary: '#f5b301', secondary: '#92400e', light: '#fef3c7' },
  { id: 'lime', name: 'أخضر نيون', primary: '#84cc16', secondary: '#365314', light: '#ecfccb' },
  { id: 'violet', name: 'بنفسجي', primary: '#8b5cf6', secondary: '#4c1d95', light: '#ddd6fe' },
  { id: 'pink', name: 'وردي', primary: '#ec4899', secondary: '#831843', light: '#fbcfe8' },
  { id: 'white', name: 'أبيض لؤلؤي', primary: '#f1f5f9', secondary: '#64748b', light: '#ffffff' },
  { id: 'black', name: 'أسود مطفي', primary: '#1e293b', secondary: '#020617', light: '#94a3b8' },
];
export const getPaintId = (): string => read<string>('hr_paint', 'default');
export const setPaintId = (id: string) => write('hr_paint', id);
export const getPaint = (): Paint => PAINTS.find((p) => p.id === getPaintId()) || PAINTS[0];

// ---------- Upgrades ----------
export type UpgradeKey = 'engine' | 'grip' | 'brakes';
export const UPGRADES: Record<UpgradeKey, { label: string; desc: string }> = {
  engine: { label: 'المحرك', desc: 'سرعة قصوى وتسارع أعلى' },
  grip: { label: 'التماسك', desc: 'ثبات أحسن في المنعطفات' },
  brakes: { label: 'الفرامل', desc: 'توقف أقصر' },
};
export const UPGRADE_KEYS: UpgradeKey[] = ['engine', 'grip', 'brakes'];
export const MAX_UPGRADE = 5;
export type UpgradeLevels = Record<UpgradeKey, number>;
export const getUpgrades = (): UpgradeLevels => {
  const u = read<Partial<UpgradeLevels>>('hr_upgrades', {});
  const c = (n: unknown) => Math.max(0, Math.min(MAX_UPGRADE, Math.floor(Number(n) || 0)));
  return { engine: c(u.engine), grip: c(u.grip), brakes: c(u.brakes) };
};
export const upgradeCost = (level: number) => 60 + level * 70;
export const setUpgrades = (u: UpgradeLevels) => write('hr_upgrades', u);

// ---------- Stats and missions ----------
export interface Stats {
  races: number;
  wins: number;
  podiums: number;
  overtakes: number;
  driftTurbos: number;
  perfectStarts: number;
}
const EMPTY_STATS: Stats = { races: 0, wins: 0, podiums: 0, overtakes: 0, driftTurbos: 0, perfectStarts: 0 };
export const getStats = (): Stats => ({ ...EMPTY_STATS, ...read<Partial<Stats>>('hr_stats', {}) });
export const recordRace = (r: { rank: number; overtakes: number; driftTurbos: number; counted: boolean }) => {
  if (!r.counted) return;
  const s = getStats();
  s.races += 1;
  if (r.rank === 1) s.wins += 1;
  if (r.rank <= 3) s.podiums += 1;
  s.overtakes += r.overtakes;
  s.driftTurbos += r.driftTurbos;
  write('hr_stats', s);
};
export const addPerfectStart = () => {
  const s = getStats();
  s.perfectStarts += 1;
  write('hr_stats', s);
};

export interface Mission {
  id: string;
  title: string;
  target: number;
  reward: number;
  value: (s: Stats) => number;
}
export const MISSIONS: Mission[] = [
  { id: 'm_races', title: 'كمّل ٥ سباقات', target: 5, reward: 80, value: (s) => s.races },
  { id: 'm_over', title: 'اتخطّى ١٥ عربية', target: 15, reward: 70, value: (s) => s.overtakes },
  { id: 'm_drift', title: 'اعمل ٥ تيربو دريفت', target: 5, reward: 70, value: (s) => s.driftTurbos },
  { id: 'm_start', title: 'انطلاقة مثالية ٣ مرات', target: 3, reward: 60, value: (s) => s.perfectStarts },
  { id: 'm_win', title: 'اربح ٣ سباقات', target: 3, reward: 150, value: (s) => s.wins },
];
export const getClaimed = (): string[] => read<string[]>('hr_claimed', []);
export const claimMission = (id: string): number => {
  const m = MISSIONS.find((x) => x.id === id);
  const claimed = getClaimed();
  if (!m || claimed.includes(id) || m.value(getStats()) < m.target) return 0;
  write('hr_claimed', [...claimed, id]);
  return m.reward;
};

export interface BestRunInfo {
  time: number;
}
export const getBestTime = (env: string): number | null => {
  const b = read<BestRunInfo | null>('hr_best_' + env, null);
  return b && typeof b.time === 'number' ? b.time : null;
};

// ---------- Perfect launch ----------
let goAt = 0;
let launchUsed = false;
export const markGo = () => {
  goAt = performance.now();
  launchUsed = false;
};
/** Returns true if the first gas press landed within 0.6 s after GO. */
export const checkPerfectLaunch = (): boolean => {
  if (launchUsed || goAt === 0) return false;
  launchUsed = true;
  const dt = performance.now() - goAt;
  return dt >= 0 && dt <= 600;
};

// ---------- Apply to a fresh race ----------
export function applyRaceExtras(cars: Car[], localId: string, mode: SpecialMode): Car[] {
  const up = getUpgrades();
  const paint = getPaint();
  let out = cars.map((c) => {
    if (c.id === localId) {
      const n: Car = { ...c };
      n.maxSpeed = Math.round(c.maxSpeed + up.engine * 4);
      n.acceleration = c.acceleration + up.engine * 2.2;
      n.cornering = c.cornering + up.grip * 0.012;
      n.stability = c.stability + up.grip * 0.01;
      n.brakePower = Math.round(c.brakePower * (1 + up.brakes * 0.08));
      if (paint.primary) {
        n.teamColorHex = paint.primary;
        n.teamSecondaryHex = paint.secondary;
        n.colorHex = paint.primary;
        n.secondaryHex = paint.secondary;
      }
      return n;
    }
    if (mode === 'PRO') {
      const m = MODE_RULES.PRO.aiSpeedMult;
      return { ...c, maxSpeed: Math.round(c.maxSpeed * m), acceleration: c.acceleration * m, cornering: c.cornering * 1.03 };
    }
    return c;
  });
  if (mode === 'TIME_ATTACK') out = out.filter((c) => c.id === localId);
  return out;
}

/** Saves a new best time (seconds) for an environment. Returns true when it is a new record. */
export const recordBestTime = (env: string, time: number): boolean => {
  const prev = getBestTime(env);
  if (prev !== null && prev <= time) return false;
  write('hr_best_' + env, { time });
  return true;
};

