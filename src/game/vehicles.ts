/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CIRCUIT_TOTAL_DISTANCE } from './track';

export type VehicleDesignId =
  | 'race_41'
  | 'turbo_99'
  | 'falcon_x'
  | 'velocity_r'
  | 'nitro_v8'
  | 'apex_07'
  | 'storm_gt'
  | 'phantom_rs'
  | 'titan_r'
  | 'vortex_12'
  | 'blaze_f1'
  | 'thunder_x';

export type BodyArchetype =
  | 'street_coupe'
  | 'sport_hatch'
  | 'touring_fastback'
  | 'gt_endurance'
  | 'muscle_aero'
  | 'exotic_mid'
  | 'track_special'
  | 'stealth_blade'
  | 'gt3_widebody'
  | 'hyper_wedge'
  | 'formula_open'
  | 'apex_proto';

export type LiveryPattern =
  | 'twin_offset'
  | 'roof_contrast'
  | 'pinstripe_wing'
  | 'chevron_dart'
  | 'hood_bars'
  | 'center_spine'
  | 'aqua_sweep'
  | 'stealth_facet'
  | 'gt3_banner'
  | 'venturi_slashes'
  | 'f1_arrow'
  | 'lmp_crest';

export type WheelDesign =
  | '5_spoke'
  | '6_spoke_rally'
  | 'multi_mesh'
  | '10_spoke_machined'
  | 'deep_dish'
  | 'y_forged'
  | 'aero_cover'
  | 'turbine_blade'
  | 'bronze_racing'
  | 'split_star'
  | 'open_slick'
  | 'carbon_disc';

export type SteeringWheelStyle =
  | 'classic_3spoke'
  | 'rally_dish'
  | 'touring_gt'
  | 'flat_bottom'
  | 'muscle_billet'
  | 'exotic_carbon'
  | 'track_alcantara'
  | 'stealth_yoke'
  | 'gt3_display'
  | 'hyper_butterfly'
  | 'formula_carbon'
  | 'prototype_led';

