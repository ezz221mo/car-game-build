/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AIPersonality,
  AIState,
  BranchRouteType,
  BranchZone,
  Car,
  CarId,
  Coin,
  CoinPopup,
  EnvironmentType,
  HazardKind,
  ImpactEffect,
  MultiplayerMode,
  Obstacle,
  PowerUp,
  Projectile,
  RaceFormat,
  RaceResult,
  TeamColorId,
  TeamColorOption,
  TeamId,
  TrackHazard,
  TrackScenery,
} from '../types';
import { getBiomeConfig } from './biomes';
import { MODE_RULES, type SpecialMode } from './extras';
import {
  BRANCH_OFFSET_METERS,
  CIRCUIT_TOTAL_DISTANCE,
  GRID_COLS_XNORM,
  GRID_ROWS_DIST,
  ROAD_HALF_WIDTH_METERS,
  START_LINE_DISTANCE,
  TRACK_CORNERS,
  generateBranchZones,
  getBranchGeometryAt,
  getBranchZoneAt,
  getRightExtensionNormAt,
  getRouteProgressRate,
  getTrackSampleAt,
  getUpcomingCornerWarning,
} from './track';
import { VEHICLES, VehicleDesignId, getVehicleById } from './vehicles';
import { getTeamColorById } from './teams';
import {
  ProjectilePool,
  SHIELD_CONFIG,
  STANDARD_OBSTACLE_HP,
  WEAPON_CONFIGS,
  WeaponConfig,
  getWeaponForVehicle,
} from './weapons';

export const TRACK_TOTAL_DISTANCE = CIRCUIT_TOTAL_DISTANCE; // 25,000 meters (25 km)
export const TOTAL_RACERS = 12;

// Skill turbo (local player only): drifting through corners and clean overtakes charge a short speed bonus.
export const SKILL = { driftCharge: 0, boostTimer: 0, boostMax: 0, lastEvent: '' as '' | 'drift' | 'overtake', eventT: 0, overtakes: 0, drifts: 0 };
const skillPrevAhead = new Map<string, boolean>();
export function resetSkillState() {
  SKILL.driftCharge = 0;
  SKILL.boostTimer = 0;
  SKILL.boostMax = 0;
  SKILL.lastEvent = '';
  SKILL.eventT = 0;
  SKILL.overtakes = 0;
  SKILL.drifts = 0;
  skillPrevAhead.clear();
}

export const BOOST_CONFIG = {
  maxStackLevel: 3,
  baseDuration: 7.5,
  stackExtendDuration: 2.5,
  maxDuration: 10.5,
  levelBonusRatio: [0, 0.14, 0.23, 0.31],
  fuelBonusRatio: 0.08,
  fuelDuration: 3.0,
  totalTrackBoostPickups: 6, // Active global Turbo pool dynamically replenished ahead across 25 km
  totalTrackFuelPickups: 34, // Persistent Fuel canisters scaled cleanly for 25 km
  ammoMinPerRace: 4,
  ammoMaxPerRace: 12,
  shieldMinPerRace: 4,
  shieldMaxPerRace: 6,
  electricShieldMinPerRace: 2,
  electricShieldMaxPerRace: 3,
};

export const STATIC_OBSTACLE_COLLISION_CONFIG = {
  directBackoffMeters: 15,
  grazeBackoffMeters: 8,
  recoveryDurationSec: 0.24,
  postImpactInvulnSec: 1.05,
  minSafeClearLaneDelta: 0.28,
  destructibleSpeedRetention: 0.56,
  indestructibleSpeedRetention: 0.44,
};

/**
 * Binary-search O(log N + K) range query for distance-sorted arrays across 25 km tracks.
 */
export function findDistanceWindow<T>(
  sortedArr: readonly T[],
  minD: number,
  maxD: number,
  getDist: (item: T) => number
): T[] {
  const n = sortedArr.length;
  if (n === 0 || maxD < minD) return [];

  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (getDist(sortedArr[mid]) < minD) lo = mid + 1;
    else hi = mid;
  }

  const out: T[] = [];
  for (let i = lo; i < n; i++) {
    const item = sortedArr[i];
    if (getDist(item) > maxD) break;
    out.push(item);
  }
  return out;
}

/**
 * Podium Rewards (calculated completely separately from track coins and strictly for Free-for-All / Solo):
 * - Full Race: 1st = 150, 2nd = 100, 3rd = 50, 4th..12th = 0
 * - 1v1: 1st = 150, 2nd = 100
 */
export function getPodiumReward(rank: number, raceFormat: RaceFormat): number {
  if (raceFormat === '1v1') {
    if (rank === 1) return 150;
    if (rank === 2) return 100;
    return 0;
  }
  if (rank === 1) return 150;
  if (rank === 2) return 100;
  if (rank === 3) return 50;
  return 0;
}

const AI_PERSONALITIES: AIPersonality[] = [
  'speedster',
  'balanced',
  'opportunist',
  'cautious',
  'aggressive',
];

const CAR_IDS: CarId[] = [
  'player',
  'ai1',
  'ai2',
  'ai3',
  'ai4',
  'ai5',
  'ai6',
  'ai7',
  'ai8',
  'ai9',
  'ai10',
  'ai11',
];

let last1v1RivalId: VehicleDesignId | null = null;
let lastPlayerGridSlot: number | null = null;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function isNearCorner(distance: number, marginMeters: number = 32): boolean {
  return TRACK_CORNERS.some(
    (c) => distance >= c.start - marginMeters && distance <= c.end + marginMeters
  );
}

export function getGridCoordinatesForSlot(slotIdx: number): { xNorm: number; distance: number } {
  const safeSlot = Math.max(0, Math.min(TOTAL_RACERS - 1, Math.floor(slotIdx)));
  const row = Math.floor(safeSlot / 4);
  const col = safeSlot % 4;
  return {
    xNorm: GRID_COLS_XNORM[col],
    distance: GRID_ROWS_DIST[row],
  };
}

function createBaseCombatState(weaponCfg: WeaponConfig, aiIndex: number) {
  return {
    weaponId: weaponCfg.id,
    ammo: weaponCfg.maxAmmo,
    maxAmmo: weaponCfg.maxAmmo,
    fireCooldown: 0,
    shieldCharges: 0,
    shieldTimer: 0,
    electricShieldCharges: 0,
    electricShieldTimer: 0,
    electricShockCooldown: 0,
    manualTurboCooldown: 0,
    hitSlowTimer: 0,
    hitSlowFactor: 1,
    electricShockTimer: 0,
    damageFlashTimer: 0,
    activeBranchZoneId: null as number | null,
    activeBranchIndex: null as number | null,
    activeRouteType: null as BranchRouteType | null,
    shortcutCheckpointDist: 0,
    aiCombatTimer: aiIndex >= 0 ? 0.65 + (aiIndex % 5) * 0.25 : 0,
  };
}

