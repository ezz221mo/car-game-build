/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VehicleDesignId } from './game/vehicles';

export type GameState =
  | 'MENU'
  | 'MODE_SELECTION'
  | 'CAR_SELECTION'
  | 'ENV_SELECTION'
  | 'MULTIPLAYER'
  | 'INSTRUCTIONS'
  | 'COUNTDOWN'
  | 'RACING'
  | 'FINISHED';

export type ControlMode = 'STANDARD';
export type RaceFormat = '1v1' | 'FULL_RACE';
export type MultiplayerMode = 'FFA' | 'TEAM';
export type TeamId = 'A' | 'B';

export type TeamColorId = 'emerald' | 'gold' | 'cobalt' | 'crimson' | 'violet' | 'amber';

export interface TeamColorOption {
  id: TeamColorId;
  arabicName: string;
  primaryHex: string;
  secondaryHex: string;
  lightHex: string;
  accentHex: string;
  hueBucket: number;
}

export type CarId =
  | 'player'
  | 'ai1'
  | 'ai2'
  | 'ai3'
  | 'ai4'
  | 'ai5'
  | 'ai6'
  | 'ai7'
  | 'ai8'
  | 'ai9'
  | 'ai10'
  | 'ai11'
  | string;

export type EnvironmentType = 'FOREST' | 'FROZEN' | 'DESERT' | 'CITY' | 'VOLCANO' | 'COAST';
export type CameraMode = 'TOP_DOWN' | 'COCKPIT';

export type BiomeObstacleType = 'tree' | 'snowman' | 'sand_hazard' | 'city_barrier' | 'lava_rock' | 'palm_log';

export type WeaponId =
  | 'machine_gun'
  | 'blue_laser'
  | 'red_laser'
  | 'plasma_cannon'
  | 'energy_blaster'
  | 'adv_energy_blaster'
  | 'electric_railgun'
  | 'adv_railgun'
  | 'guided_missiles'
  | 'adv_guided_missiles'
  | 'heavy_rockets'
  | 'adv_heavy_rockets';

export type ProjectileKind =
  | 'bullet'
  | 'laser_blue'
  | 'laser_red'
  | 'plasma'
  | 'energy'
  | 'rail'
  | 'missile'
  | 'rocket';

export type BranchRouteType = 'SHORTCUT' | 'BALANCED' | 'LONG';

export interface BranchZone {
  id: number;
  /** Main odometer distance where the 1-road -> 3-road split transition begins */
  splitStartDist: number;
  /** Main odometer distance where branches are physically separated and player commits */
  commitDist: number;
  /** Main odometer distance where the 3 roads begin merging back together */
  mergeStartDist: number;
  /** Main odometer distance where the 3 roads finish merging into 1 main track */
  mergeEndDist: number;
  /** Mapping from physical branch index [0=Left, 1=Center, 2=Right] to randomized RouteType */
  branchRoutes: [BranchRouteType, BranchRouteType, BranchRouteType];
}

export type HazardKind =
  | 'laser_emitter'
  | 'moving_blocker'
  | 'ground_spikes'
  | 'rotating_barrier';

export interface TrackHazard {
  id: string;
  kind: HazardKind;
  distance: number;
  /** Lane center xNorm (-0.85..+0.85 relative to active road/branch) */
  xNorm: number;
  /** Half-width of hazard hitbox on road */
  halfWidthNorm: number;
  /** Branch index (0 | 1 | 2) if inside a branching zone, otherwise null/undefined */
  branchIndex?: number | null;
  /** Left or right side mounting for lasers / booms */
  side?: 'left' | 'right';
  /** Phase offset in seconds for deterministic multiplayer-synced animation timing */
  phaseSec: number;
  /** Horizontal travel span for moving blockers */
  moveSpanNorm?: number;
  /** Speed factor for moving / rotating obstacles */
  cycleSpeed?: number;
  /** True if placed on a Shortcut where hitting it resets to shortcut entrance */
  isShortcutHazard?: boolean;
}

export interface Projectile {
  id: string;
  active: boolean;
  ownerId: CarId;
  weaponId: WeaponId;
  kind: ProjectileKind;
  distance: number;
  xNorm: number;
  vxNorm: number;
  speedMps: number;
  remainingRange: number;
  obsDamage: number;
  carSpeedCutRatio: number;
  carDisruptSec: number;
  blastRadiusM: number;
  homingTurnRate: number;
  targetCarId: CarId | null;
  branchIndex: number | null;
  colorHex: string;
  glowHex: string;
}

export type AIPersonality =
  | 'speedster'
  | 'balanced'
  | 'cautious'
  | 'aggressive'
  | 'opportunist';

export type AIState =
  | 'HOLD_LINE'
  | 'CORNER_ENTRY'
  | 'AVOID_OBSTACLE'
  | 'OVERTAKE'
  | 'SEEK_BOOST'
  | 'SEEK_FUEL'
  | 'SEEK_COIN'
  | 'SEEK_AMMO'
  | 'SEEK_SHIELD';

