/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Projectile, ProjectileKind, WeaponId } from '../types';
import { VehicleDesignId } from './vehicles';

export interface WeaponConfig {
  id: WeaponId;
  vehicleId: VehicleDesignId;
  arabicName: string;
  categoryLabel: string;
  shortDesc: string;
  kind: ProjectileKind;
  autoFire: boolean;
  /** Standard destructible obstacle has 100 HP. */
  obsDamage: number;
  /** Vehicle hit speed penalty ratio (0.045 = 4.5% temporary speed drop, capped/non-lethal). */
  carSpeedCutRatio: number;
  /** Duration in seconds that hit target experiences temporary handling/speed disruption. */
  carDisruptSec: number;
  /** Extra blast radius in meters (for missiles & heavy rockets). */
  blastRadiusM: number;
  /** Projectile forward speed added on top of launcher speed (m/s). */
  projSpeedMps: number;
  /** Firing cooldown interval in seconds. */
  fireIntervalSec: number;
  /** Effective forward range in meters. */
  rangeMeters: number;
  /** Maximum carried ammo (restored to full by collecting an Ammo Canister). */
  maxAmmo: number;
  /** Cone half-width in normalized road units (xNorm) for forward target lock / spread. */
  targetingConeX: number;
  /** Homing steering rate (xNorm units / sec) for guided missiles. */
  homingTurnRate: number;
  colorHex: string;
  glowHex: string;
  soundStyle: 'mg' | 'laser_blue' | 'laser_red' | 'plasma' | 'energy' | 'rail' | 'missile' | 'rocket';
}

export const STANDARD_OBSTACLE_HP = 100;