export function createInitialCars(
  playerVehicleId: VehicleDesignId = 'race_41',
  raceFormat: RaceFormat = 'FULL_RACE',
  options?: {
    forcedPlayerGridSlot?: number;
    forcedRivalVehicleId?: VehicleDesignId;
    forcedPlayerOnLeft?: boolean;
    rivalDisplayName?: string;
    playerDisplayName?: string;
    showPlayerNames?: boolean;
  }
): Car[] {
  const playerSpec = getVehicleById(playerVehicleId);
  const otherSpecs = VEHICLES.filter((v) => v.id !== playerSpec.id);
  const racerCount = raceFormat === '1v1' ? 2 : TOTAL_RACERS;

  const slotList: Array<{
    id: CarId;
    spec: typeof playerSpec;
    xNorm: number;
    distance: number;
    aiIndex: number;
  }> = [];

  if (raceFormat === '1v1') {
    let rivalSpec =
      options?.forcedRivalVehicleId
        ? getVehicleById(options.forcedRivalVehicleId)
        : undefined;
    if (!rivalSpec) {
      const pool =
        otherSpecs.length > 1 && last1v1RivalId
          ? otherSpecs.filter((v) => v.id !== last1v1RivalId)
          : otherSpecs;
      rivalSpec = pool[Math.floor(Math.random() * pool.length)] || otherSpecs[0];
    }
    last1v1RivalId = rivalSpec.id;

    const playerLeft =
      options?.forcedPlayerOnLeft !== undefined
        ? options.forcedPlayerOnLeft
        : Math.random() < 0.5;
    slotList.push({
      id: 'player',
      spec: playerSpec,
      xNorm: playerLeft ? -0.22 : 0.22,
      distance: GRID_ROWS_DIST[0],
      aiIndex: -1,
    });
    slotList.push({
      id: 'ai1',
      spec: rivalSpec,
      xNorm: playerLeft ? 0.22 : -0.22,
      distance: GRID_ROWS_DIST[0],
      aiIndex: 0,
    });
  } else {
    let playerGridSlot =
      options?.forcedPlayerGridSlot !== undefined
        ? clamp(Math.floor(options.forcedPlayerGridSlot), 0, TOTAL_RACERS - 1)
        : Math.floor(Math.random() * TOTAL_RACERS);
    if (
      options?.forcedPlayerGridSlot === undefined &&
      lastPlayerGridSlot !== null &&
      playerGridSlot === lastPlayerGridSlot
    ) {
      playerGridSlot = (playerGridSlot + 1 + Math.floor(Math.random() * 5)) % TOTAL_RACERS;
    }
    lastPlayerGridSlot = playerGridSlot;

    const shuffledOpponents = shuffleArray(otherSpecs);

    let aiCursor = 0;
    for (let slotIdx = 0; slotIdx < TOTAL_RACERS; slotIdx++) {
      const { xNorm, distance } = getGridCoordinatesForSlot(slotIdx);

      if (slotIdx === playerGridSlot) {
        slotList.push({
          id: 'player',
          spec: playerSpec,
          xNorm,
          distance,
          aiIndex: -1,
        });
      } else {
        const aiId = CAR_IDS[aiCursor + 1];
        const aiSpec = shuffledOpponents[aiCursor % shuffledOpponents.length];
        slotList.push({
          id: aiId,
          spec: aiSpec,
          xNorm,
          distance,
          aiIndex: aiCursor,
        });
        aiCursor++;
      }
    }
  }

  const trackDistance = TRACK_TOTAL_DISTANCE;
  const cars: Car[] = [];
  const playerTierNorm = clamp((playerSpec.tier - 1) / Math.max(1, VEHICLES.length - 1), 0, 1);
  const aiBracketOrder = shuffleArray([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  for (let i = 0; i < racerCount; i++) {
    const entry = slotList[i];
    const isPlayer = entry.id === 'player';
    const personality = isPlayer
      ? undefined
      : AI_PERSONALITIES[entry.aiIndex % AI_PERSONALITIES.length];

    const spec = entry.spec;
    const weaponCfg = getWeaponForVehicle(spec.id);

    let carMaxSpeed = spec.maxSpeed;
    let carAcceleration = spec.acceleration;
    let carCornering = spec.cornering;
    let skillBias = 1.0;

    if (!isPlayer) {
      const specTierNorm = clamp((spec.tier - 1) / Math.max(1, VEHICLES.length - 1), 0, 1);
      const specSpeedFlavor = (specTierNorm - playerTierNorm) * 8;
      const specAccelFlavor = (specTierNorm - playerTierNorm) * 4;
      const upgradeEdge = 1 - playerTierNorm * 0.022;

      if (raceFormat === '1v1') {
        carMaxSpeed = Math.round(
          clamp(playerSpec.maxSpeed * 0.995 * upgradeEdge + specSpeedFlavor * 0.6, 365, 458)
        );
        carAcceleration = Math.round(
          clamp(playerSpec.acceleration * 0.98 * upgradeEdge + specAccelFlavor * 0.5, 62, 96)
        );
        carCornering = clamp((spec.cornering + playerSpec.cornering) * 0.5, 0.88, 1.15);
        skillBias = 0.962 + Math.random() * 0.018;
      } else {
        const bracket = aiBracketOrder[entry.aiIndex % aiBracketOrder.length];
        if (bracket <= 1) {
          carMaxSpeed = Math.round(
            clamp(playerSpec.maxSpeed * 1.005 * upgradeEdge + specSpeedFlavor * 0.5, 370, 456)
          );
          carAcceleration = Math.round(
            clamp(playerSpec.acceleration * 1.0 * upgradeEdge + specAccelFlavor * 0.4, 64, 96)
          );
          skillBias = 0.955 + Math.random() * 0.026;
        } else if (bracket <= 6) {
          carMaxSpeed = Math.round(
            clamp(playerSpec.maxSpeed * 0.978 * upgradeEdge + specSpeedFlavor * 0.55, 362, 450)
          );
          carAcceleration = Math.round(
            clamp(playerSpec.acceleration * 0.965 * upgradeEdge + specAccelFlavor * 0.45, 60, 93)
          );
          skillBias = 0.922 + Math.random() * 0.032;
        } else {
          carMaxSpeed = Math.round(
            clamp(playerSpec.maxSpeed * 0.945 * upgradeEdge + specSpeedFlavor * 0.5, 354, 442)
          );
          carAcceleration = Math.round(
            clamp(playerSpec.acceleration * 0.93 * upgradeEdge + specAccelFlavor * 0.45, 58, 90)
          );
          skillBias = 0.892 + Math.random() * 0.028;
        }
        carCornering = clamp(playerSpec.cornering * 0.65 + spec.cornering * 0.35, 0.88, 1.14);
      }
    }

    cars.push({
      id: entry.id,
      vehicleId: spec.id,
      name: isPlayer ? options?.playerDisplayName || 'أنت' : options?.rivalDisplayName || spec.name,
      vehicleName: spec.name,
      colorHex: spec.primaryHex,
      secondaryHex: spec.secondaryHex,
      lightHex: spec.lightHex,
      accentHex: spec.accentHex,
      showNameplate: Boolean(options?.showPlayerNames),
      xNorm: entry.xNorm,
      targetXNorm: entry.xNorm,
      headingOffset: 0,
      lateralVel: 0,
      leanAngle: 0,
      speed: 0,
      maxSpeed: carMaxSpeed,
      acceleration: carAcceleration,
      brakePower: Math.max(210, Math.round(carMaxSpeed * 0.68)),
      handling: spec.handling,
      steeringResponse: spec.steeringResponse,
      steeringPrecision: spec.steeringPrecision,
      stability: spec.stability,
      cornering: carCornering,
      gripRecovery: spec.gripRecovery,
      boostEfficiency: spec.boostEfficiency,
      distance: entry.distance,
      progress: entry.distance / trackDistance,
      finished: false,
      finishTime: null,
      finishRank: null,
      wheelRotation: 0,
      engineVibe: 0,
      isBlinking: false,
      blinkTimer: 0,
      recoveryTimer: 0,
      barrierHitCooldown: 0,
      boostTimer: 0,
      boostLevel: 0,
      fuelBoostTimer: 0,
      collisionCooldown: 0,
      impactTimer: 0,
      ...createBaseCombatState(weaponCfg, entry.aiIndex),
      aiPersonality: personality,
      aiState: isPlayer ? undefined : 'HOLD_LINE',
      aiReactionTimer: isPlayer ? 0 : 0.12 + (entry.aiIndex % 4) * 0.03,
      aiSkillBias: skillBias,
      aiMistakeTimer: 0,
      exhaustParticles: [],
    });
  }

  return cars;
}

export interface MultiplayerRosterInput {
  playerId: string;
  name: string;
  slotIndex: number;
  vehicleId: VehicleDesignId;
  teamId?: TeamId;
}

/**
 * Spawns 2..12 real human multiplayer racers onto their assigned 12-grid starting slots.
 * Preserves each player's own vehicle model/stats & unique weapon while applying Team colors when in Team Racing.
 */
export function createMultiplayerCars(
  roster: MultiplayerRosterInput[],
  options: {
    mpMode: MultiplayerMode;
    teamAColorId?: TeamColorId;
    teamBColorId?: TeamColorId;
    showPlayerNames?: boolean;
  }
): Car[] {
  const isTeam = options.mpMode === 'TEAM';
  const teamAColor: TeamColorOption | undefined = isTeam
    ? getTeamColorById(options.teamAColorId || 'crimson')
    : undefined;
  const teamBColor: TeamColorOption | undefined = isTeam
    ? getTeamColorById(options.teamBColorId || 'cobalt')
    : undefined;

  const trackDistance = TRACK_TOTAL_DISTANCE;
  return roster.slice(0, TOTAL_RACERS).map((member, idx) => {
    const spec = getVehicleById(member.vehicleId);
    const weaponCfg = getWeaponForVehicle(spec.id);
    const slot = getGridCoordinatesForSlot(
      Number.isFinite(member.slotIndex) ? member.slotIndex : idx
    );
    const teamColor =
      isTeam && member.teamId === 'A'
        ? teamAColor
        : isTeam && member.teamId === 'B'
        ? teamBColor
        : undefined;

    return {
      id: member.playerId,
      vehicleId: spec.id,
      name: member.name || spec.name,
      vehicleName: spec.name,
      colorHex: teamColor ? teamColor.primaryHex : spec.primaryHex,
      secondaryHex: teamColor ? teamColor.secondaryHex : spec.secondaryHex,
      lightHex: teamColor ? teamColor.lightHex : spec.lightHex,
      accentHex: teamColor ? teamColor.accentHex : spec.accentHex,
      teamId: isTeam ? member.teamId : undefined,
      teamColorHex: teamColor?.primaryHex,
      teamSecondaryHex: teamColor?.secondaryHex,
      teamLightHex: teamColor?.lightHex,
      showNameplate: options.showPlayerNames ?? true,
      xNorm: slot.xNorm,
      targetXNorm: slot.xNorm,
      headingOffset: 0,
      lateralVel: 0,
      leanAngle: 0,
      speed: 0,
      maxSpeed: spec.maxSpeed,
      acceleration: spec.acceleration,
      brakePower: Math.max(210, Math.round(spec.maxSpeed * 0.68)),
      handling: spec.handling,
      steeringResponse: spec.steeringResponse,
      steeringPrecision: spec.steeringPrecision,
      stability: spec.stability,
      cornering: spec.cornering,
      gripRecovery: spec.gripRecovery,
      boostEfficiency: spec.boostEfficiency,
      distance: slot.distance,
      progress: slot.distance / trackDistance,
      finished: false,
      finishTime: null,
      finishRank: null,
      wheelRotation: 0,
      engineVibe: 0,
      isBlinking: false,
      blinkTimer: 0,
      recoveryTimer: 0,
      barrierHitCooldown: 0,
      boostTimer: 0,
      boostLevel: 0,
      fuelBoostTimer: 0,
      collisionCooldown: 0,
      impactTimer: 0,
      ...createBaseCombatState(weaponCfg, -1),
      exhaustParticles: [],
    };
  });
}

export function generateScenery(
  trackDistance: number,
  env: EnvironmentType,
  rng: () => number = Math.random
): TrackScenery[] {
  const biome = getBiomeConfig(env);
  const items: TrackScenery[] = [];
  const step = 36;
  const count = Math.floor(trackDistance / step);

  for (let i = 0; i < count; i++) {
    const baseY = i * step;
    const leftKind =
      biome.sceneryTypes[Math.floor(rng() * biome.sceneryTypes.length)];
    const rightKind =
      biome.sceneryTypes[Math.floor(rng() * biome.sceneryTypes.length)];

    items.push({
      y: baseY + rng() * 10,
      type: leftKind,
      side: 'left',
      variant: i % 3,
      offset: 28 + rng() * 30,
    });

    items.push({
      y: baseY + 12 + rng() * 10,
      type: rightKind,
      side: 'right',
      variant: (i + 1) % 3,
      offset: 28 + rng() * 30,
    });
  }

  items.sort((a, b) => a.y - b.y);
  return items;
}

/**
 * Generates obstacles across the 25 km main circuit AND across the 3 branching roads.
 * - Destructible obstacles have 100 HP.
 * - Indestructible hardened obstacles appear periodically (including on Shortcuts) so steering stays vital.
 * - Sorted ascending by `distance` for O(log N) binary-search window slicing.
 */
export function generateObstacles(
  trackDistance: number,
  env: EnvironmentType,
  maxSpeedKmH: number = 415,
  rng: () => number = Math.random,
  options?: { isTeamRace?: boolean; branchZones?: BranchZone[] }
): Obstacle[] {
  const biome = getBiomeConfig(env);
  const obstacles: Obstacle[] = [];
  const isTeamRace = Boolean(options?.isTeamRace);
  const branchZones = options?.branchZones || [];

  const speedScale = Math.max(1.12, Math.min(1.48, maxSpeedKmH / 345));
  let d = 260;
  let idCounter = 0;

  const laneZones = [-0.66, -0.32, 0, 0.32, 0.66];

  const makeObs = (
    xNorm: number,
    dist: number,
    variant: number,
    opts?: { destructible?: boolean; branchIndex?: number | null; isShortcutHazard?: boolean }
  ): Obstacle => {
    const destructible = opts?.destructible ?? variant !== 2;
    return {
      id: `obs-${idCounter++}`,
      xNorm,
      distance: dist,
      type: biome.obstacleType,
      variant,
      hit: false,
      destructible,
      hp: destructible ? STANDARD_OBSTACLE_HP : 9999,
      maxHp: destructible ? STANDARD_OBSTACLE_HP : 9999,
      branchIndex: opts?.branchIndex ?? null,
      isShortcutHazard: opts?.isShortcutHazard ?? false,
    };
  };

  while (d < trackDistance - 260) {
    const zone = getBranchZoneAt(d, branchZones);

    if (zone) {
      // Branching section: strictly differentiate route obstacle identity across SHORTCUT, BALANCED, LONG
      if (d >= zone.commitDist + 65 && d <= zone.mergeStartDist - 70) {
        for (let bIdx = 0; bIdx < 3; bIdx++) {
          const rType = zone.branchRoutes[bIdx];
          if (rType === 'SHORTCUT') {
            // SHORTCUT: Moving & timed hazards (generateHazards) are the PRIMARY challenge — zero static clutter!
            continue;
          } else if (rType === 'BALANCED') {
            // BALANCED: Moderate mix of static destructible/indestructible obstacles
            if (rng() < 0.72) {
              const lx = laneZones[Math.floor(rng() * laneZones.length)];
              const indest = rng() < 0.2;
              obstacles.push(
                makeObs(lx, d + (rng() * 14 - 7), indest ? 2 : idCounter % 2, {
                  destructible: !indest,
                  branchIndex: bIdx,
                })
              );
            }
          } else {
            // LONG: Reward-focused safe lane with only rare breakable crates
            if (rng() < 0.24) {
              const lx = laneZones[Math.floor(rng() * laneZones.length)];
              obstacles.push(
                makeObs(lx, d + (rng() * 16 - 8), idCounter % 2, {
                  destructible: true,
                  branchIndex: bIdx,
                })
              );
            }
          }
        }
        d += 136 + rng() * 38;
        continue;
      }
      // Keep branch split/merge transition clean so steering forks smoothly
      d += 95;
      continue;
    }

    if (!isNearCorner(d, 44)) {
      if (
        isTeamRace &&
        idCounter % 3 === 1 &&
        d + 58 < trackDistance - 240 &&
        !isNearCorner(d + 58, 44) &&
        !getBranchZoneAt(d + 58, branchZones)
      ) {
        const sideFirst = idCounter % 2 === 0 ? -0.52 : 0.52;
        const sideSecond = -sideFirst * 0.85;
        obstacles.push(makeObs(sideFirst, d, idCounter % 3, { destructible: true }));
        obstacles.push(makeObs(sideSecond, d + 48, idCounter % 2, { destructible: true }));
      } else {
        const primaryLane =
          laneZones[(idCounter * 3 + Math.floor(rng() * 5)) % laneZones.length];
        const firstX = clamp(primaryLane + (rng() * 0.12 - 0.06), -0.74, 0.74);
        const firstIndest = rng() < 0.22;

        obstacles.push(
          makeObs(firstX, d + (rng() * 12 - 6), firstIndest ? 2 : idCounter % 2, {
            destructible: !firstIndest,
          })
        );

        const secondChance = isTeamRace ? 0.48 : 0.34;
        if (rng() < secondChance) {
          const safeCandidates = laneZones.filter((lx) => Math.abs(lx - firstX) >= 0.72);
          if (safeCandidates.length > 0) {
            const secondX = safeCandidates[Math.floor(rng() * safeCandidates.length)];
            obstacles.push(
              makeObs(secondX, d + (rng() * 14 - 7), idCounter % 2, {
                destructible: true,
              })
            );
          }
        }
      }
    }

    const baseStep = isTeamRace ? 136 + rng() * 48 : 148 + rng() * 54;
    d += baseStep * speedScale;
  }

  obstacles.sort((a, b) => a.distance - b.distance);
  return obstacles;
}

/**
 * Evaluates deterministic hazard state at any elapsedTime so Client/Host/AI sync identically.
 */
export function getHazardRuntimeState(
  hazard: TrackHazard,
  elapsedTime: number
): {
  activeXNorm: number;
  halfWidthNorm: number;
  isDangerous: boolean;
  phase: 'IDLE' | 'WARNING' | 'ACTIVE' | 'RETRACT';
  progress: number;
} {
  const t = elapsedTime + hazard.phaseSec;

  switch (hazard.kind) {
    case 'moving_blocker': {
      const span = hazard.moveSpanNorm ?? 0.46;
      const spd = hazard.cycleSpeed ?? 1.65;
      const cx = clamp(hazard.xNorm + Math.sin(t * spd) * span, -0.82, 0.82);
      return {
        activeXNorm: cx,
        halfWidthNorm: hazard.halfWidthNorm,
        isDangerous: true,
        phase: 'ACTIVE',
        progress: (Math.sin(t * spd) + 1) * 0.5,
      };
    }

    case 'ground_spikes': {
      // Exact cycle: 0..2.6 HIDDEN (safe) -> 2.6..3.3 WARNING -> 3.3..6.3 ACTIVE (3.0s) -> 6.3..6.5 RETRACT
      const cycle = ((t % 6.5) + 6.5) % 6.5;
      if (cycle < 2.6) {
        return {
          activeXNorm: hazard.xNorm,
          halfWidthNorm: hazard.halfWidthNorm,
          isDangerous: false,
          phase: 'IDLE',
          progress: cycle / 2.6,
        };
      }
      if (cycle < 3.3) {
        return {
          activeXNorm: hazard.xNorm,
          halfWidthNorm: hazard.halfWidthNorm,
          isDangerous: false,
          phase: 'WARNING',
          progress: (cycle - 2.6) / 0.7,
        };
      }
      if (cycle < 6.3) {
        return {
          activeXNorm: hazard.xNorm,
          halfWidthNorm: hazard.halfWidthNorm,
          isDangerous: true,
          phase: 'ACTIVE',
          progress: (cycle - 3.3) / 3.0,
        };
      }
      return {
        activeXNorm: hazard.xNorm,
        halfWidthNorm: hazard.halfWidthNorm,
        isDangerous: false,
        phase: 'RETRACT',
        progress: (cycle - 6.3) / 0.2,
      };
    }

    case 'laser_emitter': {
      // 4.2s cycle: 0..2.1 IDLE -> 2.1..2.85 WARNING telegraph -> 2.85..3.85 ACTIVE laser beam -> 3.85..4.2 IDLE
      const cycle = ((t % 4.2) + 4.2) % 4.2;
      const side = hazard.side || 'left';
      const innerEdge = hazard.xNorm;
      const outerEdge = side === 'left' ? -0.92 : 0.92;
      const beamCenter = (outerEdge + innerEdge) * 0.5;
      const beamHalfW = Math.max(0.14, Math.abs(innerEdge - outerEdge) * 0.5);

      if (cycle >= 2.1 && cycle < 2.85) {
        return {
          activeXNorm: beamCenter,
          halfWidthNorm: beamHalfW,
          isDangerous: false,
          phase: 'WARNING',
          progress: (cycle - 2.1) / 0.75,
        };
      }
      if (cycle >= 2.85 && cycle < 3.85) {
        return {
          activeXNorm: beamCenter,
          halfWidthNorm: beamHalfW,
          isDangerous: true,
          phase: 'ACTIVE',
          progress: (cycle - 2.85) / 1.0,
        };
      }
      return {
        activeXNorm: beamCenter,
        halfWidthNorm: beamHalfW,
        isDangerous: false,
        phase: 'IDLE',
        progress: 0,
      };
    }

    case 'rotating_barrier': {
      const spd = hazard.cycleSpeed ?? 2.15;
      const angle = t * spd;
      const sweepFactor = Math.abs(Math.cos(angle));
      const curHalfW = Math.max(0.05, hazard.halfWidthNorm * sweepFactor);
      return {
        activeXNorm: hazard.xNorm,
        halfWidthNorm: curHalfW,
        isDangerous: sweepFactor > 0.26,
        phase: sweepFactor > 0.26 ? 'ACTIVE' : 'RETRACT',
        progress: ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2),
      };
    }

  }
}

/**
 * Generates dynamic track hazards across the 25 km course & branching shortcuts.
 */
export function generateHazards(
  trackDistance: number,
  env: EnvironmentType,
  branchZones: BranchZone[] = [],
  rng: () => number = Math.random
): TrackHazard[] {
  const hazards: TrackHazard[] = [];
  let hId = 0;

  const mainKinds: HazardKind[] = [
    'laser_emitter',
    'moving_blocker',
    'ground_spikes',
    'rotating_barrier',
  ];

  // 1. Main-track hazards well spaced across straights across 25 km
  let d = 460;
  while (d < trackDistance - 340) {
    const zone = getBranchZoneAt(d, branchZones);
    if (!zone && !isNearCorner(d, 55)) {
      let kind = mainKinds[(hId + Math.floor(rng() * mainKinds.length)) % mainKinds.length];
      if (env === 'FROZEN' && rng() < 0.25) kind = 'laser_emitter';
      if (env === 'DESERT' && rng() < 0.25) kind = 'moving_blocker';

      const side = rng() < 0.5 ? 'left' : 'right';
      const xCenter =
        kind === 'laser_emitter'
          ? side === 'left'
            ? -0.05 + rng() * 0.2
            : 0.05 - rng() * 0.2
          : (rng() - 0.5) * 1.1;

      hazards.push({
        id: `haz-${hId++}`,
        kind,
        distance: Math.round(d),
        xNorm: clamp(xCenter, -0.7, 0.7),
        halfWidthNorm:
          kind === 'ground_spikes'
            ? 0.22
            : kind === 'rotating_barrier'
            ? 0.26
            : 0.16,
        branchIndex: null,
        side,
        phaseSec: Math.round(rng() * 600) / 100,
        moveSpanNorm: kind === 'moving_blocker' ? 0.36 + rng() * 0.22 : undefined,
        cycleSpeed: kind === 'moving_blocker' ? 1.45 + rng() * 0.55 : kind === 'rotating_barrier' ? 1.85 + rng() * 0.65 : undefined,
        isShortcutHazard: false,
      });
    }
    d += 520 + rng() * 210;
  }

  // 2. Branch-zone hazards: SHORTCUT = Moving/Timed Hazard PRIMARY Challenge (7 per zone), BALANCED = Moderate (3), LONG = Clean (0)
  for (const z of branchZones) {
    for (let bIdx = 0; bIdx < 3; bIdx++) {
      const rType = z.branchRoutes[bIdx];
      if (rType === 'LONG') continue;

      const count = rType === 'SHORTCUT' ? 7 : 3;
      const spanStart = z.commitDist + (rType === 'SHORTCUT' ? 105 : 135);
      const spanEnd = z.mergeStartDist - (rType === 'SHORTCUT' ? 95 : 120);
      const step = (spanEnd - spanStart) / count;

      const shortcutSequence: HazardKind[] = [
        'moving_blocker',
        'laser_emitter',
        'ground_spikes',
        'rotating_barrier',
        'laser_emitter',
        'ground_spikes',
        'moving_blocker',
      ];
      const balancedSequence: HazardKind[] = [
        'ground_spikes',
        'moving_blocker',
        'rotating_barrier',
      ];

      for (let k = 0; k < count; k++) {
        const hd = spanStart + k * step + step * (0.22 + rng() * 0.46);
        const kind =
          rType === 'SHORTCUT'
            ? shortcutSequence[k % shortcutSequence.length]
            : balancedSequence[k % balancedSequence.length];
        const side = rng() < 0.5 ? 'left' : 'right';

        hazards.push({
          id: `haz-br-${hId++}`,
          kind,
          distance: Math.round(hd),
          xNorm:
            kind === 'laser_emitter'
              ? side === 'left'
                ? -0.08
                : 0.08
              : (rng() - 0.5) * 0.92,
          halfWidthNorm:
            kind === 'ground_spikes'
              ? 0.21
              : kind === 'rotating_barrier'
              ? 0.25
              : 0.17,
          branchIndex: bIdx,
          side,
          phaseSec: Math.round((k * 1.15 + rng() * 2.4) * 100) / 100,
          moveSpanNorm: kind === 'moving_blocker' ? 0.38 : undefined,
          cycleSpeed:
            kind === 'moving_blocker'
              ? rType === 'SHORTCUT'
                ? 1.95
                : 1.55
              : 2.1,
          isShortcutHazard: rType === 'SHORTCUT',
        });
      }
    }
  }

  hazards.sort((a, b) => a.distance - b.distance);
  return hazards;
}

const PICKUP_LANES = [-0.64, -0.32, 0, 0.32, 0.64] as const;

function nudgeClearOfCorner(dist: number, maxDist: number, marginMeters: number = 28): number {
  let candidate = dist;
  for (let attempt = 0; attempt < 4; attempt++) {
    const corner = TRACK_CORNERS.find(
      (c) => candidate >= c.start - marginMeters && candidate <= c.end + marginMeters
    );
    if (!corner) break;
    const afterEnd = corner.end + marginMeters + 16;
    const beforeStart = corner.start - marginMeters - 16;
    candidate = afterEnd <= maxDist ? afterEnd : Math.max(380, beforeStart);
  }
  return clamp(candidate, 360, maxDist);
}

function pickSafePickupLane(
  dist: number,
  preferredX: number,
  obstacles: Obstacle[],
  existingPowerups: PowerUp[],
  rng: () => number,
  branchIndex: number | null = null
): number {
  const localObs = findDistanceWindow(obstacles, dist - 48, dist + 48, (o) => o.distance);
  const isLaneBlocked = (lx: number) =>
    localObs.some(
      (o) =>
        !o.hit &&
        (o.branchIndex ?? null) === branchIndex &&
        Math.abs(o.distance - dist) < 44 &&
        Math.abs(o.xNorm - lx) < 0.38
    ) ||
    existingPowerups.some(
      (p) =>
        (p.branchIndex ?? null) === branchIndex &&
        Math.abs(p.distance - dist) < 40 &&
        Math.abs(p.xNorm - lx) < 0.36
    );

  if (!isLaneBlocked(preferredX)) {
    return preferredX;
  }

  const startOffset = Math.floor(rng() * PICKUP_LANES.length);
  for (let i = 0; i < PICKUP_LANES.length; i++) {
    const lx = PICKUP_LANES[(startOffset + i) % PICKUP_LANES.length];
    if (!isLaneBlocked(lx)) {
      return lx;
    }
  }
  return preferredX > 0 ? -0.45 : 0.45;
}

export interface TurboSpawnResult {
  powerup: PowerUp | null;
  nextDynamicPwId: number;
}

/**
 * Spawns a single new global Turbo pickup at a different future track position ahead,
 * fairly balanced around competing cars without rubber-banding or overlap.
 */
export function spawnReplacementTurboPickup(params: {
  claimedDistance: number;
  claimedXNorm: number;
  cars: Array<Pick<Car, 'id' | 'distance' | 'finished' | 'disconnected'>>;
  obstacles: Obstacle[];
  powerups: PowerUp[];
  trackDistance: number;
  nextDynamicPwId: number;
  branchZones?: BranchZone[];
  rng?: () => number;
}): TurboSpawnResult {
  const {
    claimedDistance,
    claimedXNorm,
    cars,
    obstacles,
    powerups,
    trackDistance,
    nextDynamicPwId,
    branchZones = [],
    rng = Math.random,
  } = params;

  const finishCutoff = trackDistance - 280;
  const activeCars = cars.filter((c) => !c.finished && !c.disconnected);
  const sortedDists = activeCars.map((c) => c.distance).sort((a, b) => a - b);
  const leaderDist = sortedDists.length > 0 ? sortedDists[sortedDists.length - 1] : claimedDistance;
  const medianDist =
    sortedDists.length > 0 ? sortedDists[Math.floor(sortedDists.length / 2)] : claimedDistance;
  const trailerDist = sortedDists.length > 0 ? sortedDists[0] : claimedDistance;

  if (
    claimedDistance >= finishCutoff - 180 &&
    leaderDist >= finishCutoff - 120 &&
    trailerDist >= finishCutoff - 360
  ) {
    return { powerup: null, nextDynamicPwId };
  }

  const activeBoosts = powerups.filter(
    (p) => p.type === 'speed_boost' && p.collectedBy.length === 0
  );

  const minForwardTarget =
    claimedDistance < finishCutoff - 420
      ? claimedDistance + 360
      : Math.max(420, medianDist + 300);
  const spreadLag = leaderDist - medianDist;
  const useMidPackAnchor =
    spreadLag > 280 && nextDynamicPwId % 2 === 1 && medianDist + 420 < finishCutoff - 180;
  const baseAnchor = useMidPackAnchor
    ? Math.max(minForwardTarget + 120, medianDist + 420)
    : Math.max(minForwardTarget + 160, leaderDist + 320);

  let chosenDist: number | null = null;
  const candidateOffsets = [0, 220, 440, 680, 940, 1220, 1540, -140];

  for (let i = 0; i < candidateOffsets.length; i++) {
    const jitter = (rng() - 0.5) * 110;
    const rawDist = baseAnchor + candidateOffsets[i] + jitter;
    if (rawDist < minForwardTarget || rawDist > finishCutoff) continue;

    const clearDist = nudgeClearOfCorner(rawDist, finishCutoff, 28);
    if (clearDist < minForwardTarget) continue;
    if (isNearCorner(clearDist, 24)) continue;
    if (getBranchZoneAt(clearDist, branchZones)) continue;

    const clustersBoost = activeBoosts.some((b) => Math.abs(b.distance - clearDist) < 220);
    const crowdsOther = powerups.some(
      (p) => p.type !== 'speed_boost' && Math.abs(p.distance - clearDist) < 55
    );
    if (!clustersBoost && !crowdsOther) {
      chosenDist = clearDist;
      break;
    }
  }

  if (chosenDist === null) {
    const minFallback = Math.min(finishCutoff - 80, Math.max(420, minForwardTarget));
    for (let d = minFallback; d <= finishCutoff; d += 140) {
      const clearDist = nudgeClearOfCorner(d, finishCutoff, 26);
      if (
        clearDist >= minForwardTarget &&
        !isNearCorner(clearDist, 22) &&
        !getBranchZoneAt(clearDist, branchZones) &&
        !activeBoosts.some((b) => Math.abs(b.distance - clearDist) < 160)
      ) {
        chosenDist = clearDist;
        break;
      }
    }
  }

  if (chosenDist === null) {
    return { powerup: null, nextDynamicPwId };
  }

  const altLanes = PICKUP_LANES.filter((lx) => Math.abs(lx - claimedXNorm) >= 0.35);
  const pool = altLanes.length > 0 ? altLanes : PICKUP_LANES;
  const preferredLane = pool[(nextDynamicPwId + Math.floor(rng() * pool.length)) % pool.length];
  const jitteredX = clamp(preferredLane + (rng() * 0.14 - 0.07), -0.68, 0.68);
  const safeX = pickSafePickupLane(chosenDist, jitteredX, obstacles, powerups, rng, null);

  const newPw: PowerUp = {
    id: `boost-dyn-${nextDynamicPwId}`,
    xNorm: safeX,
    distance: Math.round(chosenDist * 10) / 10,
    type: 'speed_boost',
    collectedBy: [],
    respawnTimer: 0,
    branchIndex: null,
  };

  return {
    powerup: newPw,
    nextDynamicPwId: nextDynamicPwId + 1,
  };
}

/**
 * Unified 25 km Pickup Spawner:
 * - 6 active Turbo pods (respawn ahead on claim)
 * - 34 persistent Fuel canisters (+ Long-route bonus fuel)
 * - 4..12 randomly rolled Ammo Canisters across the entire 25 km track
 * - 4..6 Standard Protection Shields
 * - 2..3 Electric Shields
 */
export function generatePowerUps(
  trackDistance: number,
  obstacles: Obstacle[] = [],
  rng: () => number = Math.random,
  branchZones: BranchZone[] = []
): PowerUp[] {
  const powerups: PowerUp[] = [];
  let idCounter = 0;

  const snapOutsideBranchSplit = (d: number): { dist: number; branchIdx: number | null } => {
    const z = getBranchZoneAt(d, branchZones);
    if (!z) return { dist: d, branchIdx: null };
    if (d >= z.commitDist + 75 && d <= z.mergeStartDist - 75) {
      const bIdx = Math.floor(rng() * 3);
      return { dist: d, branchIdx: bIdx };
    }
    return {
      dist: Math.min(trackDistance - 300, z.mergeEndDist + 90),
      branchIdx: null,
    };
  };

  // 1. Initial active pool of global Turbos
  const boostCount = BOOST_CONFIG.totalTrackBoostPickups;
  const usableStart = trackDistance * 0.03;
  const usableEnd = trackDistance * 0.78;
  const sectorSpan = (usableEnd - usableStart) / boostCount;

  for (let i = 0; i < boostCount; i++) {
    const sectorStart = usableStart + i * sectorSpan;
    const rawDist = sectorStart + sectorSpan * (0.24 + rng() * 0.48);
    let dist = nudgeClearOfCorner(rawDist, trackDistance - 320, 26);
    if (getBranchZoneAt(dist, branchZones)) {
      const z = getBranchZoneAt(dist, branchZones)!;
      dist = Math.min(trackDistance - 320, z.mergeEndDist + 85);
    }

    const lanePref = PICKUP_LANES[(i * 2 + Math.floor(rng() * 3)) % PICKUP_LANES.length];
    const xNorm = pickSafePickupLane(
      dist,
      clamp(lanePref + (rng() * 0.12 - 0.06), -0.64, 0.64),
      obstacles,
      powerups,
      rng,
      null
    );

    powerups.push({
      id: `boost-${idCounter++}`,
      xNorm,
      distance: dist,
      type: 'speed_boost',
      collectedBy: [],
      respawnTimer: 0,
      branchIndex: null,
    });
  }

  // 2. Fuel Canisters across 25 km
  const fuelCount = BOOST_CONFIG.totalTrackFuelPickups;
  const fuelStart = trackDistance * 0.02;
  const fuelEnd = trackDistance - trackDistance * 0.025;
  const fuelStep = (fuelEnd - fuelStart) / fuelCount;

  for (let i = 0; i < fuelCount; i++) {
    let rawFd = fuelStart + i * fuelStep + fuelStep * (0.22 + rng() * 0.52);
    rawFd = nudgeClearOfCorner(rawFd, fuelEnd, 24);
    const snapped = snapOutsideBranchSplit(rawFd);
    rawFd = snapped.dist;

    const lanePref = PICKUP_LANES[(i * 3 + 1 + Math.floor(rng() * 2)) % PICKUP_LANES.length];
    const fx = pickSafePickupLane(
      rawFd,
      clamp(lanePref + (rng() * 0.12 - 0.06), -0.66, 0.66),
      obstacles,
      powerups,
      rng,
      snapped.branchIdx
    );

    powerups.push({
      id: `fuel-${idCounter++}`,
      xNorm: fx,
      distance: rawFd,
      type: 'fuel',
      collectedBy: [],
      respawnTimer: 0,
      branchIndex: snapped.branchIdx,
    });
  }

  // 3. Ammo Canisters: strictly randomized count between 4 and 12 per race
  const ammoCount =
    BOOST_CONFIG.ammoMinPerRace +
    Math.floor(rng() * (BOOST_CONFIG.ammoMaxPerRace - BOOST_CONFIG.ammoMinPerRace + 1));
  const ammoStart = trackDistance * 0.06;
  const ammoEnd = trackDistance * 0.92;
  const ammoSpan = (ammoEnd - ammoStart) / ammoCount;

  for (let i = 0; i < ammoCount; i++) {
    let rawAd = ammoStart + i * ammoSpan + ammoSpan * (0.18 + rng() * 0.62);
    rawAd = nudgeClearOfCorner(rawAd, ammoEnd, 28);
    const snapped = snapOutsideBranchSplit(rawAd);
    rawAd = snapped.dist;

    const lanePref = PICKUP_LANES[(i * 2 + Math.floor(rng() * 5)) % PICKUP_LANES.length];
    const ax = pickSafePickupLane(
      rawAd,
      clamp(lanePref + (rng() * 0.14 - 0.07), -0.64, 0.64),
      obstacles,
      powerups,
      rng,
      snapped.branchIdx
    );

    powerups.push({
      id: `ammo-${idCounter++}`,
      xNorm: ax,
      distance: Math.round(rawAd),
      type: 'ammo',
      collectedBy: [],
      respawnTimer: 0,
      branchIndex: snapped.branchIdx,
    });
  }

  // 4. Rare Standard Protection Shields (4..6 per 25 km race, reachable from early track)
  const shieldCount =
    BOOST_CONFIG.shieldMinPerRace +
    Math.floor(rng() * (BOOST_CONFIG.shieldMaxPerRace - BOOST_CONFIG.shieldMinPerRace + 1));
  const shStart = trackDistance * 0.035;
  const shEnd = trackDistance * 0.9;
  const shSpan = (shEnd - shStart) / shieldCount;

  for (let i = 0; i < shieldCount; i++) {
    let rawSd = shStart + i * shSpan + shSpan * (0.18 + rng() * 0.54);
    rawSd = nudgeClearOfCorner(rawSd, shEnd, 28);
    const snapped = snapOutsideBranchSplit(rawSd);
    rawSd = snapped.dist;

    const lanePref = PICKUP_LANES[(i * 3 + Math.floor(rng() * 4)) % PICKUP_LANES.length];
    const sx = pickSafePickupLane(
      rawSd,
      clamp(lanePref, -0.62, 0.62),
      obstacles,
      powerups,
      rng,
      snapped.branchIdx
    );

    powerups.push({
      id: `shield-${idCounter++}`,
      xNorm: sx,
      distance: Math.round(rawSd),
      type: 'shield',
      collectedBy: [],
      respawnTimer: 0,
      branchIndex: snapped.branchIdx,
    });
  }

  // 5. Very Rare Electric Shields (2..4 per race, including on LONG/BALANCED branch routes)
  const esCount =
    BOOST_CONFIG.electricShieldMinPerRace +
    Math.floor(
      rng() * (BOOST_CONFIG.electricShieldMaxPerRace - BOOST_CONFIG.electricShieldMinPerRace + 1)
    );
  const esStart = trackDistance * 0.12;
  const esEnd = trackDistance * 0.86;
  const esSpan = (esEnd - esStart) / esCount;

  for (let i = 0; i < esCount; i++) {
    let rawEd = esStart + i * esSpan + esSpan * (0.22 + rng() * 0.52);
    rawEd = nudgeClearOfCorner(rawEd, esEnd, 28);
    const snapped = snapOutsideBranchSplit(rawEd);
    rawEd = snapped.dist;

    const lanePref = PICKUP_LANES[(i * 4 + Math.floor(rng() * 5)) % PICKUP_LANES.length];
    const ex = pickSafePickupLane(
      rawEd,
      clamp(lanePref, -0.6, 0.6),
      obstacles,
      powerups,
      rng,
      snapped.branchIdx
    );

    powerups.push({
      id: `eshield-${idCounter++}`,
      xNorm: ex,
      distance: Math.round(rawEd),
      type: 'electric_shield',
      collectedBy: [],
      respawnTimer: 0,
      branchIndex: snapped.branchIdx,
    });
  }

  // 6. Reward Long & Balanced Branches cleanly so route trade-offs feel tangible
  for (const z of branchZones) {
    const longIdx = z.branchRoutes.indexOf('LONG');
    if (longIdx !== -1) {
      const span = z.mergeStartDist - z.commitDist;
      const dFuel = Math.round(z.commitDist + span * 0.36);
      const dBonus = Math.round(z.commitDist + span * 0.68);
      powerups.push({
        id: `fuel-long-${idCounter++}`,
        xNorm: pickSafePickupLane(dFuel, 0, obstacles, powerups, rng, longIdx),
        distance: dFuel,
        type: 'fuel',
        collectedBy: [],
        respawnTimer: 0,
        branchIndex: longIdx,
      });
      powerups.push({
        id: `boost-long-${idCounter++}`,
        xNorm: pickSafePickupLane(dBonus, longIdx === 0 ? -0.25 : 0.25, obstacles, powerups, rng, longIdx),
        distance: dBonus,
        type: 'speed_boost',
        collectedBy: [],
        respawnTimer: 0,
        branchIndex: longIdx,
      });
    }
    const balIdx = z.branchRoutes.indexOf('BALANCED');
    if (balIdx !== -1) {
      const midDist = Math.round((z.commitDist + z.mergeStartDist) * 0.52);
      powerups.push({
        id: `fuel-bal-${idCounter++}`,
        xNorm: pickSafePickupLane(midDist, 0.22, obstacles, powerups, rng, balIdx),
        distance: midDist,
        type: 'fuel',
        collectedBy: [],
        respawnTimer: 0,
        branchIndex: balIdx,
      });
    }
  }

  powerups.sort((a, b) => a.distance - b.distance);
  return powerups;
}

/**
 * Generates gold coins across the 25 km course in groups of 3, 5, and 1,
 * plus Long-branch bonus coin lines. Each coin keeps value = 1.
 */
export function generateCoins(
  trackDistance: number,
  obstacles: Obstacle[] = [],
  powerups: PowerUp[] = [],
  rng: () => number = Math.random,
  branchZones: BranchZone[] = [],
  density = 1
): Coin[] {
  const coins: Coin[] = [];
  let coinId = 0;

  const basePatterns: Array<{ count: number; curve: 'line' | 'diagonal' | 'arc' }> = [
    { count: 3, curve: 'line' },
    { count: 5, curve: 'diagonal' },
    { count: 3, curve: 'arc' },
    { count: 1, curve: 'line' },
    { count: 5, curve: 'line' },
    { count: 3, curve: 'diagonal' },
    { count: 5, curve: 'arc' },
    { count: 1, curve: 'line' },
    { count: 3, curve: 'line' },
    { count: 5, curve: 'diagonal' },
    { count: 3, curve: 'arc' },
    { count: 5, curve: 'line' },
  ];

  // Scaled cleanly to 26 sectors across 25 km + Long/Balanced branch coins.
  // density > 1 repeats the sector sweep with a distance offset (coin rush).
  const sectors = Math.max(1, Math.round(26 * Math.max(0.2, density)));
  const startDist = trackDistance * 0.015;
  const endDist = trackDistance - trackDistance * 0.02;
  const sectorWidth = (endDist - startDist) / sectors;
  const lanes = [-0.6, -0.3, 0, 0.3, 0.6];

  for (let idx = 0; idx < sectors; idx++) {
    const pat = basePatterns[idx % basePatterns.length];
    let baseDist = startDist + idx * sectorWidth + sectorWidth * 0.16;
    if (isNearCorner(baseDist, 25)) {
      baseDist = Math.min(endDist - 140, baseDist + 110);
    }
    const z = getBranchZoneAt(baseDist, branchZones);
    if (z) {
      if (baseDist < z.commitDist + 75) baseDist = z.commitDist + 90;
      else if (baseDist > z.mergeStartDist - 120) baseDist = z.mergeEndDist + 75;
    }

    const activeBranchIdx =
      getBranchZoneAt(baseDist, branchZones) ? Math.floor(rng() * 3) : null;

    const baseLane = lanes[(idx * 2 + Math.floor(rng() * 3)) % lanes.length];
    const dir = baseLane > 0 ? -1 : 1;
    const stepMeters = 24;

    const nearbyObs = findDistanceWindow(
      obstacles,
      baseDist - 35,
      baseDist + pat.count * stepMeters + 35,
      (o) => o.distance
    );
    const nearbyPw = findDistanceWindow(
      powerups,
      baseDist - 35,
      baseDist + pat.count * stepMeters + 35,
      (p) => p.distance
    );

    for (let k = 0; k < pat.count; k++) {
      const dist = baseDist + k * stepMeters;
      let x = baseLane;
      if (pat.curve === 'diagonal') {
        x = clamp(baseLane + dir * k * 0.14, -0.7, 0.7);
      } else if (pat.curve === 'arc') {
        const mid = (pat.count - 1) / 2;
        const arcOffset = (1 - Math.abs(k - mid) / Math.max(1, mid)) * 0.26 * dir;
        x = clamp(baseLane + arcOffset, -0.7, 0.7);
      }

      const obsBlocked = nearbyObs.some(
        (o) =>
          (o.branchIndex ?? null) === activeBranchIdx &&
          Math.abs(o.distance - dist) < 28 &&
          Math.abs(o.xNorm - x) < 0.32
      );
      const pwBlocked = nearbyPw.some(
        (p) =>
          (p.branchIndex ?? null) === activeBranchIdx &&
          Math.abs(p.distance - dist) < 24 &&
          Math.abs(p.xNorm - x) < 0.28
      );
      if (obsBlocked || pwBlocked) {
        const safeAlt = lanes.find(
          (cand) =>
            !nearbyObs.some(
              (o) =>
                (o.branchIndex ?? null) === activeBranchIdx &&
                Math.abs(o.distance - dist) < 28 &&
                Math.abs(o.xNorm - cand) < 0.32
            ) &&
            !nearbyPw.some(
              (p) =>
                (p.branchIndex ?? null) === activeBranchIdx &&
                Math.abs(p.distance - dist) < 24 &&
                Math.abs(p.xNorm - cand) < 0.28
            )
        );
        if (safeAlt !== undefined) x = safeAlt;
      }

      coins.push({
        id: `coin-${coinId++}`,
        xNorm: x,
        distance: dist,
        collectedBy: [],
        value: 1,
        branchIndex: activeBranchIdx,
      });
    }
  }

  // Long Branch generous reward coin lines + Balanced route moderate coins
  for (const z of branchZones) {
    const longIdx = z.branchRoutes.indexOf('LONG');
    if (longIdx !== -1) {
      const startA = z.commitDist + 165;
      const startB = z.commitDist + 480;
      for (let k = 0; k < 5; k++) {
        coins.push({
          id: `coin-longA-${coinId++}`,
          xNorm: k % 2 === 0 ? -0.26 : 0.26,
          distance: startA + k * 24,
          collectedBy: [],
          value: 1,
          branchIndex: longIdx,
        });
      }
      for (let k = 0; k < 5; k++) {
        coins.push({
          id: `coin-longB-${coinId++}`,
          xNorm: 0,
          distance: startB + k * 24,
          collectedBy: [],
          value: 1,
          branchIndex: longIdx,
        });
      }
    }
    const balIdx = z.branchRoutes.indexOf('BALANCED');
    if (balIdx !== -1) {
      const startM = z.commitDist + 310;
      for (let k = 0; k < 3; k++) {
        coins.push({
          id: `coin-bal-${coinId++}`,
          xNorm: -0.22 + k * 0.22,
          distance: startM + k * 24,
          collectedBy: [],
          value: 1,
          branchIndex: balIdx,
        });
      }
    }
  }

  coins.sort((a, b) => a.distance - b.distance);
  return coins;
}

export interface RaceInputs {
  isAccelerating: boolean;
  isBraking: boolean;
  moveLeft: boolean;
  moveRight: boolean;
  steerValue: number; // -1.0 (left) to +1.0 (right)
  fireWeapon?: boolean;
  activateShield?: boolean;
  activateElectricShield?: boolean;
  activateTurbo?: boolean;
}

export interface RouteBannerNotice {
  text: string;
  tone: 'shortcut' | 'balanced' | 'long' | 'penalty';
  timer: number;
}

export interface RaceState {
  cars: Car[];
  obstacles: Obstacle[];
  hazards: TrackHazard[];
  powerups: PowerUp[];
  coins: Coin[];
  projectiles: Projectile[];
  branchZones: BranchZone[];
  coinPopups: CoinPopup[];
  impactEffects: ImpactEffect[];
  routeBanner: RouteBannerNotice | null;
  env: EnvironmentType;
  raceFormat: RaceFormat;
  localCarId?: string;
  multiplayerMode?: MultiplayerMode;
  teamAColorId?: TeamColorId;
  teamBColorId?: TeamColorId;
  showPlayerNames?: boolean;
  trackDistance: number;
  elapsedTime: number;
  playerCoins: number;
  countdownRemaining: number;
  countdownLabel: string;
  isAllFinished: boolean;
  finishSequenceTimer: number;
  screenShake: number;
  nextDynamicPwId: number;
  results: RaceResult[];
  /** Active special mode (drives coin rules + HUD) */
  mode?: SpecialMode;
  /** Coin combo counter and its decay timer (coin rush) */
  coinStreak?: number;
  coinStreakTimer?: number;
  /** Best time for this environment captured when the race started */
  bestTimeAtStart?: number | null;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function recoveryOk(c: Car): boolean {
  return c.recoveryTimer <= 0 && c.hitSlowTimer <= 0;
}

export function getEffectiveMaxSpeed(car: Car): number {
  const level =
    car.boostTimer > 0 ? clamp(car.boostLevel, 0, BOOST_CONFIG.maxStackLevel) : 0;
  const ratio = BOOST_CONFIG.levelBonusRatio[level] || 0;
  const boostBonus = Math.max(
    level * 18,
    car.maxSpeed * ratio * (car.boostEfficiency || 1)
  );
  const fuelBonus =
    car.fuelBoostTimer > 0
      ? Math.max(18, car.maxSpeed * BOOST_CONFIG.fuelBonusRatio)
      : 0;
  const baseCap = car.maxSpeed + boostBonus + fuelBonus;
  return car.hitSlowTimer > 0 ? baseCap * clamp(car.hitSlowFactor, 0.72, 1) : baseCap;
}

function branchesCompatible(a: number | null | undefined, b: number | null | undefined): boolean {
  if (a === null || a === undefined || b === null || b === undefined) return true;
  return a === b;
}

function isSameTeamCombat(a: Car, b: Car): boolean {
  return Boolean(a.teamId && b.teamId && a.teamId === b.teamId);
}

/**
 * Spawns a weapon projectile from a racer with cone-based forward targeting & optional AI spread.
 */
export function spawnWeaponProjectile(params: {
  shooter: Car;
  allCars: Car[];
  obstacles: Obstacle[];
  pool?: ProjectilePool;
  isAI?: boolean;
}): Projectile | null {
  const { shooter, allCars, obstacles, pool, isAI = false } = params;
  const weapon = WEAPON_CONFIGS[shooter.vehicleId] || WEAPON_CONFIGS.race_41;
  if (shooter.ammo <= 0) return null;

  const shooterBranch = shooter.activeBranchIndex ?? null;
  let bestTargetX = shooter.xNorm;
  let bestTargetCarId: string | null = null;
  let bestScore = Infinity;

  // Check cars inside forward cone
  for (let i = 0; i < allCars.length; i++) {
    const other = allCars[i];
    if (other.id === shooter.id || other.finished || other.disconnected) continue;
    if (isSameTeamCombat(shooter, other)) continue;
    if (!branchesCompatible(shooterBranch, other.activeBranchIndex)) continue;

    const dz = other.distance - shooter.distance;
    const dx = other.xNorm - shooter.xNorm;
    if (dz > 5 && dz <= weapon.rangeMeters && Math.abs(dx) <= weapon.targetingConeX) {
      const score = dz + Math.abs(dx) * 95;
      if (score < bestScore) {
        bestScore = score;
        bestTargetX = other.xNorm;
        bestTargetCarId = other.id;
      }
    }
  }

  // Also check destructible obstacles inside forward cone if no closer car locked
  const nearObs = findDistanceWindow(
    obstacles,
    shooter.distance + 4,
    shooter.distance + weapon.rangeMeters,
    (o) => o.distance
  );
  for (let i = 0; i < nearObs.length; i++) {
    const obs = nearObs[i];
    if (obs.hit || !obs.destructible) continue;
    if (!branchesCompatible(shooterBranch, obs.branchIndex)) continue;
    const dz = obs.distance - shooter.distance;
    const dx = obs.xNorm - shooter.xNorm;
    if (dz > 4 && Math.abs(dx) <= weapon.targetingConeX * 0.92) {
      const score = dz + Math.abs(dx) * 85 + 15;
      if (score < bestScore) {
        bestScore = score;
        bestTargetX = obs.xNorm;
        bestTargetCarId = null;
      }
    }
  }

  const aiMissJitter = isAI ? (Math.random() - 0.5) * 0.16 : 0;
  const targetDelta = bestTargetX - shooter.xNorm + aiMissJitter;
  const vxNorm = clamp(targetDelta * 2.2, -0.55, 0.55);

  const projSpeed = Math.max(weapon.projSpeedMps, shooter.speed / 3.6 + weapon.projSpeedMps * 0.85);
  const initData = {
    ownerId: shooter.id,
    weaponId: weapon.id,
    kind: weapon.kind,
    distance: shooter.distance + 4.8,
    xNorm: shooter.xNorm,
    vxNorm,
    speedMps: projSpeed,
    remainingRange: weapon.rangeMeters,
    obsDamage: weapon.obsDamage,
    carSpeedCutRatio: weapon.carSpeedCutRatio,
    carDisruptSec: weapon.carDisruptSec,
    blastRadiusM: weapon.blastRadiusM,
    homingTurnRate: weapon.homingTurnRate,
    targetCarId: bestTargetCarId,
    branchIndex: shooterBranch,
    colorHex: weapon.colorHex,
    glowHex: weapon.glowHex,
  };

  if (pool) {
    return pool.acquire(initData);
  }
  return {
    id: `proj-${shooter.id}-${Math.round(shooter.distance * 10)}-${Math.floor(Math.random() * 10000)}`,
    active: true,
    ...initData,
  };
}

/**
 * Corner-, Traffic-, Hazard-, Branch-, and Combat-Pickup-Aware AI Lane Selection
 */
function evaluateAILaneDecision(
  car: Car,
  allCars: Car[],
  localObstacles: Obstacle[],
  localHazards: TrackHazard[],
  localPowerups: PowerUp[],
  localCoins: Coin[],
  branchZones: BranchZone[],
  elapsedTime: number
): { targetXNorm: number; aiState: AIState } {
  const lookAheadObs = Math.max(95, car.speed * 0.58);
  const lookAheadCar = Math.max(46, car.speed * 0.3);
  const cornerWarning = getUpcomingCornerWarning(car.distance, 130);
  const activeZone = getBranchZoneAt(car.distance, branchZones);

  // Open flared approach selection inside [splitStartDist, commitDist]
  if (activeZone && car.distance < activeZone.commitDist) {
    const personality = car.aiPersonality || 'balanced';
    const prefBranch =
      personality === 'aggressive' || personality === 'speedster'
        ? 0
        : personality === 'cautious'
        ? 2
        : 1;
    const geom = getBranchGeometryAt(car.distance, prefBranch, activeZone);
    return {
      targetXNorm: geom.centerOffsetM / ROAD_HALF_WIDTH_METERS,
      aiState: 'HOLD_LINE',
    };
  }

  if (elapsedTime < 1.5 && !cornerWarning) {
    const emergencyCar = allCars.find(
      (other) =>
        other.id !== car.id &&
        !other.finished &&
        Math.abs(other.xNorm - car.xNorm) < 0.21 &&
        other.distance > car.distance &&
        other.distance < car.distance + 14.0 &&
        other.speed < car.speed - 12
    );
    if (!emergencyCar) {
      return { targetXNorm: car.targetXNorm, aiState: 'HOLD_LINE' };
    }
  }

  const candidateLanes = [-0.72, -0.36, 0, 0.36, 0.72];
  const personality = car.aiPersonality || 'balanced';

  const obsDangerWeight =
    personality === 'cautious' ? 1.32 : personality === 'aggressive' ? 0.92 : 1.1;
  const boostWeight =
    personality === 'opportunist' ? 1.35 : personality === 'speedster' ? 1.25 : 1.0;
  const coinWeight =
    personality === 'opportunist' ? 1.3 : personality === 'cautious' ? 0.65 : 0.9;

  let bestLane = car.targetXNorm;
  let bestScore = -Infinity;
  let chosenState: AIState = cornerWarning ? 'CORNER_ENTRY' : 'HOLD_LINE';

  let currentLaneBlockedByObs = false;
  let currentLaneBlockedByCar = false;
  const carBranch = car.activeBranchIndex ?? null;

  for (const laneX of candidateLanes) {
    let score = 0;
    const distFromCurrent = Math.abs(laneX - car.xNorm);
    score += Math.max(0, 18 - distFromCurrent * 22);

    if (cornerWarning) {
      const idealApexX = cornerWarning.dir === 'right' ? 0.38 : -0.38;
      score -= Math.abs(laneX - idealApexX) * 24;
    } else {
      score -= Math.abs(laneX) * 3;
    }

    let laneHasObsDanger = false;
    for (const o of localObstacles) {
      if (o.hit || !branchesCompatible(carBranch, o.branchIndex)) continue;
      const dz = o.distance - car.distance;
      if (dz <= -4 || dz > lookAheadObs) continue;
      const dx = Math.abs(o.xNorm - laneX);
      if (dx < 0.24) {
        laneHasObsDanger = true;
        const urgency = 1 - Math.max(0, dz) / lookAheadObs;
        score -= (245 + urgency * 325) * obsDangerWeight;
      }
    }

    // Dynamic hazards ahead
    for (const haz of localHazards) {
      if (!branchesCompatible(carBranch, haz.branchIndex)) continue;
      const dz = haz.distance - car.distance;
      if (dz <= -4 || dz > lookAheadObs) continue;
      const rt = getHazardRuntimeState(haz, elapsedTime);
      if (!rt.isDangerous && rt.phase !== 'WARNING') continue;
      const dx = Math.abs(rt.activeXNorm - laneX);
      if (dx < rt.halfWidthNorm + 0.12) {
        laneHasObsDanger = true;
        const urgency = 1 - Math.max(0, dz) / lookAheadObs;
        score -= (265 + urgency * 310) * obsDangerWeight;
      }
    }

    if (Math.abs(laneX - car.xNorm) < 0.19 && laneHasObsDanger) {
      currentLaneBlockedByObs = true;
    }

    let laneHasTraffic = false;
    for (const other of allCars) {
      if (other.id === car.id || other.finished) continue;
      if (!branchesCompatible(carBranch, other.activeBranchIndex)) continue;
      const dz = other.distance - car.distance;
      const dx = Math.abs(other.xNorm - laneX);

      if (Math.abs(dz) < 16 && dx < 0.21) {
        score -= 255;
        laneHasTraffic = true;
      } else if (dz > 0 && dz < lookAheadCar && dx < 0.2) {
        const speedDelta = Math.max(0, car.speed - other.speed + 10);
        const prox = 1 - dz / lookAheadCar;
        score -= 92 + prox * 115 + speedDelta * 0.4;
        laneHasTraffic = true;
      }
    }
    if (Math.abs(laneX - car.xNorm) < 0.19 && laneHasTraffic) {
      currentLaneBlockedByCar = true;
    }

    let pickupKind: AIState | null = null;
    if (!laneHasObsDanger) {
      const lookPw = Math.max(135, car.speed * 0.85);
      const lowAmmo = car.ammo <= Math.max(2, Math.floor(car.maxAmmo * 0.38));
      const needsShield = car.shieldCharges === 0 && car.electricShieldCharges === 0;

      for (const pw of localPowerups) {
        if (!branchesCompatible(carBranch, pw.branchIndex)) continue;
        if (pw.type === 'speed_boost' && pw.collectedBy.length > 0) continue;
        if (pw.type !== 'speed_boost' && pw.collectedBy.includes(car.id)) continue;

        const dz = pw.distance - car.distance;
        if (dz <= 8 || dz > lookPw) continue;
        if (Math.abs(pw.xNorm - laneX) < 0.26) {
          let val = 70;
          let st: AIState = 'SEEK_FUEL';
          if (pw.type === 'speed_boost') {
            val = 128 * boostWeight;
            st = 'SEEK_BOOST';
          } else if (pw.type === 'ammo') {
            val = lowAmmo ? 132 : 52;
            st = 'SEEK_AMMO';
          } else if (pw.type === 'electric_shield') {
            val = needsShield ? 138 : 88;
            st = 'SEEK_SHIELD';
          } else if (pw.type === 'shield') {
            val = needsShield ? 122 : 76;
            st = 'SEEK_SHIELD';
          }
          score += val * (1 - (dz / lookPw) * 0.45);
          pickupKind = st;
        }
      }

      const coinLook = Math.max(105, car.speed * 0.65);
      for (const c of localCoins) {
        if (!branchesCompatible(carBranch, c.branchIndex)) continue;
        if (c.collectedBy.includes(car.id)) continue;
        const dz = c.distance - car.distance;
        if (dz <= 8 || dz > coinLook) continue;
        if (Math.abs(c.xNorm - laneX) < 0.26) {
          score += 34 * coinWeight * (1 - (dz / coinLook) * 0.5);
          if (!pickupKind) pickupKind = 'SEEK_COIN';
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestLane = laneX;
      chosenState = pickupKind || (cornerWarning ? 'CORNER_ENTRY' : 'HOLD_LINE');
    }
  }

  if (currentLaneBlockedByObs) chosenState = 'AVOID_OBSTACLE';
  else if (currentLaneBlockedByCar && Math.abs(bestLane - car.xNorm) > 0.2) {
    chosenState = 'OVERTAKE';
  }

  return {
    targetXNorm: clamp(bestLane, -0.8, 0.8),
    aiState: chosenState,
  };
}

export interface RemotePeerStatePatch {
  distance: number;
  xNorm: number;
  speed: number;
  headingOffset: number;
  leanAngle: number;
  boostLevel: number;
  boostTimer: number;
  fuelBoostTimer: number;
  isBlinking: boolean;
  finished: boolean;
  finishTime: number | null;
  finishRank?: number | null;
  disconnected?: boolean;
  activeBranchIndex?: number | null;
  shieldTimer?: number;
  electricShieldTimer?: number;
  ammo?: number;
}

export type RacePhysicsEventType =
  | 'finish'
  | 'hit'
  | 'boost'
  | 'fuel'
  | 'bump'
  | 'coin'
  | 'barrier'
  | 'fire'
  | 'ammo'
  | 'shield_pickup'
  | 'shield'
  | 'electric_shield_pickup'
  | 'electric_shield'
  | 'shield_block'
  | 'electric_zap'
  | 'obs_destroy'
  | 'route_enter'
  | 'shortcut_fail';

export function updateRacePhysics(
  state: RaceState,
  inputs: RaceInputs,
  dt: number,
  onEvent?: (type: RacePhysicsEventType, car: Car, meta?: number | string) => void,
  options?: {
    isMultiplayer?: boolean;
    remotePeerPatch?: RemotePeerStatePatch | null;
    remotePeersMap?: Record<string, RemotePeerStatePatch>;
    skipLocalBoostClaim?: boolean;
    projectilePool?: ProjectilePool;
    onTurboSpawned?: (info: {
      claimedId: string;
      ownerId: string;
      replacement: PowerUp | null;
    }) => void;
    onSharedPickupClaim?: (info: { pickupId: string; pickupType: PowerUp['type']; ownerId: string }) => void;
  }
): RaceState {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  const trackDistance = state.trackDistance || TRACK_TOTAL_DISTANCE;
  const localCarId = state.localCarId || 'player';
  const isMultiplayer = Boolean(options?.isMultiplayer);
  const branchZones = state.branchZones || [];
  const nextElapsed = state.elapsedTime + safeDt;

  // Keep structural arrays efficient across 25 km; shallow copy top-level only for mutated refs
  const nextObstacles = state.obstacles;
  const nextHazards = state.hazards || [];
  let nextPowerUps = state.powerups;
  const nextCoins = state.coins || [];

  const nextCoinPopups: CoinPopup[] = (state.coinPopups || [])
    .map((pop) => ({ ...pop, timer: pop.timer - safeDt }))
    .filter((pop) => pop.timer > 0);
  const nextImpacts: ImpactEffect[] = (state.impactEffects || [])
    .map((fx) => ({ ...fx, timer: fx.timer - safeDt }))
    .filter((fx) => fx.timer > 0);

  let nextRouteBanner = state.routeBanner
    ? { ...state.routeBanner, timer: state.routeBanner.timer - safeDt }
    : null;
  if (nextRouteBanner && nextRouteBanner.timer <= 0) {
    nextRouteBanner = null;
  }

  let nextPlayerCoins = state.playerCoins || 0;
  const activeMode: SpecialMode = state.mode || 'NORMAL';
  const modeRules = MODE_RULES[activeMode] || MODE_RULES.NORMAL;
  // Coin combo (coin rush): consecutive pickups raise the multiplier, a short gap resets it.
  let nextCoinStreak = state.coinStreak || 0;
  let nextCoinStreakTimer = Math.max(0, (state.coinStreakTimer || 0) - safeDt);
  if (nextCoinStreakTimer <= 0) nextCoinStreak = 0;
  const coinComboMult = modeRules.coinStreak ? 1 + Math.min(4, Math.floor(nextCoinStreak / 2)) : 1;
  let nextScreenShake = Math.max(0, state.screenShake - safeDt);
  let nextDynamicPwId = state.nextDynamicPwId || 1;
  const claimedBoostIds = new Set<string>();
  const pendingTurboSpawns: Array<{
    claimedId: string;
    ownerId: string;
    claimedDistance: number;
    claimedXNorm: number;
  }> = [];

  const spawnedProjectiles: Projectile[] = [];

  const nextCars = state.cars.map((car, carIndex) => {
    const isLocalCar = car.id === localCarId;
    const isRemoteHuman = isMultiplayer && !isLocalCar;

    const nextCar: Car = {
      ...car,
      exhaustParticles: [...car.exhaustParticles],
    };

    if (nextCar.blinkTimer > 0) {
      nextCar.blinkTimer = Math.max(0, nextCar.blinkTimer - safeDt);
      if (nextCar.blinkTimer === 0) nextCar.isBlinking = false;
    } else {
      nextCar.isBlinking = false;
    }

    if (nextCar.recoveryTimer > 0) nextCar.recoveryTimer = Math.max(0, nextCar.recoveryTimer - safeDt);
    if (nextCar.barrierHitCooldown > 0) nextCar.barrierHitCooldown = Math.max(0, nextCar.barrierHitCooldown - safeDt);
    if (nextCar.boostTimer > 0) {
      nextCar.boostTimer = Math.max(0, nextCar.boostTimer - safeDt);
      if (nextCar.boostTimer === 0) nextCar.boostLevel = 0;
    } else {
      nextCar.boostLevel = 0;
    }
    if (nextCar.fuelBoostTimer > 0) nextCar.fuelBoostTimer = Math.max(0, nextCar.fuelBoostTimer - safeDt);
    if (nextCar.collisionCooldown > 0) nextCar.collisionCooldown = Math.max(0, nextCar.collisionCooldown - safeDt);
    if (nextCar.impactTimer > 0) nextCar.impactTimer = Math.max(0, nextCar.impactTimer - safeDt);
    if (nextCar.fireCooldown > 0) nextCar.fireCooldown = Math.max(0, nextCar.fireCooldown - safeDt);
    if (nextCar.shieldTimer > 0) nextCar.shieldTimer = Math.max(0, nextCar.shieldTimer - safeDt);
    if (nextCar.electricShieldTimer > 0) nextCar.electricShieldTimer = Math.max(0, nextCar.electricShieldTimer - safeDt);
    if (nextCar.electricShockCooldown > 0) nextCar.electricShockCooldown = Math.max(0, nextCar.electricShockCooldown - safeDt);
    if ((nextCar.manualTurboCooldown ?? 0) > 0) {
      nextCar.manualTurboCooldown = Math.max(0, (nextCar.manualTurboCooldown ?? 0) - safeDt);
    }
    if (nextCar.hitSlowTimer > 0) {
      nextCar.hitSlowTimer = Math.max(0, nextCar.hitSlowTimer - safeDt);
      if (nextCar.hitSlowTimer === 0) nextCar.hitSlowFactor = 1;
    }
    if (nextCar.electricShockTimer > 0) nextCar.electricShockTimer = Math.max(0, nextCar.electricShockTimer - safeDt);
    if (nextCar.damageFlashTimer > 0) nextCar.damageFlashTimer = Math.max(0, nextCar.damageFlashTimer - safeDt);
    if (nextCar.aiReactionTimer && nextCar.aiReactionTimer > 0) {
      nextCar.aiReactionTimer = Math.max(0, nextCar.aiReactionTimer - safeDt);
    }
    if (nextCar.aiCombatTimer && nextCar.aiCombatTimer > 0) {
      nextCar.aiCombatTimer = Math.max(0, nextCar.aiCombatTimer - safeDt);
    }
    if (nextCar.aiMistakeTimer && nextCar.aiMistakeTimer > 0) {
      nextCar.aiMistakeTimer = Math.max(0, nextCar.aiMistakeTimer - safeDt);
    }

    // --- Shield & Manual Turbo Activation (Player or Smart AI) ---
    if (!car.finished && !isRemoteHuman) {
      if (isLocalCar) {
        if (inputs.activateShield && nextCar.shieldCharges > 0 && nextCar.shieldTimer <= 0) {
          nextCar.shieldCharges -= 1;
          nextCar.shieldTimer = SHIELD_CONFIG.standardDurationSec;
          if (onEvent) onEvent('shield', nextCar);
        }
        if (inputs.activateElectricShield && nextCar.electricShieldCharges > 0 && nextCar.electricShieldTimer <= 0) {
          nextCar.electricShieldCharges -= 1;
          nextCar.electricShieldTimer = SHIELD_CONFIG.electricDurationSec;
          if (onEvent) onEvent('electric_shield', nextCar);
        }
        if (inputs.activateTurbo && (nextCar.manualTurboCooldown ?? 0) <= 0) {
          const nextLevel = Math.max(1, Math.min(BOOST_CONFIG.maxStackLevel, nextCar.boostLevel || 1));
          nextCar.boostLevel = nextLevel;
          nextCar.boostTimer = Math.max(nextCar.boostTimer, 2.0);
          nextCar.manualTurboCooldown = 10.0;
          const targetTop = getEffectiveMaxSpeed(nextCar);
          nextCar.speed = Math.min(
            targetTop,
            Math.max(nextCar.speed + nextCar.maxSpeed * 0.08, nextCar.speed)
          );
          if (onEvent) onEvent('boost', nextCar, nextLevel);
        }
      } else {
        // AI Defensive / Tactical Shield Usage
        const incomingThreat = state.projectiles.some(
          (p) =>
            p.active &&
            p.ownerId !== nextCar.id &&
            branchesCompatible(nextCar.activeBranchIndex, p.branchIndex) &&
            p.distance < nextCar.distance &&
            nextCar.distance - p.distance < 55 &&
            Math.abs(p.xNorm - nextCar.xNorm) < 0.25
        );
        const nearbyRival = state.cars.some(
          (o) =>
            o.id !== nextCar.id &&
            !o.finished &&
            !isSameTeamCombat(nextCar, o) &&
            Math.abs(o.distance - nextCar.distance) < 11 &&
            Math.abs(o.xNorm - nextCar.xNorm) < 0.24
        );

        if (incomingThreat && nextCar.shieldCharges > 0 && nextCar.shieldTimer <= 0 && nextCar.electricShieldTimer <= 0) {
          nextCar.shieldCharges -= 1;
          nextCar.shieldTimer = SHIELD_CONFIG.standardDurationSec;
          if (onEvent) onEvent('shield', nextCar);
        } else if (
          (nearbyRival || incomingThreat) &&
          nextCar.electricShieldCharges > 0 &&
          nextCar.electricShieldTimer <= 0 &&
          nextCar.shieldTimer <= 0
        ) {
          nextCar.electricShieldCharges -= 1;
          nextCar.electricShieldTimer = SHIELD_CONFIG.electricDurationSec;
          if (onEvent) onEvent('electric_shield', nextCar);
        }
      }
    }

    if (!car.finished) {
      const draftingAhead = state.cars.some(
        (other) =>
          other.id !== car.id &&
          !other.finished &&
          branchesCompatible(car.activeBranchIndex, other.activeBranchIndex) &&
          other.distance - car.distance > 7 &&
          other.distance - car.distance < 46 &&
          Math.abs(other.xNorm - car.xNorm) < 0.25 &&
          other.speed >= car.speed - 5
      );
      const draftMult = draftingAhead ? 1.05 : 1.0;

      const curSample = getTrackSampleAt(car.distance);
      const upcomingCorner = getUpcomingCornerWarning(car.distance, 120);
      const effectiveMaxSpeed =
        getEffectiveMaxSpeed(nextCar) * draftMult * (isLocalCar && SKILL.boostTimer > 0 ? 1.07 : 1);

      const activeZone = getBranchZoneAt(car.distance, branchZones);
      const lockedInBranch =
        Boolean(activeZone) &&
        car.distance >= activeZone!.commitDist &&
        car.distance < activeZone!.mergeEndDist &&
        nextCar.activeBranchIndex !== null;

      const progressMultiplier =
        lockedInBranch && nextCar.activeRouteType && car.distance < activeZone!.mergeStartDist
          ? getRouteProgressRate(nextCar.activeRouteType)
          : 1.0;

      // Local windowed objects (~180m) for fast AI & collision evaluation across 25 km
      const localObsWindow = findDistanceWindow(
        nextObstacles,
        car.distance - 18,
        car.distance + 175,
        (o) => o.distance
      );
      const localHazardWindow = findDistanceWindow(
        nextHazards,
        car.distance - 18,
        car.distance + 175,
        (h) => h.distance
      );
      const localPwWindow = findDistanceWindow(
        nextPowerUps,
        car.distance - 16,
        car.distance + 185,
        (p) => p.distance
      );
      const localCoinWindow = findDistanceWindow(
        nextCoins,
        car.distance - 14,
        car.distance + 145,
        (c) => c.distance
      );

      if (isLocalCar) {
        if (nextCar.recoveryTimer <= 0) {
          if (inputs.isBraking) {
            nextCar.speed = Math.max(0, car.speed - car.brakePower * safeDt);
          } else if (inputs.isAccelerating) {
            const boostAccelMult =
              (1 + nextCar.boostLevel * 0.26) * (draftingAhead ? 1.07 : 1.0) * (SKILL.boostTimer > 0 ? 1.35 : 1.0);
            const speedRatio = clamp(car.speed / Math.max(1, effectiveMaxSpeed), 0, 1.15);
            const curveFactor = 1.24 - 0.34 * Math.min(1, speedRatio);
            const accelRate = car.acceleration * boostAccelMult * curveFactor;
            if (car.speed <= effectiveMaxSpeed) {
              nextCar.speed = Math.min(effectiveMaxSpeed, car.speed + accelRate * safeDt);
            } else {
              nextCar.speed = Math.max(
                effectiveMaxSpeed,
                car.speed - Math.max(34, car.maxSpeed * 0.14) * safeDt
              );
            }
          } else {
            const drag = Math.max(20, car.maxSpeed * 0.1);
            nextCar.speed = Math.max(0, car.speed - drag * safeDt);
          }
        } else {
          const recSlow = Math.max(55, car.maxSpeed * 0.26);
          nextCar.speed = Math.max(car.maxSpeed * 0.28, car.speed - recSlow * safeDt);
        }

        let steerInput = 0;
        const hasAnalogWheel = Math.abs(inputs.steerValue) > 0.03;
        if (hasAnalogWheel) {
          steerInput = clamp(inputs.steerValue, -1, 1);
        } else {
          const digitalStrength = 0.82;
          if (inputs.moveLeft && !inputs.moveRight) steerInput = -digitalStrength;
          else if (inputs.moveRight && !inputs.moveLeft) steerInput = digitalStrength;
        }

        // Skill turbo: hold a hard drift at speed to charge, release for a burst; clean overtakes give a small one
        {
          if (nextElapsed < 0.6) resetSkillState();
          const spdOk = nextCar.speed > nextCar.maxSpeed * 0.62 && nextCar.recoveryTimer <= 0;
          if (spdOk && Math.abs(steerInput) > 0.55 && inputs.isAccelerating) {
            SKILL.driftCharge = Math.min(1.6, SKILL.driftCharge + safeDt);
          } else if (SKILL.driftCharge > 0) {
            if (SKILL.driftCharge >= 0.7 && recoveryOk(nextCar)) {
              const dur = Math.min(2.2, 0.6 + SKILL.driftCharge * 0.9);
              SKILL.boostTimer = Math.max(SKILL.boostTimer, dur);
              SKILL.boostMax = Math.max(SKILL.boostMax, dur);
              SKILL.lastEvent = 'drift';
              SKILL.eventT = nextElapsed;
              SKILL.drifts += 1;
              nextScreenShake = Math.max(nextScreenShake, 0.06);
            }
            SKILL.driftCharge = Math.max(0, SKILL.driftCharge - safeDt * 4);
            if (spdOk && Math.abs(steerInput) > 0.55) SKILL.driftCharge = 0;
          }
          if (SKILL.boostTimer > 0) SKILL.boostTimer = Math.max(0, SKILL.boostTimer - safeDt);
          if (SKILL.boostTimer <= 0 && SKILL.lastEvent !== '') SKILL.lastEvent = '';
          for (const o of state.cars) {
            if (o.id === car.id || o.finished) continue;
            const ahead = o.distance > car.distance;
            const was = skillPrevAhead.get(o.id);
            skillPrevAhead.set(o.id, ahead);
            if (was === true && !ahead && Math.abs(o.xNorm - car.xNorm) < 0.3 && car.speed > 150) {
              SKILL.overtakes += 1;
              SKILL.boostTimer = Math.max(SKILL.boostTimer, 0.9);
              SKILL.boostMax = Math.max(SKILL.boostMax, 0.9);
              SKILL.lastEvent = 'overtake';
              SKILL.eventT = nextElapsed;
            }
          }
        }

        // Electric shock mild wobble jitter on target car
        if (nextCar.electricShockTimer > 0) {
          steerInput = clamp(steerInput + Math.sin(nextElapsed * 28) * 0.22, -1, 1);
        }

        const steerFilterRate =
          steerInput !== 0
            ? 11.5 * nextCar.steeringPrecision
            : 14.5 * nextCar.stability;
        let filteredSteer =
          car.lateralVel + (steerInput - car.lateralVel) * Math.min(1, steerFilterRate * safeDt);
        if (steerInput === 0 && Math.abs(filteredSteer) < 0.008) {
          filteredSteer = 0;
        }
        nextCar.lateralVel = filteredSteer;

        const rawSpeedMps = nextCar.speed / 3.6;
        const cosAlign = Math.max(0.45, Math.cos(car.headingOffset));
        const ds = rawSpeedMps * cosAlign * safeDt * progressMultiplier;
        const nextDist = Math.min(trackDistance, car.distance + ds);
        const nextSample = getTrackSampleAt(nextDist);
        const dTrackAngle = nextSample.heading - curSample.heading;

        const motionScale = clamp(nextCar.speed / 14, 0, 1);
        const lowSpeedAgility = 1.16 - 0.16 * clamp((nextCar.speed - 85) / 140, 0, 1);
        const highSpeedStability = 1.0 - 0.24 * clamp((nextCar.speed - 220) / 230, 0, 1);
        const steerOmega =
          filteredSteer *
          1.85 *
          nextCar.steeringResponse *
          lowSpeedAgility *
          highSpeedStability *
          motionScale;

        let nextHeadingOffset = car.headingOffset + steerOmega * safeDt - dTrackAngle;

        // --- Tyre grip model -------------------------------------------------
        // Steering demand beyond what the tyres can hold makes the car slide:
        // the tail steps out, speed scrubs off, and releasing the wheel snaps it back.
        // Tuning lives here so handling can be adjusted without touching the rest.
        const GRIP = {
          base: 1.02,
          perCornering: 0.62,
          highSpeedFalloff: 0.3,
          slipGain: 2.35,
          slipScrub: 30,
          recoveryBoost: 1.6,
          maxSlip: 0.62,
        };
        const speedNorm = clamp((nextCar.speed - 150) / 250, 0, 1);
        const gripLimit =
          (GRIP.base + GRIP.perCornering * nextCar.cornering) *
          (1 - GRIP.highSpeedFalloff * speedNorm) *
          (1 + (nextCar.gripRecovery - 1) * 0.5);
        const lateralDemand = Math.abs(steerOmega) + Math.abs(filteredSteer) * 0.42;
        let slipNow = 0;
        if (lateralDemand > gripLimit && nextCar.recoveryTimer <= 0) {
          slipNow = Math.min(GRIP.maxSlip, (lateralDemand - gripLimit) * 0.85);
          const dir = Math.sign(steerOmega) || Math.sign(nextCar.headingOffset) || 1;
          nextHeadingOffset += dir * slipNow * GRIP.slipGain * safeDt;
          nextCar.speed = Math.max(30, nextCar.speed - slipNow * GRIP.slipScrub * safeDt);
        } else if ((nextCar.slipAngle || 0) > 0.02 && steerInput === 0) {
          // grip recovery: the car straightens faster once the wheel is released
          nextHeadingOffset *= Math.max(0, 1 - GRIP.recoveryBoost * safeDt);
        }
        nextCar.slipAngle = (car.slipAngle || 0) + (slipNow - (car.slipAngle || 0)) * Math.min(1, 9 * safeDt);

        const onStraight =
          !curSample.inCorner && !nextSample.inCorner && Math.abs(dTrackAngle) < 0.0006;
        const centerRate = onStraight
          ? (steerInput === 0 ? 4.3 : 1.45) * nextCar.stability
          : steerInput === 0
          ? 1.75 * nextCar.stability
          : 0.35;
        nextHeadingOffset *= Math.max(0, 1 - centerRate * safeDt);
        nextHeadingOffset = clamp(nextHeadingOffset, -0.85, 0.85);

        const headingLatMps = Math.sin(nextHeadingOffset) * rawSpeedMps * 0.92;
        const microLead = filteredSteer * nextCar.steeringResponse * motionScale * 0.075;
        const dxNorm = (headingLatMps * safeDt) / ROAD_HALF_WIDTH_METERS + microLead * safeDt;

        nextCar.distance = nextDist;
        nextCar.progress = Math.min(1, nextDist / trackDistance);
        nextCar.xNorm = car.xNorm + dxNorm;
        nextCar.headingOffset = nextHeadingOffset;

        const nextActiveZone = getBranchZoneAt(nextDist, branchZones);
        const inSplitApproach = Boolean(
          nextActiveZone && (nextDist < nextActiveZone.commitDist || nextCar.activeRouteType === null)
        );
        let minLeftX = -0.94;
        let maxRightX = lockedInBranch ? 0.94 : 0.94 + getRightExtensionNormAt(nextDist);
        if (inSplitApproach && nextActiveZone) {
          const gLeft = getBranchGeometryAt(nextDist, 0, nextActiveZone);
          const gRight = getBranchGeometryAt(nextDist, 2, nextActiveZone);
          minLeftX = (gLeft.centerOffsetM - gLeft.halfWidthM) / ROAD_HALF_WIDTH_METERS + 0.06;
          maxRightX = (gRight.centerOffsetM + gRight.halfWidthM) / ROAD_HALF_WIDTH_METERS - 0.06;
        }
        if (nextCar.xNorm <= minLeftX || nextCar.xNorm >= maxRightX) {
          const sideSign = nextCar.xNorm <= minLeftX ? -1 : 1;
          const pushingOutward = sideSign * nextCar.headingOffset > 0;
          const absHeading = Math.abs(nextCar.headingOffset);
          const obliqueImpact =
            pushingOutward &&
            absHeading > 0.34 &&
            nextCar.speed > 140 &&
            nextCar.barrierHitCooldown <= 0;

          nextCar.xNorm = sideSign < 0 ? minLeftX + 0.025 : maxRightX - 0.025;
          nextCar.headingOffset = pushingOutward
            ? nextCar.headingOffset * (obliqueImpact ? 0.32 : 0.48)
            : nextCar.headingOffset * 0.82;
          nextCar.lateralVel =
            Math.sign(nextCar.lateralVel) === sideSign ? -sideSign * 0.14 : nextCar.lateralVel;

          if (obliqueImpact) {
            nextCar.barrierHitCooldown = 0.65;
            nextCar.speed = Math.max(car.maxSpeed * 0.42, nextCar.speed * 0.84);
            nextCar.recoveryTimer = Math.max(0.08, 0.14 / Math.max(0.9, nextCar.gripRecovery));
            nextCar.impactTimer = 0.2;
            nextScreenShake = Math.max(nextScreenShake, 0.1);
            nextImpacts.push({
              id: `bar-${Math.round(nextElapsed * 1000)}`,
              xNorm: sideSign < 0 ? -0.91 : maxRightX - 0.03,
              distance: nextCar.distance + 2,
              timer: 0.24,
              maxTimer: 0.24,
              color: '#f97316',
              branchIndex: nextCar.activeBranchIndex,
            });
          } else {
            const scrapeScrub = Math.max(14, nextCar.speed * 0.16) * safeDt;
            nextCar.speed = Math.max(40, nextCar.speed - scrapeScrub);
          }
        }

        nextCar.targetXNorm = nextCar.xNorm;
        const targetLean = clamp(filteredSteer * 0.72 + nextCar.headingOffset * 0.68, -1, 1);
        nextCar.leanAngle =
          car.leanAngle + (targetLean - car.leanAngle) * Math.min(1, 11 * safeDt);
      } else if (isRemoteHuman) {
        const patch =
          options?.remotePeersMap?.[car.id] ||
          (car.id === 'ai1' ? options?.remotePeerPatch : undefined);
        if (patch) {
          if (patch.disconnected) {
            nextCar.disconnected = true;
            nextCar.speed = Math.max(0, car.speed - 120 * safeDt);
          } else {
            const lerpRate = Math.min(1, 15 * safeDt);
            nextCar.disconnected = false;
            nextCar.distance = car.distance + (patch.distance - car.distance) * lerpRate;
            nextCar.xNorm = car.xNorm + (patch.xNorm - car.xNorm) * lerpRate;
            nextCar.speed = car.speed + (patch.speed - car.speed) * lerpRate;
            nextCar.headingOffset =
              car.headingOffset + (patch.headingOffset - car.headingOffset) * lerpRate;
            nextCar.leanAngle = car.leanAngle + (patch.leanAngle - car.leanAngle) * lerpRate;
            nextCar.boostLevel = patch.boostLevel;
            nextCar.boostTimer = patch.boostTimer;
            nextCar.fuelBoostTimer = patch.fuelBoostTimer;
            nextCar.isBlinking = patch.isBlinking;
            if (patch.activeBranchIndex !== undefined) nextCar.activeBranchIndex = patch.activeBranchIndex;
            if (patch.shieldTimer !== undefined) nextCar.shieldTimer = patch.shieldTimer;
            if (patch.electricShieldTimer !== undefined) nextCar.electricShieldTimer = patch.electricShieldTimer;
            if (patch.ammo !== undefined) nextCar.ammo = patch.ammo;
            nextCar.progress = Math.min(1, nextCar.distance / trackDistance);
            if (patch.finished && !nextCar.finished) {
              nextCar.finished = true;
              nextCar.finishTime = patch.finishTime;
              if (patch.finishRank) nextCar.finishRank = patch.finishRank;
            }
          }
        } else if (!nextCar.disconnected) {
          const ds = (car.speed / 3.6) * safeDt;
          nextCar.distance = Math.min(trackDistance, car.distance + ds);
          nextCar.progress = Math.min(1, nextCar.distance / trackDistance);
        }
      } else {
        // --- FAIR, CORNER-, HAZARD-, BRANCH- & COMBAT-AWARE AI ---
        if (nextCar.recoveryTimer <= 0) {
          if (
            (!nextCar.aiMistakeTimer || nextCar.aiMistakeTimer <= 0) &&
            upcomingCorner &&
            upcomingCorner.inCorner &&
            Math.random() < 0.012 * safeDt * 60
          ) {
            nextCar.aiMistakeTimer = 0.75 + Math.random() * 0.55;
          }

          const cornerSlowNeed = upcomingCorner
            ? (upcomingCorner.turnDeg / 90) *
              (upcomingCorner.inCorner ? 0.185 : 0.095) /
              Math.max(0.85, car.cornering)
            : 0;
          const mistakePenalty = nextCar.aiMistakeTimer && nextCar.aiMistakeTimer > 0 ? 0.08 : 0;

          // Honest adaptive pacing: no free speed, AI never exceeds its own top speed. Mild pace shifts keep
          // the race close (leaders ease off a little, chasers push a little harder), see Rubber-Banding as a Design Requirement.
          const humanLeader = state.cars.find((c) => c.id === 'player');
          let adaptive = 0;
          if (humanLeader && !humanLeader.finished) {
            const gapM = car.distance - humanLeader.distance;
            if (gapM > 120) adaptive = -Math.min(0.03, (gapM - 120) / 9000);
            else if (gapM < -120) adaptive = Math.min(0.035, (-gapM - 120) / 8000);
          }
          const skillBase = (car.aiSkillBias || 0.94) + adaptive;
          const wave = Math.sin(nextElapsed * 0.52 + carIndex * 1.7) * 0.018;
          const paceRatio = clamp(skillBase + wave - cornerSlowNeed - mistakePenalty, 0.72, 1.0);
          const aiTargetSpeed = effectiveMaxSpeed * paceRatio;

          if (car.speed < aiTargetSpeed) {
            const boostMult = 1 + nextCar.boostLevel * 0.22;
            const speedRatio = clamp(car.speed / Math.max(1, effectiveMaxSpeed), 0, 1.15);
            const curveFactor = 1.18 - 0.3 * Math.min(1, speedRatio);
            const launchFactor = state.elapsedTime < 0.3 ? 0.88 : 1.0;
            nextCar.speed = Math.min(
              aiTargetSpeed,
              car.speed + car.acceleration * boostMult * draftMult * curveFactor * launchFactor * safeDt
            );
          } else {
            nextCar.speed = Math.max(
              aiTargetSpeed,
              car.speed - Math.max(60, car.brakePower * 0.58) * safeDt
            );
          }

          if (!nextCar.aiReactionTimer || nextCar.aiReactionTimer <= 0) {
            nextCar.aiReactionTimer = 0.13 + (carIndex % 4) * 0.03;
            const decision = evaluateAILaneDecision(
              nextCar,
              state.cars,
              localObsWindow,
              localHazardWindow,
              localPwWindow,
              localCoinWindow,
              branchZones,
              nextElapsed
            );
            nextCar.targetXNorm = decision.targetXNorm;
            nextCar.aiState = decision.aiState;
          }
        } else {
          const recSlow = Math.max(55, car.maxSpeed * 0.26);
          nextCar.speed = Math.max(car.maxSpeed * 0.28, car.speed - recSlow * safeDt);
        }

        const speedMps = nextCar.speed / 3.6;
        const ds = speedMps * Math.max(0.4, Math.cos(car.headingOffset)) * safeDt * progressMultiplier;
        const nextDist = Math.min(trackDistance, car.distance + ds);
        const nextSample = getTrackSampleAt(nextDist);
        const dTrackAngle = nextSample.heading - curSample.heading;

        const xDiff = nextCar.targetXNorm - car.xNorm;
        const desiredHeading = clamp(xDiff * 0.42, -0.45, 0.45);
        const headingErr = desiredHeading - car.headingOffset;
        const aiSteerInput = clamp(
          headingErr * 2.8 + (dTrackAngle / Math.max(0.004, safeDt)) * 0.26,
          -1,
          1
        );
        const aiOmega = aiSteerInput * 4.15 * nextCar.steeringResponse;

        let nextHeading = car.headingOffset + aiOmega * safeDt - dTrackAngle;
        if (!curSample.inCorner && !nextSample.inCorner) {
          nextHeading *= Math.max(0, 1 - 4.2 * safeDt);
        }
        nextCar.headingOffset = clamp(nextHeading, -1.1, 1.1);

        const desiredLat = clamp(xDiff * 2.3, -1.15 * car.handling, 1.15 * car.handling);
        nextCar.lateralVel =
          car.lateralVel + (desiredLat - car.lateralVel) * Math.min(1, 8.5 * safeDt);
        const nextActiveZoneAi = getBranchZoneAt(nextDist, branchZones);
        const aiSplitApproach = Boolean(
          nextActiveZoneAi &&
            (nextDist < nextActiveZoneAi.commitDist || nextCar.activeRouteType === null)
        );
        let aiMinLeft = -0.86;
        let aiMaxRight = lockedInBranch ? 0.86 : 0.86 + getRightExtensionNormAt(nextDist);
        if (aiSplitApproach && nextActiveZoneAi) {
          const gL = getBranchGeometryAt(nextDist, 0, nextActiveZoneAi);
          const gR = getBranchGeometryAt(nextDist, 2, nextActiveZoneAi);
          aiMinLeft = (gL.centerOffsetM - gL.halfWidthM) / ROAD_HALF_WIDTH_METERS + 0.14;
          aiMaxRight = (gR.centerOffsetM + gR.halfWidthM) / ROAD_HALF_WIDTH_METERS - 0.14;
        }
        nextCar.xNorm = clamp(
          car.xNorm + nextCar.lateralVel * safeDt,
          aiMinLeft,
          aiMaxRight
        );
        nextCar.distance = nextDist;
        nextCar.progress = Math.min(1, nextDist / trackDistance);
        const targetLean = clamp(nextCar.lateralVel * 0.65 + aiSteerInput * 0.4, -1, 1);
        nextCar.leanAngle =
          car.leanAngle + (targetLean - car.leanAngle) * Math.min(1, 9 * safeDt);
      }

      // --- BRANCHING ZONE COMMITMENT & MERGE STATE MACHINE (Barrier-Free Continuous Transitions) ---
      if (branchZones.length > 0 && !isRemoteHuman) {
        const z = getBranchZoneAt(nextCar.distance, branchZones);
        if (z) {
          const findNearestBranchIndex = (worldLatM: number, dist: number): number => {
            let bestIdx = 1;
            let bestEdgeDist = Infinity;
            for (let b = 0; b < 3; b++) {
              const g = getBranchGeometryAt(dist, b, z);
              const clampedLat = clamp(
                worldLatM,
                g.centerOffsetM - g.halfWidthM,
                g.centerOffsetM + g.halfWidthM
              );
              const edgeDist = Math.abs(worldLatM - clampedLat);
              if (edgeDist < bestEdgeDist) {
                bestEdgeDist = edgeDist;
                bestIdx = b;
              }
            }
            return bestIdx;
          };

          if (nextCar.distance < z.commitDist) {
            // Approaching open wide split plaza: track live intent smoothly by world meters
            const worldLatM = nextCar.xNorm * ROAD_HALF_WIDTH_METERS;
            nextCar.activeBranchZoneId = z.id;
            nextCar.activeBranchIndex = findNearestBranchIndex(worldLatM, z.commitDist);
            nextCar.activeRouteType = null;
          } else if (nextCar.distance >= z.commitDist && nextCar.activeRouteType === null) {
            // Continuous world-to-branch coordinate handoff at commitDist (minimal lateral delta)
            const worldLatM = nextCar.xNorm * ROAD_HALF_WIDTH_METERS;
            const chosenIdx = findNearestBranchIndex(worldLatM, nextCar.distance);
            const rType = z.branchRoutes[chosenIdx];
            const geom = getBranchGeometryAt(nextCar.distance, chosenIdx, z);
            nextCar.activeBranchZoneId = z.id;
            nextCar.activeBranchIndex = chosenIdx;
            nextCar.activeRouteType = rType;
            nextCar.shortcutCheckpointDist = z.commitDist + 6;
            nextCar.xNorm = clamp(
              (worldLatM - geom.centerOffsetM) / Math.max(1, geom.halfWidthM),
              -0.92,
              0.92
            );
            nextCar.targetXNorm = nextCar.xNorm;

            if (isLocalCar) {
              if (rType === 'SHORTCUT') {
                nextRouteBanner = {
                  text: '⚡ مسار مختصر — ضيق وسريع وعالي الخطورة!',
                  tone: 'shortcut',
                  timer: 3.1,
                };
              } else if (rType === 'BALANCED') {
                nextRouteBanner = {
                  text: '⚖️ مسار متوازن — مسافة معتدلة وتحدٍ متوازن',
                  tone: 'balanced',
                  timer: 2.6,
                };
              } else {
                nextRouteBanner = {
                  text: '🛡️ مسار طويل — واسع وآمن وغني بالموارد',
                  tone: 'long',
                  timer: 2.8,
                };
              }
              if (onEvent) onEvent('route_enter', nextCar, rType);
            }
          }
        } else if (nextCar.activeBranchZoneId !== null) {
          // Exiting merge zone: branch offset & halfWidth already converged smoothly to 0 & ROAD_HALF_WIDTH_METERS
          nextCar.xNorm = clamp(nextCar.xNorm, -0.88, 0.88);
          nextCar.activeBranchZoneId = null;
          nextCar.activeBranchIndex = null;
          nextCar.activeRouteType = null;
        }
      }

      // --- WEAPON FIRING (Player or AI) ---
      if (!isRemoteHuman && nextCar.ammo > 0 && nextCar.fireCooldown <= 0 && state.countdownRemaining <= 0) {
        const wCfg = WEAPON_CONFIGS[nextCar.vehicleId] || WEAPON_CONFIGS.race_41;
        let shouldFire = false;
        let isAIFire = false;

        if (isLocalCar) {
          shouldFire = Boolean(inputs.fireWeapon);
        } else if (!nextCar.aiCombatTimer || nextCar.aiCombatTimer <= 0) {
          isAIFire = true;
          const aiBranch = nextCar.activeBranchIndex ?? null;
          const hasTargetCar = state.cars.some(
            (o) =>
              o.id !== nextCar.id &&
              !o.finished &&
              !isSameTeamCombat(nextCar, o) &&
              branchesCompatible(aiBranch, o.activeBranchIndex) &&
              o.distance > nextCar.distance + 8 &&
              o.distance - nextCar.distance <= wCfg.rangeMeters * 0.9 &&
              Math.abs(o.xNorm - nextCar.xNorm) <= wCfg.targetingConeX * 0.95
          );
          const hasDestructibleObs = localObsWindow.some(
            (o) =>
              !o.hit &&
              o.destructible &&
              branchesCompatible(aiBranch, o.branchIndex) &&
              o.distance > nextCar.distance + 8 &&
              o.distance - nextCar.distance <= Math.min(130, wCfg.rangeMeters) &&
              Math.abs(o.xNorm - nextCar.xNorm) <= wCfg.targetingConeX * 0.85
          );

          if (hasTargetCar || hasDestructibleObs) {
            const pBias =
              nextCar.aiPersonality === 'aggressive'
                ? 0.82
                : nextCar.aiPersonality === 'cautious'
                ? 0.42
                : 0.62;
            if (Math.random() < pBias) {
              shouldFire = true;
              nextCar.aiCombatTimer =
                (nextCar.aiPersonality === 'aggressive' ? 0.45 : 0.72) + Math.random() * 0.85;
            } else {
              nextCar.aiCombatTimer = 0.45 + Math.random() * 0.5;
            }
          }
        }

        if (shouldFire) {
          const proj = spawnWeaponProjectile({
            shooter: nextCar,
            allCars: state.cars,
            obstacles: localObsWindow,
            pool: options?.projectilePool,
            isAI: isAIFire,
          });
          if (proj) {
            nextCar.ammo = Math.max(0, nextCar.ammo - 1);
            nextCar.fireCooldown = wCfg.fireIntervalSec;
            spawnedProjectiles.push(proj);
            if (onEvent) onEvent('fire', nextCar, wCfg.soundStyle);
          }
        }
      }

      // Helper for Shortcut Failure Penalty when crashing inside a Shortcut
      const applyShortcutPenaltyIfNeeded = (): boolean => {
        if (
          nextCar.activeRouteType === 'SHORTCUT' &&
          nextCar.activeBranchZoneId !== null
        ) {
          const z = branchZones.find((bz) => bz.id === nextCar.activeBranchZoneId);
          if (z && nextCar.distance >= z.commitDist && nextCar.distance < z.mergeStartDist) {
            nextCar.distance = z.commitDist + 6;
            nextCar.progress = Math.min(1, nextCar.distance / trackDistance);
            nextCar.speed = Math.min(nextCar.speed * 0.45, 78);
            nextCar.xNorm = 0;
            nextCar.headingOffset = 0;
            nextCar.lateralVel = 0;
            nextCar.recoveryTimer = 0.34;
            nextCar.isBlinking = true;
            nextCar.blinkTimer = 1.25;
            nextCar.impactTimer = 0.32;
            if (isLocalCar) {
              nextScreenShake = Math.max(nextScreenShake, 0.22);
              nextRouteBanner = {
                text: '⚠️ فشل في المسار المختصر — عُدت لبداية المختصر!',
                tone: 'penalty',
                timer: 3.0,
              };
              if (onEvent) onEvent('shortcut_fail', nextCar);
            }
            return true;
          }
        }
        return false;
      };

      // --- OBSTACLE COLLISION CHECK ---
      if (!nextCar.isBlinking && !isRemoteHuman) {
        const speedMps = nextCar.speed / 3.6;
        const hitRangeZ = Math.max(5.8, speedMps * safeDt * 1.05 + 3.8);
        const hitObs = localObsWindow.find(
          (o) =>
            !o.hit &&
            branchesCompatible(nextCar.activeBranchIndex, o.branchIndex) &&
            Math.abs(o.xNorm - nextCar.xNorm) < 0.135 &&
            Math.abs(o.distance - nextCar.distance) < hitRangeZ
        );
        if (hitObs) {
          if (nextCar.electricShieldTimer > 0 && hitObs.destructible) {
            // Electric Shield vaporizes destructible obstacle safely with zero slowdown!
            hitObs.hit = true;
            hitObs.hp = 0;
            nextImpacts.push({
              id: `esh-obs-${hitObs.id}`,
              xNorm: hitObs.xNorm,
              distance: hitObs.distance + 1,
              timer: 0.32,
              maxTimer: 0.32,
              color: '#a855f7',
              sizeScale: 1.35,
              branchIndex: hitObs.branchIndex,
            });
            if (onEvent) onEvent('obs_destroy', nextCar);
          } else {
            hitObs.hit = true;
            if (!applyShortcutPenaltyIfNeeded()) {
              const latDelta = nextCar.xNorm - hitObs.xNorm;
              const isEdgeGraze = Math.abs(latDelta) >= 0.085;
              const severityRetention = isEdgeGraze
                ? 0.78
                : hitObs.destructible
                ? STATIC_OBSTACLE_COLLISION_CONFIG.destructibleSpeedRetention
                : STATIC_OBSTACLE_COLLISION_CONFIG.indestructibleSpeedRetention;

              nextCar.speed = Math.max(car.maxSpeed * 0.28, nextCar.speed * severityRetention);

              // Controlled backward recovery displacement along track (bounded cleanly in-track / in-branch)
              const backoffM = isEdgeGraze
                ? STATIC_OBSTACLE_COLLISION_CONFIG.grazeBackoffMeters
                : STATIC_OBSTACLE_COLLISION_CONFIG.directBackoffMeters;
              const minSafeDist =
                lockedInBranch && activeZone
                  ? activeZone.commitDist + 4
                  : Math.max(12, START_LINE_DISTANCE);
              nextCar.distance = Math.max(minSafeDist, nextCar.distance - backoffM);
              nextCar.progress = Math.min(1, nextCar.distance / trackDistance);

              // Reposition laterally onto a clear unobstructed lane beside the obstacle
              const maxAllowedX = lockedInBranch
                ? 0.86
                : 0.86 + getRightExtensionNormAt(nextCar.distance);
              const preferDir =
                Math.abs(latDelta) >= 0.015
                  ? Math.sign(latDelta)
                  : hitObs.xNorm >= 0
                  ? -1
                  : 1;
              let safeX =
                hitObs.xNorm +
                preferDir * STATIC_OBSTACLE_COLLISION_CONFIG.minSafeClearLaneDelta;
              if (safeX < -0.86 || safeX > maxAllowedX) {
                safeX =
                  hitObs.xNorm -
                  preferDir * STATIC_OBSTACLE_COLLISION_CONFIG.minSafeClearLaneDelta;
              }
              nextCar.xNorm = clamp(safeX, -0.86, maxAllowedX);
              nextCar.targetXNorm = nextCar.xNorm;
              nextCar.headingOffset *= 0.35;
              nextCar.lateralVel = 0;

              if (nextCar.boostTimer > 0) {
                nextCar.boostTimer = nextCar.boostTimer * (isEdgeGraze ? 0.78 : 0.45);
              }
              nextCar.isBlinking = true;
              nextCar.blinkTimer = STATIC_OBSTACLE_COLLISION_CONFIG.postImpactInvulnSec;
              nextCar.recoveryTimer = Math.max(
                0.12,
                (isEdgeGraze
                  ? 0.14
                  : STATIC_OBSTACLE_COLLISION_CONFIG.recoveryDurationSec) /
                  Math.max(0.85, nextCar.gripRecovery)
              );
              nextCar.impactTimer = 0.28;
              nextCar.damageFlashTimer = 0.22;
              if (isLocalCar) {
                nextScreenShake = Math.max(nextScreenShake, isEdgeGraze ? 0.11 : 0.18);
              }
              if (onEvent) onEvent('hit', nextCar);
            }
            nextImpacts.push({
              id: `obs-${hitObs.id}`,
              xNorm: hitObs.xNorm,
              distance: hitObs.distance + 1.5,
              timer: 0.28,
              maxTimer: 0.28,
              color: hitObs.type === 'snowman' ? '#bae6fd' : '#f97316',
              branchIndex: hitObs.branchIndex,
            });
          }
        }
      }

      // --- TRACK HAZARD COLLISION CHECK (Lasers, Blockers, Spikes, Rotating Barriers) ---
      if (!nextCar.isBlinking && !isRemoteHuman && localHazardWindow.length > 0) {
        const speedMps = nextCar.speed / 3.6;
        const hazRangeZ = Math.max(4.8, speedMps * safeDt * 1.0 + 3.2);
        for (const haz of localHazardWindow) {
          if (!branchesCompatible(nextCar.activeBranchIndex, haz.branchIndex)) continue;
          if (Math.abs(haz.distance - nextCar.distance) > hazRangeZ) continue;
          const rt = getHazardRuntimeState(haz, nextElapsed);
          if (!rt.isDangerous) continue;
          if (Math.abs(nextCar.xNorm - rt.activeXNorm) < rt.halfWidthNorm + 0.085) {
            if (nextCar.electricShieldTimer > 0) {
              // Electric Shield protects safely against environmental hazard contact
              nextImpacts.push({
                id: `esh-haz-${haz.id}-${Math.round(nextElapsed * 10)}`,
                xNorm: nextCar.xNorm,
                distance: nextCar.distance + 2,
                timer: 0.28,
                maxTimer: 0.28,
                color: '#38bdf8',
                branchIndex: nextCar.activeBranchIndex,
              });
              if (onEvent) onEvent('shield_block', nextCar);
            } else {
              if (!applyShortcutPenaltyIfNeeded()) {
                nextCar.speed = Math.max(car.maxSpeed * 0.34, nextCar.speed * 0.65);
                nextCar.isBlinking = true;
                nextCar.blinkTimer = 1.05;
                nextCar.recoveryTimer = 0.2;
                nextCar.impactTimer = 0.26;
                nextCar.damageFlashTimer = 0.28;
                if (isLocalCar) nextScreenShake = Math.max(nextScreenShake, 0.16);
                if (onEvent) onEvent('hit', nextCar);
              }
              nextImpacts.push({
                id: `hazfx-${haz.id}-${Math.round(nextElapsed * 10)}`,
                xNorm: nextCar.xNorm,
                distance: nextCar.distance + 1.5,
                timer: 0.28,
                maxTimer: 0.28,
                color: '#ef4444',
                branchIndex: nextCar.activeBranchIndex,
              });
            }
            break;
          }
        }
      }

      // --- PICKUP COLLECTION (Fuel, Turbo, Ammo Canister, Protection Shield, Electric Shield) ---
      const speedMps = nextCar.speed / 3.6;
      const pwRangeZ = Math.max(8.5, speedMps * safeDt * 1.15 + 5.8);
      for (const pw of localPwWindow) {
        if (isMultiplayer && !isLocalCar) break;
        if (!branchesCompatible(nextCar.activeBranchIndex, pw.branchIndex)) continue;
        if (Math.abs(pw.xNorm - nextCar.xNorm) >= 0.2) continue;
        if (Math.abs(pw.distance - nextCar.distance) >= pwRangeZ) continue;

        if (pw.type === 'speed_boost') {
          if (pw.collectedBy.length > 0 || claimedBoostIds.has(pw.id)) continue;
          if (isMultiplayer && options?.skipLocalBoostClaim) {
            if (onEvent) onEvent('boost', nextCar, pw.id);
            continue;
          }
          pw.collectedBy.push(nextCar.id);
          claimedBoostIds.add(pw.id);
          pendingTurboSpawns.push({
            claimedId: pw.id,
            ownerId: nextCar.id,
            claimedDistance: pw.distance,
            claimedXNorm: pw.xNorm,
          });

          const nextLevel = Math.min(BOOST_CONFIG.maxStackLevel, nextCar.boostLevel + 1);
          nextCar.boostLevel = nextLevel;
          if (nextCar.boostTimer > 0) {
            nextCar.boostTimer = Math.min(
              BOOST_CONFIG.maxDuration,
              nextCar.boostTimer + BOOST_CONFIG.stackExtendDuration
            );
          } else {
            nextCar.boostTimer = BOOST_CONFIG.baseDuration;
          }
          const targetTop = getEffectiveMaxSpeed(nextCar);
          nextCar.speed = Math.min(
            targetTop,
            Math.max(nextCar.speed + nextCar.maxSpeed * 0.1, nextCar.speed)
          );
          if (onEvent) onEvent('boost', nextCar, isMultiplayer ? pw.id : nextLevel);
        } else if (pw.type === 'fuel') {
          if (pw.collectedBy.includes(nextCar.id)) continue;
          pw.collectedBy.push(nextCar.id);
          nextCar.fuelBoostTimer = BOOST_CONFIG.fuelDuration;
          const targetTop = getEffectiveMaxSpeed(nextCar);
          nextCar.speed = Math.min(targetTop, nextCar.speed + nextCar.maxSpeed * 0.06);
          if (onEvent) onEvent('fuel', nextCar);
        } else if (pw.type === 'ammo') {
          if (pw.collectedBy.includes(nextCar.id)) continue;
          if (isMultiplayer && options?.skipLocalBoostClaim) {
            options?.onSharedPickupClaim?.({ pickupId: pw.id, pickupType: 'ammo', ownerId: nextCar.id });
            continue;
          }
          pw.collectedBy.push(nextCar.id);
          nextCar.ammo = nextCar.maxAmmo;
          if (isLocalCar) {
            nextCoinPopups.push({
              id: `pop-${pw.id}`,
              xNorm: pw.xNorm,
              distance: pw.distance + 4,
              timer: 0.75,
              maxTimer: 0.75,
              text: '+AMMO FULL',
              color: '#4ade80',
              branchIndex: pw.branchIndex,
            });
          }
          if (onEvent) onEvent('ammo', nextCar, pw.id);
        } else if (pw.type === 'shield') {
          const alreadyClaimed = isMultiplayer
            ? pw.collectedBy.length > 0
            : pw.collectedBy.includes(nextCar.id);
          if (alreadyClaimed) continue;
          if (isMultiplayer && options?.skipLocalBoostClaim) {
            options?.onSharedPickupClaim?.({ pickupId: pw.id, pickupType: 'shield', ownerId: nextCar.id });
            continue;
          }
          pw.collectedBy.push(nextCar.id);
          nextCar.shieldCharges = Math.min(2, nextCar.shieldCharges + 1);
          if (isLocalCar) {
            nextCoinPopups.push({
              id: `pop-${pw.id}`,
              xNorm: pw.xNorm,
              distance: pw.distance + 4,
              timer: 0.8,
              maxTimer: 0.8,
              text: '🛡️ +SHIELD',
              color: '#38bdf8',
              branchIndex: pw.branchIndex,
            });
          }
          if (onEvent) onEvent('shield_pickup', nextCar, pw.id);
        } else if (pw.type === 'electric_shield') {
          const alreadyClaimed = isMultiplayer
            ? pw.collectedBy.length > 0
            : pw.collectedBy.includes(nextCar.id);
          if (alreadyClaimed) continue;
          if (isMultiplayer && options?.skipLocalBoostClaim) {
            options?.onSharedPickupClaim?.({
              pickupId: pw.id,
              pickupType: 'electric_shield',
              ownerId: nextCar.id,
            });
            continue;
          }
          pw.collectedBy.push(nextCar.id);
          nextCar.electricShieldCharges = Math.min(2, nextCar.electricShieldCharges + 1);
          if (isLocalCar) {
            nextCoinPopups.push({
              id: `pop-${pw.id}`,
              xNorm: pw.xNorm,
              distance: pw.distance + 4,
              timer: 0.85,
              maxTimer: 0.85,
              text: '⚡ +ELECTRIC',
              color: '#c084fc',
              branchIndex: pw.branchIndex,
            });
          }
          if (onEvent) onEvent('electric_shield_pickup', nextCar, pw.id);
        }
      }

      // --- GOLD COIN COLLECTION ---
      const coinRangeZ = Math.max(8.5, speedMps * safeDt * 1.2 + 5.6);
      for (const coin of localCoinWindow) {
        if (!branchesCompatible(nextCar.activeBranchIndex, coin.branchIndex)) continue;
        if (
          !coin.collectedBy.includes(nextCar.id) &&
          Math.abs(coin.xNorm - nextCar.xNorm) < 0.21 &&
          Math.abs(coin.distance - nextCar.distance) < coinRangeZ
        ) {
          coin.collectedBy.push(nextCar.id);
          if (isLocalCar) {
            let gained = coin.value;
            if (modeRules.coinStreak) {
              nextCoinStreak += 1;
              nextCoinStreakTimer = 1.7;
              gained = Math.round(coin.value * (1 + Math.min(4, Math.floor(nextCoinStreak / 2))));
            }
            nextPlayerCoins += gained;
            nextCoinPopups.push({
              id: `cpop-${coin.id}`,
              xNorm: coin.xNorm,
              distance: coin.distance + 4,
              timer: 0.65,
              maxTimer: 0.65,
              text: modeRules.coinStreak && nextCoinStreak > 1 ? `+${gained} ×${coinComboMult}` : `+${gained}`,
              branchIndex: coin.branchIndex,
            });
            if (onEvent) onEvent('coin', nextCar, gained);
          }
        }
      }
    } else {
      nextCar.speed = Math.max(35, car.speed - 28 * safeDt);
      nextCar.lateralVel *= 0.85;
      nextCar.leanAngle *= 0.85;
      nextCar.headingOffset *= 0.85;
      nextCar.distance = trackDistance;
      nextCar.progress = 1.0;
    }

    nextCar.wheelRotation =
      (car.wheelRotation + nextCar.speed * safeDt * 0.22) % (Math.PI * 2);
    nextCar.engineVibe =
      nextCar.speed > 10 ? Math.sin(state.elapsedTime * 45 + carIndex * 2) * 0.9 : 0;

    const isBoosting = nextCar.boostTimer > 0;
    const spawnChance = isBoosting ? 0.82 : 0.25;
    if (nextCar.speed > 12 && Math.random() < spawnChance) {
      const flameColor =
        nextCar.boostLevel >= 3
          ? '#f43f5e'
          : nextCar.boostLevel === 2
          ? '#fbbf24'
          : isBoosting
          ? '#22d3ee'
          : '#94a3b8';
      nextCar.exhaustParticles.push({
        x: (Math.random() > 0.5 ? -7 : 7) + (Math.random() - 0.5) * 3,
        y: 34,
        size: isBoosting ? 4.2 + nextCar.boostLevel : 2.8,
        alpha: 0.82,
        isFlame: isBoosting,
        color: flameColor,
      });
    }
    nextCar.exhaustParticles = nextCar.exhaustParticles
      .map((p) => ({
        ...p,
        y: p.y + 44 * safeDt,
        alpha: p.alpha - 2.6 * safeDt,
        size: p.size + 1.1 * safeDt,
      }))
      .filter((p) => p.alpha > 0);

    return nextCar;
  });

  // --- STEP PROJECTILES & COMBAT COLLISIONS ---
  const activeProjList: Projectile[] = options?.projectilePool
    ? options.projectilePool.getActive()
    : [...(state.projectiles || []), ...spawnedProjectiles].filter((p) => p.active);

  for (let pIdx = 0; pIdx < activeProjList.length; pIdx++) {
    const p = activeProjList[pIdx];
    if (!p.active) continue;

    // Gentle homing turn for guided missiles
    if (p.homingTurnRate > 0 && p.targetCarId) {
      const targetCar = nextCars.find((c) => c.id === p.targetCarId && !c.finished && !c.disconnected);
      if (
        targetCar &&
        branchesCompatible(p.branchIndex, targetCar.activeBranchIndex) &&
        targetCar.distance > p.distance
      ) {
        const desiredVx = clamp((targetCar.xNorm - p.xNorm) * 3.4, -0.75, 0.75);
        p.vxNorm += (desiredVx - p.vxNorm) * Math.min(1, p.homingTurnRate * safeDt);
      }
    }

    const stepDist = p.speedMps * safeDt;
    const prevDist = p.distance;
    p.distance += stepDist;
    p.xNorm = clamp(p.xNorm + p.vxNorm * safeDt, -0.92, 0.92);
    p.remainingRange -= stepDist;

    if (p.remainingRange <= 0 || p.distance >= trackDistance) {
      p.active = false;
      continue;
    }

    // Check obstacles along swept path
    const sweptObs = findDistanceWindow(
      nextObstacles,
      Math.min(prevDist, p.distance) - 4,
      Math.max(prevDist, p.distance) + 4,
      (o) => o.distance
    );
    let consumed = false;
    for (let i = 0; i < sweptObs.length; i++) {
      const obs = sweptObs[i];
      if (obs.hit || !branchesCompatible(p.branchIndex, obs.branchIndex)) continue;
      if (Math.abs(obs.xNorm - p.xNorm) < 0.16) {
        if (obs.destructible) {
          obs.hp = Math.max(0, obs.hp - p.obsDamage);
          if (obs.hp <= 0) {
            obs.hit = true;
            if (onEvent) {
              const ownerCar = nextCars.find((c) => c.id === p.ownerId) || nextCars[0];
              onEvent('obs_destroy', ownerCar);
            }
          }
          // Heavy Rocket / Missile blast splash onto adjacent destructible obstacles
          if (p.blastRadiusM > 0) {
            const splashObs = findDistanceWindow(
              nextObstacles,
              obs.distance - p.blastRadiusM,
              obs.distance + p.blastRadiusM,
              (so) => so.distance
            );
            for (const so of splashObs) {
              if (!so.hit && so.id !== obs.id && so.destructible && Math.abs(so.xNorm - obs.xNorm) < 0.35) {
                so.hp = Math.max(0, so.hp - Math.round(p.obsDamage * 0.65));
                if (so.hp <= 0) so.hit = true;
              }
            }
          }
        }
        nextImpacts.push({
          id: `pobs-${p.id}`,
          xNorm: obs.xNorm,
          distance: obs.distance,
          timer: 0.25,
          maxTimer: 0.25,
          color: p.colorHex,
          sizeScale: p.blastRadiusM > 0 ? 1.45 : 0.9,
          branchIndex: obs.branchIndex,
        });
        p.active = false;
        consumed = true;
        break;
      }
    }
    if (consumed) continue;

    // Check opponent cars along swept path
    const ownerCar = nextCars.find((c) => c.id === p.ownerId);
    for (let i = 0; i < nextCars.length; i++) {
      const target = nextCars[i];
      if (target.id === p.ownerId || target.finished || target.disconnected) continue;
      if (ownerCar && isSameTeamCombat(ownerCar, target)) continue;
      if (!branchesCompatible(p.branchIndex, target.activeBranchIndex)) continue;

      if (
        target.distance >= Math.min(prevDist, p.distance) - 4.2 &&
        target.distance <= Math.max(prevDist, p.distance) + 4.2 &&
        Math.abs(target.xNorm - p.xNorm) < 0.145
      ) {
        if (target.shieldTimer > 0 || target.electricShieldTimer > 0) {
          // Blocked completely by Protection Shield or Electric Shield!
          nextImpacts.push({
            id: `pblk-${p.id}`,
            xNorm: target.xNorm,
            distance: target.distance + 1,
            timer: 0.24,
            maxTimer: 0.24,
            color: target.electricShieldTimer > 0 ? '#a855f7' : '#38bdf8',
            sizeScale: 1.15,
            branchIndex: target.activeBranchIndex,
          });
          if (onEvent) onEvent('shield_block', target);
        } else {
          // Controlled non-lethal weapon hit effect
          target.hitSlowTimer = Math.max(target.hitSlowTimer, p.carDisruptSec);
          target.hitSlowFactor = Math.min(target.hitSlowFactor, 1 - p.carSpeedCutRatio);
          target.speed = Math.max(
            target.maxSpeed * 0.56,
            target.speed * (1 - p.carSpeedCutRatio * 0.72)
          );
          target.damageFlashTimer = 0.24;
          target.impactTimer = Math.max(target.impactTimer, 0.2);
          if (p.kind === 'rail') {
            target.electricShockTimer = Math.max(target.electricShockTimer, 0.42);
          }
          if (target.id === localCarId) {
            nextScreenShake = Math.max(nextScreenShake, 0.14);
          }
          nextImpacts.push({
            id: `phit-${p.id}`,
            xNorm: target.xNorm,
            distance: target.distance,
            timer: 0.26,
            maxTimer: 0.26,
            color: p.colorHex,
            sizeScale: p.blastRadiusM > 0 ? 1.5 : 1.0,
            branchIndex: target.activeBranchIndex,
          });
        }
        p.active = false;
        break;
      }
    }
  }

  // --- DYNAMIC GLOBAL TURBO LIFECYCLE ---
  if (claimedBoostIds.size > 0) {
    nextPowerUps = nextPowerUps.filter((pw) => !claimedBoostIds.has(pw.id));
    for (const claim of pendingTurboSpawns) {
      const spawned = spawnReplacementTurboPickup({
        claimedDistance: claim.claimedDistance,
        claimedXNorm: claim.claimedXNorm,
        cars: nextCars,
        obstacles: nextObstacles,
        powerups: nextPowerUps,
        trackDistance,
        nextDynamicPwId,
        branchZones,
      });
      nextDynamicPwId = spawned.nextDynamicPwId;
      if (spawned.powerup) {
        nextPowerUps.push(spawned.powerup);
      }
      if (options?.onTurboSpawned) {
        options.onTurboSpawned({
          claimedId: claim.claimedId,
          ownerId: claim.ownerId,
          replacement: spawned.powerup,
        });
      }
    }
    nextPowerUps.sort((a, b) => a.distance - b.distance);
  }

  // --- CAR-TO-CAR COLLISION & ELECTRIC SHIELD SHOCK AURA ---
  for (let i = 0; i < nextCars.length; i++) {
    for (let j = i + 1; j < nextCars.length; j++) {
      const carA = nextCars[i];
      const carB = nextCars[j];
      if (carA.finished || carB.finished) continue;
      if (!branchesCompatible(carA.activeBranchIndex, carB.activeBranchIndex)) continue;

      const latDist = Math.abs(carA.xNorm - carB.xNorm);
      const longDist = Math.abs(carA.distance - carB.distance);

      // Electric Shield Proximity Shock Aura
      if (
        !isSameTeamCombat(carA, carB) &&
        longDist < SHIELD_CONFIG.electricFieldLongMeters &&
        latDist < SHIELD_CONFIG.electricFieldLatNorm
      ) {
        const tryZap = (attacker: Car, victim: Car) => {
          if (
            attacker.electricShieldTimer > 0 &&
            victim.electricShockCooldown <= 0 &&
            victim.shieldTimer <= 0 &&
            victim.electricShieldTimer <= 0
          ) {
            victim.electricShockTimer = SHIELD_CONFIG.electricShockDurationSec;
            victim.hitSlowTimer = SHIELD_CONFIG.electricShockDurationSec;
            victim.hitSlowFactor = 1 - SHIELD_CONFIG.electricShockSpeedCutRatio;
            victim.electricShockCooldown = SHIELD_CONFIG.electricShockImmunitySec;
            victim.speed = Math.max(victim.maxSpeed * 0.58, victim.speed * 0.86);
            victim.damageFlashTimer = 0.28;
            victim.impactTimer = Math.max(victim.impactTimer, 0.22);
            nextImpacts.push({
              id: `ezap-${attacker.id}-${victim.id}-${Math.round(nextElapsed * 10)}`,
              xNorm: (attacker.xNorm + victim.xNorm) * 0.5,
              distance: (attacker.distance + victim.distance) * 0.5,
              timer: 0.3,
              maxTimer: 0.3,
              color: '#c084fc',
              sizeScale: 1.3,
              branchIndex: victim.activeBranchIndex,
            });
            if (onEvent) onEvent('electric_zap', attacker, victim.id);
          }
        };
        tryZap(carA, carB);
        tryZap(carB, carA);
      }

      // A. Side-by-side rub
      if (longDist < 6.4 && latDist < 0.165) {
        const pushDir = Math.sign(carA.xNorm - carB.xNorm) || (i % 2 === 0 ? 1 : -1);
        const latOverlap = (0.168 - latDist) * 0.52;
        const maxRightA = carA.activeRouteType ? 0.9 : 0.9 + getRightExtensionNormAt(carA.distance);
        const maxRightB = carB.activeRouteType ? 0.9 : 0.9 + getRightExtensionNormAt(carB.distance);

        carA.xNorm = clamp(carA.xNorm + pushDir * latOverlap, -0.9, maxRightA);
        carB.xNorm = clamp(carB.xNorm - pushDir * latOverlap, -0.9, maxRightB);
        carA.lateralVel = clamp(carA.lateralVel + pushDir * 0.18, -0.9, 0.9);
        carB.lateralVel = clamp(carB.lateralVel - pushDir * 0.18, -0.9, 0.9);

        if (carA.collisionCooldown <= 0 && carB.collisionCooldown <= 0) {
          carA.speed = Math.max(40, carA.speed * 0.97);
          carB.speed = Math.max(40, carB.speed * 0.97);
          carA.collisionCooldown = 0.24;
          carB.collisionCooldown = 0.24;
          carA.impactTimer = 0.15;
          carB.impactTimer = 0.15;

          nextImpacts.push({
            id: `rub-${Math.round(nextElapsed * 1000)}-${i}-${j}`,
            xNorm: (carA.xNorm + carB.xNorm) * 0.5,
            distance: (carA.distance + carB.distance) * 0.5,
            timer: 0.2,
            maxTimer: 0.2,
            color: '#fde047',
            branchIndex: carA.activeBranchIndex,
          });

          if (carA.id === localCarId || carB.id === localCarId) {
            nextScreenShake = Math.max(nextScreenShake, 0.08);
          }
        }
        continue;
      }

      // B. Front/Rear nose-to-tail contact
      const rearCar = carA.distance <= carB.distance ? carA : carB;
      const frontCar = carA.distance <= carB.distance ? carB : carA;
      const minSeparation = 9.8;
      const centerLineContact = latDist < 0.135;

      if (centerLineContact && frontCar.distance - rearCar.distance < minSeparation) {
        rearCar.distance = Math.max(0, frontCar.distance - minSeparation);
        rearCar.progress = Math.min(1, rearCar.distance / trackDistance);

        if (rearCar.collisionCooldown <= 0 && frontCar.collisionCooldown <= 0) {
          const closingSpeed = Math.max(0, rearCar.speed - frontCar.speed);
          rearCar.speed = Math.max(
            rearCar.maxSpeed * 0.35,
            Math.max(frontCar.speed * 0.92, rearCar.speed - closingSpeed * 0.38 - 6)
          );
          frontCar.speed = Math.min(
            getEffectiveMaxSpeed(frontCar),
            frontCar.speed + Math.min(18, closingSpeed * 0.32 + 4)
          );
          rearCar.collisionCooldown = 0.32;
          frontCar.collisionCooldown = 0.25;
          rearCar.impactTimer = 0.22;
          frontCar.impactTimer = 0.16;

          if (latDist > 0.055) {
            const pushDir = Math.sign(rearCar.xNorm - frontCar.xNorm) || 1;
            rearCar.xNorm = clamp(
              rearCar.xNorm + pushDir * 0.035,
              -0.88,
              rearCar.activeRouteType ? 0.88 : 0.88 + getRightExtensionNormAt(rearCar.distance)
            );
            frontCar.xNorm = clamp(
              frontCar.xNorm - pushDir * 0.02,
              -0.88,
              frontCar.activeRouteType ? 0.88 : 0.88 + getRightExtensionNormAt(frontCar.distance)
            );
          }

          nextImpacts.push({
            id: `imp-${Math.round(nextElapsed * 1000)}-${i}-${j}`,
            xNorm: (rearCar.xNorm + frontCar.xNorm) / 2,
            distance: frontCar.distance - 4,
            timer: 0.24,
            maxTimer: 0.24,
            color: '#fde047',
            branchIndex: frontCar.activeBranchIndex,
          });

          if (rearCar.id === localCarId || frontCar.id === localCarId) {
            nextScreenShake = Math.max(nextScreenShake, 0.11);
          }
        } else {
          rearCar.speed = Math.min(rearCar.speed, Math.max(frontCar.speed * 0.96, 40));
        }
      }
    }
  }

  const localAfter = nextCars.find((c) => c.id === localCarId);
  if (localAfter && localAfter.impactTimer > 0.38) {
    nextScreenShake = Math.max(nextScreenShake, 0.24);
  }

  // Finish Line Detection
  let finishedCountSoFar = nextCars.filter((c) => c.finished).length;
  for (const car of nextCars) {
    if (!car.finished && car.distance >= trackDistance) {
      car.finished = true;
      car.finishTime = Math.round(nextElapsed * 100) / 100;
      finishedCountSoFar += 1;
      car.finishRank = finishedCountSoFar;
      if (onEvent) onEvent('finish', car);
    }
  }

  const localFinished = Boolean(localAfter?.finished);
  const allFinished = nextCars.every((c) => c.finished || c.disconnected);
  let nextFinishSeqTimer = state.finishSequenceTimer;
  if (localFinished || allFinished) nextFinishSeqTimer += safeDt;

  let finalResults = state.results;
  const readyForResults = (allFinished || localFinished) && nextFinishSeqTimer >= 1.8;

  if (readyForResults && finalResults.length === 0) {
    const nowTime = nextElapsed;
    const projectedCars = nextCars.map((car) => {
      if (car.finished && car.finishTime !== null) {
        return { car, estFinish: car.finishTime };
      }
      if (car.disconnected) {
        return { car, estFinish: Math.round((nowTime + 180) * 100) / 100 };
      }
      const remDist = Math.max(1, trackDistance - car.distance);
      const estMps = Math.max(car.speed / 3.6, (car.maxSpeed * 0.88) / 3.6, 25);
      return {
        car,
        estFinish: Math.round((nowTime + remDist / estMps) * 100) / 100,
      };
    });

    projectedCars.sort((a, b) => {
      if (a.car.disconnected && !b.car.disconnected) return 1;
      if (!a.car.disconnected && b.car.disconnected) return -1;
      if (a.car.finished && !b.car.finished) return -1;
      if (!a.car.finished && b.car.finished) return 1;
      if (a.car.finished && b.car.finished) {
        return (a.car.finishRank || 99) - (b.car.finishRank || 99);
      }
      return a.estFinish - b.estFinish;
    });

    finalResults = projectedCars.map((item, idx) => ({
      rank: idx + 1,
      carId: item.car.id,
      vehicleId: item.car.vehicleId,
      vehicleName: item.car.vehicleName,
      maxSpeed: item.car.maxSpeed,
      name: item.car.name,
      colorHex: item.car.colorHex,
      finishTime: item.estFinish,
      isPlayer: item.car.id === localCarId,
      teamId: item.car.teamId,
      teamColorHex: item.car.teamColorHex,
      disconnected: item.car.disconnected,
    }));
  }

  // Active projectile slice (pooled arrays stay fast; no extra clones when pool active)
  const finalProjectiles = options?.projectilePool
    ? options.projectilePool.getActive()
    : activeProjList.filter((p) => p.active);

  return {
    ...state,
    cars: nextCars,
    obstacles: nextObstacles,
    hazards: nextHazards,
    powerups: nextPowerUps,
    coins: nextCoins,
    projectiles: finalProjectiles,
    coinPopups: nextCoinPopups,
    impactEffects: nextImpacts,
    routeBanner: nextRouteBanner,
    elapsedTime: nextElapsed,
    playerCoins: nextPlayerCoins,
    coinStreak: nextCoinStreak,
    coinStreakTimer: nextCoinStreakTimer,
    isAllFinished: localFinished || allFinished,
    finishSequenceTimer: nextFinishSeqTimer,
    screenShake: nextScreenShake,
    nextDynamicPwId,
    results: finalResults,
  };
}

export function formatRaceTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 100);
  return `${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}.${millis.toString().padStart(2, '0')}`;
}

export function getLiveRank(cars: Car[], carId: string = 'player'): number {
  const target = cars.find((c) => c.id === carId);
  if (!target) return 1;
  if (target.finishRank !== null) return target.finishRank;
  const sorted = [...cars].sort((a, b) => {
    if (a.disconnected && !b.disconnected) return 1;
    if (!a.disconnected && b.disconnected) return -1;
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) {
      return (a.finishRank || 99) - (b.finishRank || 99);
    }
    return b.distance - a.distance;
  });
  return Math.max(1, sorted.findIndex((c) => c.id === carId) + 1);
}

// Re-export branch helper for canvas/AI consumers
export { BRANCH_OFFSET_METERS, getBranchGeometryAt, getBranchZoneAt };

