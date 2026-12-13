/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VehicleDesignId } from '../game/vehicles';

const TOTAL_COINS_STORAGE_KEY = 'champions_race_total_coins_v1';
const UNLOCKED_VEHICLES_KEY = 'champions_race_unlocked_vehicles_v1';
const PROGRESSION_SEAL_KEY = 'champions_race_prog_seal_v1';
const PLAYER_PROFILE_KEY = 'champions_race_player_profile_v1';

export const DEFAULT_STARTER_VEHICLE_ID: VehicleDesignId = 'race_41';

const ALL_VEHICLE_IDS: readonly VehicleDesignId[] = [
  'race_41',
  'turbo_99',
  'falcon_x',
  'velocity_r',
  'nitro_v8',
  'apex_07',
  'storm_gt',
  'phantom_rs',
  'titan_r',
  'vortex_12',
  'blaze_f1',
  'thunder_x',
];

export const VEHICLE_UNLOCK_COSTS: Record<VehicleDesignId, number> = {
  race_41: 0,
  turbo_99: 0,
  falcon_x: 0,
  velocity_r: 0,
  nitro_v8: 0,
  apex_07: 0,
  storm_gt: 0,
  phantom_rs: 0,
  titan_r: 0,
  vortex_12: 0,
  blaze_f1: 0,
  thunder_x: 0,
};

export function isKnownVehicleId(id: string): id is VehicleDesignId {
  return (ALL_VEHICLE_IDS as readonly string[]).includes(id);
}

export function getVehicleUnlockCost(id: VehicleDesignId): number {
  return VEHICLE_UNLOCK_COSTS[id] ?? 0;
}

function fnv1aHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36).toUpperCase();
}

export function computeProgressionSeal(
  playerId: string,
  unlocked: VehicleDesignId[],
  coins: number
): string {
  const sorted = [...new Set(unlocked)].sort().join(',');
  return fnv1aHash(`HR-SEAL-V1|${playerId}|${sorted}|${Math.max(0, Math.floor(coins))}`);
}

function generatePlayerId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'P-';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export interface PlayerProfile {
  playerId: string;
  playerName: string;
}

export function getPlayerProfile(): PlayerProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { playerId: 'P-LOCAL01', playerName: 'متسابق' };
    }
    const raw = window.localStorage.getItem(PLAYER_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed.playerId && typeof parsed.playerId === 'string') {
        const cleanName =
          typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
            ? parsed.playerName.trim().slice(0, 16)
            : 'متسابق';
        return { playerId: parsed.playerId, playerName: cleanName };
      }
    }
    const fresh: PlayerProfile = { playerId: generatePlayerId(), playerName: 'متسابق' };
    window.localStorage.setItem(PLAYER_PROFILE_KEY, JSON.stringify(fresh));
    return fresh;
  } catch {
    return { playerId: 'P-LOCAL01', playerName: 'متسابق' };
  }
}

export function savePlayerName(name: string): PlayerProfile {
  const cur = getPlayerProfile();
  const cleanName = name.trim().slice(0, 16) || 'متسابق';
  const next = { ...cur, playerName: cleanName };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PLAYER_PROFILE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

function writeSeal(playerId: string, unlocked: VehicleDesignId[], coins: number) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const seal = computeProgressionSeal(playerId, unlocked, coins);
      window.localStorage.setItem(PROGRESSION_SEAL_KEY, seal);
    }
  } catch {
    // Ignore
  }
}

/**
 * Safely reads the player's persistent total coin balance from localStorage.
 */
export function getTotalCoins(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = window.localStorage.getItem(TOTAL_COINS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

/**
 * All 12 vehicles are currently unlocked and ready to race without restrictions.
 */
export function getUnlockedVehicles(): VehicleDesignId[] {
  return [...ALL_VEHICLE_IDS];
}

export function isVehicleUnlocked(id: VehicleDesignId): boolean {
  return isKnownVehicleId(id);
}

/**
 * Safely persists an updated total coin balance to localStorage and keeps progression seal synced.
 */
export function saveTotalCoins(total: number): number {
  const cleanTotal = Math.max(0, Math.floor(total));
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const profile = getPlayerProfile();
      const rawUnlocked = window.localStorage.getItem(UNLOCKED_VEHICLES_KEY);
      let unlocked: VehicleDesignId[] = [DEFAULT_STARTER_VEHICLE_ID];
      if (rawUnlocked) {
        const parsed = JSON.parse(rawUnlocked);
        if (Array.isArray(parsed)) {
          unlocked = parsed.filter((id): id is VehicleDesignId => typeof id === 'string' && isKnownVehicleId(id));
          if (!unlocked.includes(DEFAULT_STARTER_VEHICLE_ID)) unlocked.unshift(DEFAULT_STARTER_VEHICLE_ID);
        }
      }
      window.localStorage.setItem(TOTAL_COINS_STORAGE_KEY, String(cleanTotal));
      writeSeal(profile.playerId, unlocked, cleanTotal);
    }
  } catch {
    // Ignore storage quota or WebView restrictions cleanly
  }
  return cleanTotal;
}

/**
 * Atomically increments the persisted total coin balance by the earned race coins.
 */
export function addCoinsToBalance(earned: number): number {
  const cleanEarned = Math.max(0, Math.floor(earned));
  const current = getTotalCoins();
  return saveTotalCoins(current + cleanEarned);
}

/**
 * Purchases and permanently unlocks a vehicle with earned coins.
 */
export function unlockVehicleWithCoins(vehicleId: VehicleDesignId): {
  success: boolean;
  totalCoins: number;
  unlocked: VehicleDesignId[];
} {
  const unlocked = getUnlockedVehicles();
  const coins = getTotalCoins();
  if (unlocked.includes(vehicleId)) {
    return { success: true, totalCoins: coins, unlocked };
  }
  const cost = getVehicleUnlockCost(vehicleId);
  if (coins < cost) {
    return { success: false, totalCoins: coins, unlocked };
  }

  const nextCoins = coins - cost;
  const nextUnlocked: VehicleDesignId[] = [...unlocked, vehicleId];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const profile = getPlayerProfile();
      window.localStorage.setItem(UNLOCKED_VEHICLES_KEY, JSON.stringify(nextUnlocked));
      window.localStorage.setItem(TOTAL_COINS_STORAGE_KEY, String(nextCoins));
      writeSeal(profile.playerId, nextUnlocked, nextCoins);
    }
  } catch {
    // Ignore storage errors
  }
  return { success: true, totalCoins: nextCoins, unlocked: nextUnlocked };
}

/**
 * Host-authoritative validation of a participant's vehicle selection.
 * All 12 known vehicles are currently unlocked; unknown/corrupt IDs fall back to the default starter vehicle.
 */
export function validateParticipantVehicleSelection(
  _playerId: string,
  requestedVehicleId: string,
  _reportedUnlocked: string[],
  _reportedCoins: number,
  _reportedSeal: string
): { valid: boolean; approvedVehicleId: VehicleDesignId; reason?: string } {
  if (!isKnownVehicleId(requestedVehicleId)) {
    return { valid: false, approvedVehicleId: DEFAULT_STARTER_VEHICLE_ID, reason: 'UNKNOWN_VEHICLE_ID' };
  }
  return { valid: true, approvedVehicleId: requestedVehicleId };
}