export const WEAPON_CONFIGS: Record<VehicleDesignId, WeaponConfig> = {
  race_41: {
    id: 'machine_gun',
    vehicleId: 'race_41',
    arabicName: 'الرشاش القياسي',
    categoryLabel: 'آلي خفيف',
    shortDesc: 'طلقات متتالية سريعة، ٩ طلقات لتدمير العائق',
    kind: 'bullet',
    autoFire: true,
    obsDamage: 12,
    carSpeedCutRatio: 0.045,
    carDisruptSec: 0.45,
    blastRadiusM: 0,
    projSpeedMps: 255,
    fireIntervalSec: 0.11,
    rangeMeters: 155,
    maxAmmo: 60,
    targetingConeX: 0.22,
    homingTurnRate: 0,
    colorHex: '#fde047',
    glowHex: '#f59e0b',
    soundStyle: 'mg',
  },
  turbo_99: {
    id: 'blue_laser',
    vehicleId: 'turbo_99',
    arabicName: 'الليزر الأزرق',
    categoryLabel: 'شعاعي سريع',
    shortDesc: 'نبضات ليزر زرقاء خاطفة (٥–٦ طلقات للعائق)',
    kind: 'laser_blue',
    autoFire: false,
    obsDamage: 18,
    carSpeedCutRatio: 0.065,
    carDisruptSec: 0.55,
    blastRadiusM: 0,
    projSpeedMps: 310,
    fireIntervalSec: 0.22,
    rangeMeters: 185,
    maxAmmo: 36,
    targetingConeX: 0.2,
    homingTurnRate: 0,
    colorHex: '#38bdf8',
    glowHex: '#0284c7',
    soundStyle: 'laser_blue',
  },
  falcon_x: {
    id: 'red_laser',
    vehicleId: 'falcon_x',
    arabicName: 'الليزر الأحمر',
    categoryLabel: 'ليزر عالي الطاقة',
    shortDesc: 'حزم حمراء مركّزة بضرر أعلى (٤–٥ طلقات)',
    kind: 'laser_red',
    autoFire: false,
    obsDamage: 24,
    carSpeedCutRatio: 0.08,
    carDisruptSec: 0.65,
    blastRadiusM: 0,
    projSpeedMps: 325,
    fireIntervalSec: 0.28,
    rangeMeters: 200,
    maxAmmo: 30,
    targetingConeX: 0.22,
    homingTurnRate: 0,
    colorHex: '#fb7185',
    glowHex: '#e11d48',
    soundStyle: 'laser_red',
  },
  velocity_r: {
    id: 'plasma_cannon',
    vehicleId: 'velocity_r',
    arabicName: 'مدفع البلازما',
    categoryLabel: 'بلازما حرارية',
    shortDesc: 'كرات بلازما متوهجة تدمر العائق بـ ٣–٤ ضربات',
    kind: 'plasma',
    autoFire: false,
    obsDamage: 32,
    carSpeedCutRatio: 0.095,
    carDisruptSec: 0.78,
    blastRadiusM: 3.5,
    projSpeedMps: 235,
    fireIntervalSec: 0.39,
    rangeMeters: 185,
    maxAmmo: 24,
    targetingConeX: 0.26,
    homingTurnRate: 0,
    colorHex: '#22d3ee',
    glowHex: '#6366f1',
    soundStyle: 'plasma',
  },
  nitro_v8: {
    id: 'energy_blaster',
    vehicleId: 'nitro_v8',
    arabicName: 'مفجّر الطاقة',
    categoryLabel: 'طاقة ثقيلة',
    shortDesc: 'مقذوفات طاقة صدمية (٢–٣ ضربات للعائق)',
    kind: 'energy',
    autoFire: false,
    obsDamage: 42,
    carSpeedCutRatio: 0.11,
    carDisruptSec: 0.85,
    blastRadiusM: 4,
    projSpeedMps: 250,
    fireIntervalSec: 0.45,
    rangeMeters: 195,
    maxAmmo: 20,
    targetingConeX: 0.25,
    homingTurnRate: 0,
    colorHex: '#fb923c',
    glowHex: '#ea580c',
    soundStyle: 'energy',
  },
  apex_07: {
    id: 'adv_energy_blaster',
    vehicleId: 'apex_07',
    arabicName: 'مفجّر الطاقة المتطور',
    categoryLabel: 'طاقة فائقة',
    shortDesc: 'طاقة مزدوجة أسرع وتدمير بضربتين إلى ٣',
    kind: 'energy',
    autoFire: false,
    obsDamage: 48,
    carSpeedCutRatio: 0.125,
    carDisruptSec: 0.92,
    blastRadiusM: 4.5,
    projSpeedMps: 270,
    fireIntervalSec: 0.38,
    rangeMeters: 210,
    maxAmmo: 22,
    targetingConeX: 0.27,
    homingTurnRate: 0,
    colorHex: '#c084fc',
    glowHex: '#9333ea',
    soundStyle: 'energy',
  },
  storm_gt: {
    id: 'electric_railgun',
    vehicleId: 'storm_gt',
    arabicName: 'قذيفة السكك الكهربائية',
    categoryLabel: 'كهرومغناطيسي',
    shortDesc: 'اختراق فائق السرعة يشوّش توجيه الخصم',
    kind: 'rail',
    autoFire: false,
    obsDamage: 56,
    carSpeedCutRatio: 0.14,
    carDisruptSec: 1.05,
    blastRadiusM: 0,
    projSpeedMps: 390,
    fireIntervalSec: 0.56,
    rangeMeters: 245,
    maxAmmo: 15,
    targetingConeX: 0.21,
    homingTurnRate: 0,
    colorHex: '#67e8f9',
    glowHex: '#06b6d4',
    soundStyle: 'rail',
  },
  phantom_rs: {
    id: 'adv_railgun',
    vehicleId: 'phantom_rs',
    arabicName: 'مدفع السكك المتطور',
    categoryLabel: 'سكك قناص',
    shortDesc: 'صدمة كهربائية مضاعفة وسرعة مقذوف قصوى',
    kind: 'rail',
    autoFire: false,
    obsDamage: 72,
    carSpeedCutRatio: 0.155,
    carDisruptSec: 1.15,
    blastRadiusM: 0,
    projSpeedMps: 420,
    fireIntervalSec: 0.52,
    rangeMeters: 265,
    maxAmmo: 15,
    targetingConeX: 0.23,
    homingTurnRate: 0,
    colorHex: '#f43f5e',
    glowHex: '#38bdf8',
    soundStyle: 'rail',
  },
  titan_r: {
    id: 'guided_missiles',
    vehicleId: 'titan_r',
    arabicName: 'الصواريخ الموجهة',
    categoryLabel: 'توجيه ذاتي',
    shortDesc: 'تتبع محدود للهدف وتدمير العائق بضربة مباشرة',
    kind: 'missile',
    autoFire: false,
    obsDamage: 110,
    carSpeedCutRatio: 0.18,
    carDisruptSec: 1.25,
    blastRadiusM: 7.5,
    projSpeedMps: 215,
    fireIntervalSec: 0.76,
    rangeMeters: 235,
    maxAmmo: 10,
    targetingConeX: 0.44,
    homingTurnRate: 1.35,
    colorHex: '#38bdf8',
    glowHex: '#f59e0b',
    soundStyle: 'missile',
  },
  vortex_12: {
    id: 'adv_guided_missiles',
    vehicleId: 'vortex_12',
    arabicName: 'الصواريخ الموجهة المتطورة',
    categoryLabel: 'توجيه مطوّر',
    shortDesc: 'انعطاف تتبع أدق وموجة انفجار أقوى',
    kind: 'missile',
    autoFire: false,
    obsDamage: 120,
    carSpeedCutRatio: 0.195,
    carDisruptSec: 1.3,
    blastRadiusM: 8.5,
    projSpeedMps: 235,
    fireIntervalSec: 0.68,
    rangeMeters: 250,
    maxAmmo: 12,
    targetingConeX: 0.48,
    homingTurnRate: 1.75,
    colorHex: '#f472b6',
    glowHex: '#2dd4bf',
    soundStyle: 'missile',
  },
  blaze_f1: {
    id: 'heavy_rockets',
    vehicleId: 'blaze_f1',
    arabicName: 'الصواريخ الثقيلة',
    categoryLabel: 'انفجاري ثقيل',
    shortDesc: 'تدمير فوري للعوائق وتأثير انفجاري قوي',
    kind: 'rocket',
    autoFire: false,
    obsDamage: 145,
    carSpeedCutRatio: 0.22,
    carDisruptSec: 1.4,
    blastRadiusM: 10.5,
    projSpeedMps: 255,
    fireIntervalSec: 0.86,
    rangeMeters: 255,
    maxAmmo: 8,
    targetingConeX: 0.28,
    homingTurnRate: 0,
    colorHex: '#f43f5e',
    glowHex: '#fbbf24',
    soundStyle: 'rocket',
  },
  thunder_x: {
    id: 'adv_heavy_rockets',
    vehicleId: 'thunder_x',
    arabicName: 'الصواريخ الثقيلة المتطورة',
    categoryLabel: 'أقوى ترسانة',
    shortDesc: 'قمة التدمير: رأس حربي متطور بمدى ونطاق انفجار واسع',
    kind: 'rocket',
    autoFire: false,
    obsDamage: 165,
    carSpeedCutRatio: 0.24,
    carDisruptSec: 1.45,
    blastRadiusM: 12,
    projSpeedMps: 270,
    fireIntervalSec: 0.8,
    rangeMeters: 275,
    maxAmmo: 9,
    targetingConeX: 0.3,
    homingTurnRate: 0,
    colorHex: '#818cf8',
    glowHex: '#facc15',
    soundStyle: 'rocket',
  },
};