export interface Car {
  id: CarId;
  vehicleId: VehicleDesignId;
  name: string;
  playerName?: string;
  showNameplate?: boolean;
  showNameTag?: boolean;
  teamId?: TeamId;
  teamColorHex?: string;
  teamSecondaryHex?: string;
  teamLightHex?: string;
  teamAccentHex?: string;
  disconnected?: boolean;
  vehicleName: string;
  colorHex: string;
  secondaryHex: string;
  lightHex: string;
  accentHex: string;
  /** Continuous road lateral coordinate: -1.0 (left edge) to +1.0 (right edge) */
  xNorm: number;
  targetXNorm: number;
  /** Heading offset in radians relative to current track tangent (0 = aligned straight ahead) */
  headingOffset: number;
  lateralVel: number; // smooth lateral velocity / steer filter state
  leanAngle: number; // subtle visual steering lean (-1 to +1)
  /** 0..1 tyre slip: how far past the grip limit the car is sliding (drift feedback) */
  slipAngle?: number;
  speed: number; // km/h
  maxSpeed: number; // km/h
  acceleration: number; // km/h per sec
  brakePower: number; // km/h per sec
  handling: number; // composite steering responsiveness multiplier
  steeringResponse: number;
  steeringPrecision: number;
  stability: number;
  cornering: number;
  gripRecovery: number;
  boostEfficiency: number; // boost bonus multiplier
  distance: number; // meters traveled along canonical 0..25000m race odometer
  progress: number; // 0.0 to 1.0
  finished: boolean;
  finishTime: number | null; // in seconds
  finishRank: number | null; // 1 to 12
  wheelRotation: number; // radians
  engineVibe: number;
  isBlinking: boolean;
  blinkTimer: number;
  recoveryTimer: number;
  barrierHitCooldown: number;
  boostTimer: number;
  boostLevel: number; // 0 = none, 1..3 = stacked boost tiers
  manualTurboCooldown?: number; // seconds until manual Turbo Overdrive is ready again
  fuelBoostTimer: number; // fuel boost active duration
  collisionCooldown: number;
  impactTimer: number;
  // --- Weapon & Combat System ---
  weaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  fireCooldown: number;
  // --- Standard & Electric Shields ---
  shieldCharges: number;
  shieldTimer: number;
  electricShieldCharges: number;
  electricShieldTimer: number;
  electricShockCooldown: number;
  // --- Temporary Combat/Electric Slow Recovery ---
  hitSlowTimer: number;
  hitSlowFactor: number; // 1.0 normal, e.g. 0.78..0.92 while recovering
  electricShockTimer: number; // brief steer/speed disruption from railgun or electric shield
  damageFlashTimer: number;
  // --- Branching Route Tracking ---
  activeBranchZoneId: number | null;
  activeBranchIndex: number | null; // 0=Left, 1=Center, 2=Right
  activeRouteType: BranchRouteType | null;
  shortcutCheckpointDist: number;
  aiPersonality?: AIPersonality;
  aiState?: AIState;
  aiReactionTimer?: number;
  aiCombatTimer?: number;
  aiSkillBias?: number;
  aiMistakeTimer?: number;
  exhaustParticles: Array<{
    x: number;
    y: number;
    size: number;
    alpha: number;
    isFlame: boolean;
    color: string;
  }>;
}

export interface Obstacle {
  id: string;
  xNorm: number; // -0.82 to +0.82 on active road/branch
  distance: number;
  type: BiomeObstacleType;
  variant: number;
  hit: boolean;
  destructible: boolean;
  hp: number;
  maxHp: number;
  branchIndex?: number | null;
  isShortcutHazard?: boolean;
}

export type PowerUpType =
  | 'fuel'
  | 'speed_boost'
  | 'ammo'
  | 'shield'
  | 'electric_shield';

export interface PowerUp {
  id: string;
  xNorm: number; // -0.78 to +0.78 on active road/branch
  distance: number;
  type: PowerUpType;
  /** Fuel: tracks each car independently. Turbo/Ammo/Shields: shared or synchronized. */
  collectedBy: string[];
  respawnTimer: number;
  branchIndex?: number | null;
}

export interface Coin {
  id: string;
  xNorm: number;
  distance: number;
  collectedBy: string[];
  value: number;
  branchIndex?: number | null;
}

export interface CoinPopup {
  id: string;
  xNorm: number;
  distance: number;
  timer: number;
  maxTimer: number;
  text: string;
  color?: string;
  branchIndex?: number | null;
}

export interface ImpactEffect {
  id: string;
  xNorm: number;
  distance: number;
  timer: number;
  maxTimer: number;
  color: string;
  sizeScale?: number;
  branchIndex?: number | null;
}

export interface RaceResult {
  rank: number;
  carId: CarId;
  vehicleId: VehicleDesignId;
  vehicleName: string;
  maxSpeed: number;
  name: string;
  playerName?: string;
  teamId?: TeamId;
  teamColorHex?: string;
  points?: number;
  colorHex: string;
  finishTime: number;
  isPlayer: boolean;
  disconnected?: boolean;
}

export interface TeamStandingSummary {
  teamId: TeamId;
  color: TeamColorOption;
  totalPoints: number;
  combinedTime: number;
  memberCount: number;
  bestRank: number;
}

export interface TeamRaceOutcome {
  winningTeamId: TeamId;
  isTiebreakerWin: boolean;
  teamA: TeamStandingSummary;
  teamB: TeamStandingSummary;
  scoredResults: RaceResult[];
}

export type SceneryKind =
  | 'forest_pine'
  | 'forest_oak'
  | 'forest_bush'
  | 'ice_pine'
  | 'ice_crystal'
  | 'ice_mound'
  | 'desert_cactus'
  | 'desert_dune'
  | 'desert_rock'
  | 'city_tower'
  | 'city_sign'
  | 'city_lamp'
  | 'volcano_rock'
  | 'volcano_spike'
  | 'volcano_vent'
  | 'coast_palm'
  | 'coast_rock'
  | 'coast_umbrella';

export interface TrackScenery {
  y: number;
  type: SceneryKind;
  side: 'left' | 'right';
  variant: number;
  offset: number;
}