export interface VehicleSpec {
  id: VehicleDesignId;
  name: string;
  categoryLabel: string;
  tagline: string;
  number: string;
  tier: number; // 1..12 progression
  primaryHex: string;
  secondaryHex: string;
  lightHex: string;
  accentHex: string;
  wingHex: string;
  /** Closely balanced max speeds centered around 400..452 km/h */
  maxSpeed: number; // km/h
  acceleration: number; // km/h per sec
  handling: number; // overall steering responsiveness
  steeringResponse: number; // 0.85..1.18
  steeringPrecision: number; // 0.85..1.18
  stability: number; // 0.84..1.18
  cornering: number; // 0.86..1.18
  gripRecovery: number; // 0.85..1.18
  boostEfficiency: number; // 1.00..1.12
  overallRating: number; // 68..98 honest overall rating
  speedClassLabel: string;
  /** Distinct Stylized 2.5D Automotive Design Traits (12 unique silhouettes & finishes) */
  bodyArchetype: BodyArchetype;
  liveryPattern: LiveryPattern;
  wheelDesign: WheelDesign;
  steeringWheelStyle: SteeringWheelStyle;
  bodyWidthFactor: number;
  bodyLengthFactor: number;
  paintFinish: 'gloss' | 'metallic' | 'satin' | 'pearl';
  noseStyle: 'sculpted' | 'split_splitter' | 'wedge' | 'muscle_grille' | 'canard_aero' | 'twin_intake';
  frontWingStyle: 'street_lip' | 'carbon_splitter' | 'canard_pro' | 'gt_blade' | 'aero_tunnel' | 'hyper_fang';
  sidepodStyle: 'clean' | 'vented' | 'widebody' | 'sculpted_blade' | 'ground_effect' | 'double_duct';
  rearWingStyle: 'ducktail' | 'twin_pylon' | 'gt_carbon' | 'swan_neck' | 'active_split' | 'triple_blade';
  headlightStyle: 'twin_led' | 'matrix_blade' | 'halo_ring' | 'laser_slit';
  taillightStyle: 'full_bar' | 'quad_ring' | 'claw_led' | 'wing_strip';
  tireStyle: 'sport' | 'wide_rear' | 'semi_slick' | 'aero_disc';
  exhaustStyle: 'dual' | 'quad' | 'central' | 'diffuser';
  hasRoofScoop: boolean;
  hasHoodVents: boolean;
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'race_41',
    name: 'نسر ٤١',
    categoryLabel: 'كوبيه نادي رياضي',
    tagline: 'سيارة انطلاق متوازنة وتوجيه مريح ومنافسة قوية من البداية',
    number: '41',
    tier: 1,
    primaryHex: '#ff2e93',
    secondaryHex: '#a3125f',
    lightHex: '#ffb3d9',
    accentHex: '#f8fafc',
    wingHex: '#1e293b',
    maxSpeed: 400,
    acceleration: 70,
    handling: 0.96,
    steeringResponse: 0.94,
    steeringPrecision: 0.92,
    stability: 0.93,
    cornering: 0.94,
    gripRecovery: 0.95,
    boostEfficiency: 1.0,
    overallRating: 72,
    speedClassLabel: 'C1',
    bodyArchetype: 'street_coupe',
    liveryPattern: 'twin_offset',
    wheelDesign: '5_spoke',
    steeringWheelStyle: 'classic_3spoke',
    bodyWidthFactor: 0.96,
    bodyLengthFactor: 0.97,
    paintFinish: 'gloss',
    noseStyle: 'sculpted',
    frontWingStyle: 'street_lip',
    sidepodStyle: 'clean',
    rearWingStyle: 'ducktail',
    headlightStyle: 'twin_led',
    taillightStyle: 'quad_ring',
    tireStyle: 'sport',
    exhaustStyle: 'dual',
    hasRoofScoop: false,
    hasHoodVents: false,
  },
  {
    id: 'turbo_99',
    name: 'شمس RS',
    categoryLabel: 'هاتشباك تيربو',
    tagline: 'عزم دوران مبكر وتوجيه نشط بالمنعطفات الضيقة',
    number: '99',
    tier: 2,
    primaryHex: '#ffd23f',
    secondaryHex: '#c98a00',
    lightHex: '#fff1a8',
    accentHex: '#0f172a',
    wingHex: '#0f172a',
    maxSpeed: 406,
    acceleration: 75,
    handling: 0.97,
    steeringResponse: 0.96,
    steeringPrecision: 0.93,
    stability: 0.92,
    cornering: 0.95,
    gripRecovery: 0.94,
    boostEfficiency: 1.02,
    overallRating: 75,
    speedClassLabel: 'C2',
    bodyArchetype: 'sport_hatch',
    liveryPattern: 'roof_contrast',
    wheelDesign: '6_spoke_rally',
    steeringWheelStyle: 'rally_dish',
    bodyWidthFactor: 0.98,
    bodyLengthFactor: 0.9,
    paintFinish: 'gloss',
    noseStyle: 'muscle_grille',
    frontWingStyle: 'carbon_splitter',
    sidepodStyle: 'vented',
    rearWingStyle: 'twin_pylon',
    headlightStyle: 'halo_ring',
    taillightStyle: 'claw_led',
    tireStyle: 'sport',
    exhaustStyle: 'dual',
    hasRoofScoop: false,
    hasHoodVents: true,
  },
  {
    id: 'falcon_x',
    name: 'زمرد GT',
    categoryLabel: 'تورينج فاستباك',
    tagline: 'ثبات ممتاز أثناء التجاوز وتماسك نظيف على الكبح',
    number: '08',
    tier: 3,
    primaryHex: '#2ee59d',
    secondaryHex: '#0a8a5b',
    lightHex: '#b7ffe0',
    accentHex: '#fde047',
    wingHex: '#0f172a',
    maxSpeed: 411,
    acceleration: 74,
    handling: 1.0,
    steeringResponse: 0.98,
    steeringPrecision: 0.97,
    stability: 0.97,
    cornering: 0.98,
    gripRecovery: 0.98,
    boostEfficiency: 1.02,
    overallRating: 77,
    speedClassLabel: 'C3',
    bodyArchetype: 'touring_fastback',
    liveryPattern: 'pinstripe_wing',
    wheelDesign: 'multi_mesh',
    steeringWheelStyle: 'touring_gt',
    bodyWidthFactor: 0.98,
    bodyLengthFactor: 1.01,
    paintFinish: 'metallic',
    noseStyle: 'split_splitter',
    frontWingStyle: 'canard_pro',
    sidepodStyle: 'clean',
    rearWingStyle: 'twin_pylon',
    headlightStyle: 'matrix_blade',
    taillightStyle: 'full_bar',
    tireStyle: 'semi_slick',
    exhaustStyle: 'dual',
    hasRoofScoop: false,
    hasHoodVents: true,
  },
  {
    id: 'velocity_r',
    name: 'برق كوبالت',
    categoryLabel: 'جي تي التحمل',
    tagline: 'هيكل كوبيه رياضي بدقة توجيه عالية عند السرعات المتوسطة',
    number: '17',
    tier: 4,
    primaryHex: '#35a8ff',
    secondaryHex: '#1457b8',
    lightHex: '#bfe4ff',
    accentHex: '#38bdf8',
    wingHex: '#0f172a',
    maxSpeed: 416,
    acceleration: 78,
    handling: 1.02,
    steeringResponse: 1.01,
    steeringPrecision: 1.01,
    stability: 0.99,
    cornering: 1.01,
    gripRecovery: 1.0,
    boostEfficiency: 1.03,
    overallRating: 80,
    speedClassLabel: 'B1',
    bodyArchetype: 'gt_endurance',
    liveryPattern: 'chevron_dart',
    wheelDesign: '10_spoke_machined',
    steeringWheelStyle: 'flat_bottom',
    bodyWidthFactor: 1.02,
    bodyLengthFactor: 1.03,
    paintFinish: 'metallic',
    noseStyle: 'canard_aero',
    frontWingStyle: 'gt_blade',
    sidepodStyle: 'sculpted_blade',
    rearWingStyle: 'gt_carbon',
    headlightStyle: 'laser_slit',
    taillightStyle: 'wing_strip',
    tireStyle: 'semi_slick',
    exhaustStyle: 'quad',
    hasRoofScoop: true,
    hasHoodVents: false,
  },
  {
    id: 'nitro_v8',
    name: 'فهد V8',
    categoryLabel: 'ماسل فاستباك V8',
    tagline: 'دفع V8 شرس وتفوق واضح في الخروج من الزوايا الحادة',
    number: '16',
    tier: 5,
    primaryHex: '#ff8a3d',
    secondaryHex: '#b8470a',
    lightHex: '#ffd2ac',
    accentHex: '#f8fafc',
    wingHex: '#18181b',
    maxSpeed: 421,
    acceleration: 83,
    handling: 1.01,
    steeringResponse: 1.0,
    steeringPrecision: 0.99,
    stability: 1.01,
    cornering: 1.0,
    gripRecovery: 1.02,
    boostEfficiency: 1.06,
    overallRating: 82,
    speedClassLabel: 'B2',
    bodyArchetype: 'muscle_aero',
    liveryPattern: 'hood_bars',
    wheelDesign: 'deep_dish',
    steeringWheelStyle: 'muscle_billet',
    bodyWidthFactor: 1.07,
    bodyLengthFactor: 1.02,
    paintFinish: 'metallic',
    noseStyle: 'muscle_grille',
    frontWingStyle: 'carbon_splitter',
    sidepodStyle: 'widebody',
    rearWingStyle: 'gt_carbon',
    headlightStyle: 'halo_ring',
    taillightStyle: 'quad_ring',
    tireStyle: 'wide_rear',
    exhaustStyle: 'quad',
    hasRoofScoop: false,
    hasHoodVents: true,
  },
  {
    id: 'apex_07',
    name: 'بنفسج ٠٧',
    categoryLabel: 'سوبركار وسطي المحرك',
    tagline: 'توازن هوائي متطور واستقرار واضح في المنعطفات المتعاقبة',
    number: '07',
    tier: 6,
    primaryHex: '#a05bff',
    secondaryHex: '#5a21b8',
    lightHex: '#dcc4ff',
    accentHex: '#fde047',
    wingHex: '#0f172a',
    maxSpeed: 426,
    acceleration: 81,
    handling: 1.06,
    steeringResponse: 1.05,
    steeringPrecision: 1.06,
    stability: 1.04,
    cornering: 1.06,
    gripRecovery: 1.04,
    boostEfficiency: 1.05,
    overallRating: 84,
    speedClassLabel: 'B3',
    bodyArchetype: 'exotic_mid',
    liveryPattern: 'center_spine',
    wheelDesign: 'y_forged',
    steeringWheelStyle: 'exotic_carbon',
    bodyWidthFactor: 1.04,
    bodyLengthFactor: 1.0,
    paintFinish: 'pearl',
    noseStyle: 'wedge',
    frontWingStyle: 'canard_pro',
    sidepodStyle: 'sculpted_blade',
    rearWingStyle: 'swan_neck',
    headlightStyle: 'matrix_blade',
    taillightStyle: 'claw_led',
    tireStyle: 'semi_slick',
    exhaustStyle: 'diffuser',
    hasRoofScoop: true,
    hasHoodVents: true,
  },
  {
    id: 'storm_gt',
    name: 'عاصفة GT',
    categoryLabel: 'سباق حلبات ديناميكي',
    tagline: 'انسيابية GT مخصصة لامتصاص الارتطام واستعادة المسار سريعاً',
    number: '24',
    tier: 7,
    primaryHex: '#35e0ff',
    secondaryHex: '#0a7f99',
    lightHex: '#c4f6ff',
    accentHex: '#f8fafc',
    wingHex: '#020617',
    maxSpeed: 430,
    acceleration: 84,
    handling: 1.07,
    steeringResponse: 1.06,
    steeringPrecision: 1.07,
    stability: 1.08,
    cornering: 1.07,
    gripRecovery: 1.08,
    boostEfficiency: 1.06,
    overallRating: 87,
    speedClassLabel: 'A1',
    bodyArchetype: 'track_special',
    liveryPattern: 'aqua_sweep',
    wheelDesign: 'aero_cover',
    steeringWheelStyle: 'track_alcantara',
    bodyWidthFactor: 1.05,
    bodyLengthFactor: 1.04,
    paintFinish: 'metallic',
    noseStyle: 'twin_intake',
    frontWingStyle: 'aero_tunnel',
    sidepodStyle: 'ground_effect',
    rearWingStyle: 'swan_neck',
    headlightStyle: 'laser_slit',
    taillightStyle: 'full_bar',
    tireStyle: 'aero_disc',
    exhaustStyle: 'diffuser',
    hasRoofScoop: true,
    hasHoodVents: false,
  },
  {
    id: 'phantom_rs',
    name: 'طيف أسود',
    categoryLabel: 'مقاتلة كربونية شبحية',
    tagline: 'هيكل كربوني شرس بمشتتات أمامية ودقة توجيه جراحية',
    number: '13',
    tier: 8,
    primaryHex: '#2b2a3d',
    secondaryHex: '#0f0e1a',
    lightHex: '#9a97c4',
    accentHex: '#f43f5e',
    wingHex: '#f43f5e',
    maxSpeed: 434,
    acceleration: 86,
    handling: 1.1,
    steeringResponse: 1.09,
    steeringPrecision: 1.1,
    stability: 1.08,
    cornering: 1.1,
    gripRecovery: 1.08,
    boostEfficiency: 1.07,
    overallRating: 89,
    speedClassLabel: 'A2',
    bodyArchetype: 'stealth_blade',
    liveryPattern: 'stealth_facet',
    wheelDesign: 'turbine_blade',
    steeringWheelStyle: 'stealth_yoke',
    bodyWidthFactor: 1.05,
    bodyLengthFactor: 1.02,
    paintFinish: 'satin',
    noseStyle: 'split_splitter',
    frontWingStyle: 'hyper_fang',
    sidepodStyle: 'double_duct',
    rearWingStyle: 'active_split',
    headlightStyle: 'laser_slit',
    taillightStyle: 'claw_led',
    tireStyle: 'aero_disc',
    exhaustStyle: 'central',
    hasRoofScoop: true,
    hasHoodVents: true,
  },
  {
    id: 'titan_r',
    name: 'جبّار R',
    categoryLabel: 'GT3 عريضة الهيكل',
    tagline: 'إطارات خلفية عريضة وثبات ميكانيكي مذهل عند الزوايا القائمة',
    number: '55',
    tier: 9,
    primaryHex: '#e6ecff',
    secondaryHex: '#8a93c0',
    lightHex: '#ffffff',
    accentHex: '#38bdf8',
    wingHex: '#0ea5e9',
    maxSpeed: 438,
    acceleration: 89,
    handling: 1.09,
    steeringResponse: 1.08,
    steeringPrecision: 1.09,
    stability: 1.12,
    cornering: 1.11,
    gripRecovery: 1.11,
    boostEfficiency: 1.08,
    overallRating: 91,
    speedClassLabel: 'S1',
    bodyArchetype: 'gt3_widebody',
    liveryPattern: 'gt3_banner',
    wheelDesign: 'bronze_racing',
    steeringWheelStyle: 'gt3_display',
    bodyWidthFactor: 1.1,
    bodyLengthFactor: 1.03,
    paintFinish: 'metallic',
    noseStyle: 'canard_aero',
    frontWingStyle: 'gt_blade',
    sidepodStyle: 'widebody',
    rearWingStyle: 'triple_blade',
    headlightStyle: 'matrix_blade',
    taillightStyle: 'wing_strip',
    tireStyle: 'wide_rear',
    exhaustStyle: 'quad',
    hasRoofScoop: false,
    hasHoodVents: true,
  },
  {
    id: 'vortex_12',
    name: 'دوّامة ماجنتا',
    categoryLabel: 'هايبر كار فنتوري',
    tagline: 'قنوات فنتوري مزدوجة وتوجيه فائق السلاسة عبر التعرجات',
    number: '12',
    tier: 10,
    primaryHex: '#ff5470',
    secondaryHex: '#a1112c',
    lightHex: '#ffc2cc',
    accentHex: '#2dd4bf',
    wingHex: '#14b8a6',
    maxSpeed: 442,
    acceleration: 90,
    handling: 1.13,
    steeringResponse: 1.13,
    steeringPrecision: 1.14,
    stability: 1.12,
    cornering: 1.13,
    gripRecovery: 1.12,
    boostEfficiency: 1.09,
    overallRating: 93,
    speedClassLabel: 'S2',
    bodyArchetype: 'hyper_wedge',
    liveryPattern: 'venturi_slashes',
    wheelDesign: 'split_star',
    steeringWheelStyle: 'hyper_butterfly',
    bodyWidthFactor: 1.06,
    bodyLengthFactor: 1.05,
    paintFinish: 'pearl',
    noseStyle: 'wedge',
    frontWingStyle: 'aero_tunnel',
    sidepodStyle: 'ground_effect',
    rearWingStyle: 'swan_neck',
    headlightStyle: 'laser_slit',
    taillightStyle: 'full_bar',
    tireStyle: 'semi_slick',
    exhaustStyle: 'diffuser',
    hasRoofScoop: true,
    hasHoodVents: true,
  },
  {
    id: 'blaze_f1',
    name: 'لهب F1',
    categoryLabel: 'فورمولا مقعد مفتوح',
    tagline: 'نموذج حلبات متكامل بجناح ثلاثي واستجابة فورية للتيربو',
    number: '77',
    tier: 11,
    primaryHex: '#ff6a2e',
    secondaryHex: '#222033',
    lightHex: '#ffd0b8',
    accentHex: '#fbbf24',
    wingHex: '#fbbf24',
    maxSpeed: 446,
    acceleration: 92,
    handling: 1.15,
    steeringResponse: 1.15,
    steeringPrecision: 1.15,
    stability: 1.14,
    cornering: 1.15,
    gripRecovery: 1.14,
    boostEfficiency: 1.11,
    overallRating: 95,
    speedClassLabel: 'X1',
    bodyArchetype: 'formula_open',
    liveryPattern: 'f1_arrow',
    wheelDesign: 'open_slick',
    steeringWheelStyle: 'formula_carbon',
    bodyWidthFactor: 1.02,
    bodyLengthFactor: 1.08,
    paintFinish: 'metallic',
    noseStyle: 'twin_intake',
    frontWingStyle: 'hyper_fang',
    sidepodStyle: 'double_duct',
    rearWingStyle: 'triple_blade',
    headlightStyle: 'matrix_blade',
    taillightStyle: 'wing_strip',
    tireStyle: 'aero_disc',
    exhaustStyle: 'central',
    hasRoofScoop: true,
    hasHoodVents: true,
  },
  {
    id: 'thunder_x',
    name: 'رعد X',
    categoryLabel: 'نموذج لومان الاختباري',
    tagline: 'قمة هندسة البطولة: توازن استثنائي وأعلى دقة في الزوايا الحادة',
    number: '88',
    tier: 12,
    primaryHex: '#7cff4d',
    secondaryHex: '#2f8a12',
    lightHex: '#d6ffbf',
    accentHex: '#facc15',
    wingHex: '#facc15',
    maxSpeed: 452,
    acceleration: 94,
    handling: 1.18,
    steeringResponse: 1.18,
    steeringPrecision: 1.18,
    stability: 1.18,
    cornering: 1.18,
    gripRecovery: 1.18,
    boostEfficiency: 1.12,
    overallRating: 98,
    speedClassLabel: 'APEX',
    bodyArchetype: 'apex_proto',
    liveryPattern: 'lmp_crest',
    wheelDesign: 'carbon_disc',
    steeringWheelStyle: 'prototype_led',
    bodyWidthFactor: 1.06,
    bodyLengthFactor: 1.09,
    paintFinish: 'pearl',
    noseStyle: 'canard_aero',
    frontWingStyle: 'hyper_fang',
    sidepodStyle: 'ground_effect',
    rearWingStyle: 'active_split',
    headlightStyle: 'laser_slit',
    taillightStyle: 'full_bar',
    tireStyle: 'aero_disc',
    exhaustStyle: 'diffuser',
    hasRoofScoop: true,
    hasHoodVents: true,
  },
];

export function getVehicleById(id: VehicleDesignId): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
}

export function isValidVehicleId(id: string): id is VehicleDesignId {
  return VEHICLES.some((v) => v.id === id);
}

export function getTrackDistanceForSpeed(_maxSpeedKmH?: number): number {
  return CIRCUIT_TOTAL_DISTANCE;
}