export function getWeaponForVehicle(vehicleId: VehicleDesignId): WeaponConfig {
  return WEAPON_CONFIGS[vehicleId] || WEAPON_CONFIGS.race_41;
}

export function getWeaponById(weaponId: WeaponId): WeaponConfig {
  return (
    Object.values(WEAPON_CONFIGS).find((w) => w.id === weaponId) || WEAPON_CONFIGS.race_41
  );
}

/**
 * Lightweight pre-allocated Object Pool for combat projectiles (avoids GC spikes on Android).
 */
export class ProjectilePool {
  private pool: Projectile[] = [];
  private seq = 1;

  constructor(capacity: number = 96) {
    for (let i = 0; i < capacity; i++) {
      this.pool.push(this.createEmptySlot(i));
    }
  }

  private createEmptySlot(idx: number): Projectile {
    return {
      id: `proj-slot-${idx}`,
      active: false,
      ownerId: '',
      weaponId: 'machine_gun',
      kind: 'bullet',
      distance: 0,
      xNorm: 0,
      vxNorm: 0,
      speedMps: 0,
      remainingRange: 0,
      obsDamage: 0,
      carSpeedCutRatio: 0,
      carDisruptSec: 0,
      blastRadiusM: 0,
      homingTurnRate: 0,
      targetCarId: null,
      branchIndex: null,
      colorHex: '#fde047',
      glowHex: '#f59e0b',
    };
  }

  resetAll(): void {
    this.seq = 1;
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
    }
  }

  acquire(init: Omit<Projectile, 'id' | 'active'>): Projectile {
    let slot = this.pool.find((p) => !p.active);
    if (!slot) {
      // Reuse oldest slot cleanly if pool ever saturates
      slot = this.pool[this.seq % this.pool.length];
    }
    slot.id = `p-${this.seq++}`;
    slot.active = true;
    slot.ownerId = init.ownerId;
    slot.weaponId = init.weaponId;
    slot.kind = init.kind;
    slot.distance = init.distance;
    slot.xNorm = init.xNorm;
    slot.vxNorm = init.vxNorm;
    slot.speedMps = init.speedMps;
    slot.remainingRange = init.remainingRange;
    slot.obsDamage = init.obsDamage;
    slot.carSpeedCutRatio = init.carSpeedCutRatio;
    slot.carDisruptSec = init.carDisruptSec;
    slot.blastRadiusM = init.blastRadiusM;
    slot.homingTurnRate = init.homingTurnRate;
    slot.targetCarId = init.targetCarId;
    slot.branchIndex = init.branchIndex;
    slot.colorHex = init.colorHex;
    slot.glowHex = init.glowHex;
    return slot;
  }

  getActive(): Projectile[] {
    return this.pool.filter((p) => p.active);
  }
}

export const SHIELD_CONFIG = {
  standardDurationSec: 6.0,
  electricDurationSec: 5.0,
  electricShockDurationSec: 1.35,
  electricShockSpeedCutRatio: 0.16,
  electricFieldLatNorm: 0.24,
  electricFieldLongMeters: 11.5,
  electricShockImmunitySec: 2.4,
};
