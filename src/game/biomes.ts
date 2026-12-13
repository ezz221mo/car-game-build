/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BiomeObstacleType, EnvironmentType, SceneryKind } from '../types';

export interface BiomeConfig {
  id: EnvironmentType;
  arabicName: string;
  groundColor: string;
  groundAltColor: string;
  groundDetailColor: string;
  roadColor: string;
  roadInnerColor: string;
  roadSpeckColor: string;
  curbColorA: string;
  curbColorB: string;
  laneLineColor: string;
  skyTopColor: string;
  skyBottomColor: string;
  horizonColor: string;
  mountainColorA: string;
  mountainColorB: string;
  sceneryTypes: SceneryKind[];
  obstacleType: BiomeObstacleType;
  weatherParticleColor: string;
}

export const BIOME_CONFIGS: Record<EnvironmentType, BiomeConfig> = {
  FOREST: {
    id: 'FOREST',
    arabicName: 'الغابة الخضراء',
    groundColor: '#14532d',
    groundAltColor: '#115c33',
    groundDetailColor: '#22c55e',
    roadColor: '#20262f',
    roadInnerColor: '#2a313c',
    roadSpeckColor: '#5b6884',
    curbColorA: '#22d3ee',
    curbColorB: '#e2e8f0',
    laneLineColor: '#f8fafc',
    skyTopColor: '#050b12',
    skyBottomColor: '#123b3a',
    horizonColor: '#1c6b5f',
    mountainColorA: '#0d2b2a',
    mountainColorB: '#14413c',
    sceneryTypes: ['forest_pine', 'forest_oak', 'forest_bush'],
    obstacleType: 'tree',
    weatherParticleColor: '#86efac',
  },
  FROZEN: {
    id: 'FROZEN',
    arabicName: 'البيئة الجليدية',
    groundColor: '#dbeafe',
    groundAltColor: '#c7ddf7',
    groundDetailColor: '#ffffff',
    roadColor: '#1e2a3a',
    roadInnerColor: '#27364a',
    roadSpeckColor: '#64748b',
    curbColorA: '#38bdf8',
    curbColorB: '#ffffff',
    laneLineColor: '#e2e8f0',
    skyTopColor: '#061225',
    skyBottomColor: '#2b6f9e',
    horizonColor: '#7dd3fc',
    mountainColorA: '#1e3a5f',
    mountainColorB: '#2c5282',
    sceneryTypes: ['ice_pine', 'ice_crystal', 'ice_mound'],
    obstacleType: 'snowman',
    weatherParticleColor: '#ffffff',
  },
  DESERT: {
    id: 'DESERT',
    arabicName: 'البيئة الصحراوية',
    groundColor: '#d9a05b',
    groundAltColor: '#c98f4d',
    groundDetailColor: '#ffe0a8',
    roadColor: '#241f22',
    roadInnerColor: '#2e282b',
    roadSpeckColor: '#8b7355',
    curbColorA: '#f59e0b',
    curbColorB: '#f8fafc',
    laneLineColor: '#fde68a',
    skyTopColor: '#1a0f1f',
    skyBottomColor: '#8a4b2a',
    horizonColor: '#f0a868',
    mountainColorA: '#4a2b2f',
    mountainColorB: '#6b3d33',
    sceneryTypes: ['desert_cactus', 'desert_dune', 'desert_rock'],
    obstacleType: 'sand_hazard',
    weatherParticleColor: '#fde68a',
  },
  CITY: {
    id: 'CITY',
    arabicName: 'مدينة النيون',
    groundColor: '#1b2230',
    groundAltColor: '#141a26',
    groundDetailColor: '#2b3a52',
    roadColor: '#262b38',
    roadInnerColor: '#31384a',
    roadSpeckColor: '#5b6884',
    curbColorA: '#22d3ee',
    curbColorB: '#f43f5e',
    laneLineColor: '#e2e8f0',
    skyTopColor: '#050a18',
    skyBottomColor: '#12233f',
    horizonColor: '#1b3b5c',
    mountainColorA: '#0e2036',
    mountainColorB: '#17324f',
    sceneryTypes: ['city_tower', 'city_sign', 'city_lamp'],
    obstacleType: 'city_barrier',
    weatherParticleColor: '#7dd3fc',
  },
  VOLCANO: {
    id: 'VOLCANO',
    arabicName: 'البركان',
    groundColor: '#3a1f1a',
    groundAltColor: '#2e1915',
    groundDetailColor: '#ff7a45',
    roadColor: '#241417',
    roadInnerColor: '#2e1a1d',
    roadSpeckColor: '#7f3b2e',
    curbColorA: '#ff6b35',
    curbColorB: '#ffd166',
    laneLineColor: '#ffb703',
    skyTopColor: '#1a0505',
    skyBottomColor: '#7f1d1d',
    horizonColor: '#ff5f1f',
    mountainColorA: '#3f1210',
    mountainColorB: '#6b1d14',
    sceneryTypes: ['volcano_rock', 'volcano_spike', 'volcano_vent'],
    obstacleType: 'lava_rock',
    weatherParticleColor: '#fb923c',
  },
  COAST: {
    id: 'COAST',
    arabicName: 'الساحل',
    groundColor: '#e8d8a8',
    groundAltColor: '#dfcd98',
    groundDetailColor: '#fff3cf',
    roadColor: '#3b3f4a',
    roadInnerColor: '#464b58',
    roadSpeckColor: '#8b93a5',
    curbColorA: '#0ea5e9',
    curbColorB: '#ffffff',
    laneLineColor: '#ffffff',
    skyTopColor: '#0b2a4a',
    skyBottomColor: '#67c7e8',
    horizonColor: '#a7e8f5',
    mountainColorA: '#1e6091',
    mountainColorB: '#2a8ab5',
    sceneryTypes: ['coast_palm', 'coast_rock', 'coast_umbrella'],
    obstacleType: 'palm_log',
    weatherParticleColor: '#e0f2fe',
  },
};

export const BIOME_ORDER: EnvironmentType[] = ['FOREST', 'FROZEN', 'DESERT', 'CITY', 'VOLCANO', 'COAST'];

export function getBiomeConfig(env: EnvironmentType): BiomeConfig {
  return BIOME_CONFIGS[env] || BIOME_CONFIGS.FOREST;
}

