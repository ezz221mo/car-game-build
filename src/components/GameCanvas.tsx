/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import {
  BranchZone,
  CameraMode,
  Car,
  Coin,
  CoinPopup,
  ControlMode,
  EnvironmentType,
  ImpactEffect,
  Obstacle,
  PowerUp,
  Projectile,
  TrackHazard,
  TrackScenery,
} from '../types';
import { getBiomeConfig, BiomeConfig } from '../game/biomes';
import { getVehicleById } from '../game/vehicles';
import { considerHighlight } from '../game/highlight';
import {
  GRID_COLS_XNORM,
  GRID_ROWS_DIST,
  ROAD_HALF_WIDTH_METERS,
  START_LINE_DISTANCE,
  TRACK_CORNERS,
  getBranchGeometryAt,
  getBranchWorldPointAt,
  getBranchZoneAt,
  getProjectedCurveOffset,
  getRightExtensionNormAt,
  getTrackCurvature,
  getTrackSampleAt,
  getUpcomingCornerWarning,
  getWorldPointAt,
} from '../game/track';
import { findDistanceWindow, getHazardRuntimeState, SKILL } from '../game/raceEngine';
import { drawToonCarRear, drawToonCarTopDown } from '../game/carArt';
import { drawToonScenery, drawToonObstacle } from '../game/toonWorld';
import {
  drawCarNameplate,
  drawCoinPopup,
  drawCornerChevronSign,
  drawDestructibleHpBar,
  drawExhaustParticle,
  drawFinishArch,
  drawImpactBurst,
  drawMirrorOncomingCar,
  drawProjectileSprite,
  drawStylizedAmmoPickup,
  drawStylizedCoinPickup,
  drawStylizedElectricShieldPickup,
  drawStylizedFuelPickup,
  drawStylizedShieldPickup,
  drawStylizedTurboPickup,
  drawTrackHazard,
  drawWorldStartLineAndGrid,
  SpriteRenderQuality,
} from '../game/arcadeSprites';
import { GraphicsSettings } from '../utils/settingsStorage';

// Personal-best ghost pace: records the player's distance each second, compares with the best finished run per track.
interface BestRun { time: number; samples: number[] }
let ghostEnv = '';
let ghostBest: BestRun | null = null;
let ghostSamples: number[] = [];
let ghostSaved = false;
let ghostLastElapsed = 0;
let ghostNewRecord = false;
const loadBest = (env: string): BestRun | null => {
  try {
    const raw = localStorage.getItem('hr_best_' + env);
    return raw ? (JSON.parse(raw) as BestRun) : null;
  } catch {
    return null;
  }
};
const bestDistanceAt = (b: BestRun, t: number): number => {
  const i = Math.floor(t);
  if (i >= b.samples.length - 1) return b.samples[b.samples.length - 1] + (t - (b.samples.length - 1)) * 80;
  const f = t - i;
  return b.samples[i] + (b.samples[i + 1] - b.samples[i]) * f;
};

const drawSkillOverlay = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  player: { distance: number; finished: boolean; finishTime: number | null },
  env: string,
  elapsed: number,
  localHud: boolean
) => {
  if (!localHud) return;
  // new race detection
  if (env !== ghostEnv || elapsed < ghostLastElapsed - 0.5) {
    ghostEnv = env;
    ghostBest = loadBest(env);
    ghostSamples = [];
    ghostSaved = false;
    ghostNewRecord = false;
  }
  ghostLastElapsed = elapsed;
  if (!player.finished && elapsed > 0.5) {
    const idx = Math.floor(elapsed);
    while (ghostSamples.length <= idx) ghostSamples.push(player.distance);
  }
  if (player.finished && player.finishTime && !ghostSaved) {
    ghostSaved = true;
    if (!ghostBest || player.finishTime < ghostBest.time) {
      ghostNewRecord = true;
      try {
        localStorage.setItem('hr_best_' + env, JSON.stringify({ time: player.finishTime, samples: ghostSamples }));
      } catch {
        /* ignore */
      }
    }
  }
  const scale = Math.max(0.8, Math.min(1.3, height / 390));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  // drift charge bar
  if (SKILL.driftCharge > 0.08 && !player.finished) {
    const w = 130 * scale;
    const y = height * 0.62;
    const p = Math.min(1, SKILL.driftCharge / 0.7);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(width / 2 - w / 2, y, w, 7 * scale);
    ctx.fillStyle = p >= 1 ? '#facc15' : '#38bdf8';
    ctx.fillRect(width / 2 - w / 2, y, w * Math.min(1, p), 7 * scale);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${11 * scale}px sans-serif`;
    ctx.fillText(p >= 1 ? 'اترك المقود: تيربو!' : 'دريفت...', width / 2, y - 4 * scale);
  }
  // active skill turbo
  if (SKILL.boostTimer > 0) {
    const a = Math.min(1, SKILL.boostTimer / 0.4);
    ctx.fillStyle = `rgba(250,204,21,${0.2 * a})`;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = `rgba(250,204,21,${a})`;
    ctx.font = `bold ${18 * scale}px sans-serif`;
    ctx.fillText(SKILL.lastEvent === 'overtake' ? '⚡ تخطّي نظيف!' : '🔥 تيربو الدريفت!', width / 2, height * 0.36);
  }
  // ghost pace vs personal best
  if (ghostBest && !player.finished && elapsed > 3) {
    const diff = player.distance - bestDistanceAt(ghostBest, elapsed);
    const ahead = diff >= 0;
    ctx.font = `bold ${12 * scale}px sans-serif`;
    ctx.fillStyle = ahead ? '#4ade80' : '#f87171';
    ctx.fillText(`رقمك القياسي: ${ahead ? 'متقدم' : 'متأخر'} ${Math.abs(Math.round(diff))} م`, width / 2, height * 0.27);
  } else if (!ghostBest && elapsed > 3 && !player.finished) {
    ctx.font = `bold ${11 * scale}px sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('أول سباق: وقتك هيبقى رقمك القياسي', width / 2, height * 0.27);
  }
  if (player.finished) {
    ctx.font = `bold ${16 * scale}px sans-serif`;
    ctx.fillStyle = ghostNewRecord ? '#facc15' : '#e2e8f0';
    if (ghostNewRecord) ctx.fillText(`🏆 رقم قياسي جديد! ${player.finishTime?.toFixed(1)} ث`, width / 2, height * 0.34);
    else if (ghostBest) ctx.fillText(`أفضل وقت: ${ghostBest.time.toFixed(1)} ث`, width / 2, height * 0.34);
  }
  ctx.restore();
};

export type ViewMode = 'COCKPIT' | 'CHASE' | 'BUMPER';
const VIEW_ORDER: ViewMode[] = ['COCKPIT', 'CHASE', 'BUMPER'];
let viewMode: ViewMode = (() => {
  try {
    const v = localStorage.getItem('hr_view') as ViewMode | null;
    return v && VIEW_ORDER.includes(v) ? v : 'COCKPIT';
  } catch {
    return 'COCKPIT';
  }
})();
export type TimeOfDay = 'DAY' | 'DUSK' | 'NIGHT';
const TOD_ORDER: TimeOfDay[] = ['DAY', 'DUSK', 'NIGHT'];
let timeOfDay: TimeOfDay = (() => {
  try {
    const v = localStorage.getItem('hr_tod') as TimeOfDay | null;
    return v && TOD_ORDER.includes(v) ? v : 'DAY';
  } catch {
    return 'DAY';
  }
})();
const TOD_LABEL: Record<TimeOfDay, string> = { DAY: 'نهار', DUSK: 'غروب', NIGHT: 'ليل' };

// Adaptive performance: if frames run slow for ~2 s, drop effects quality (and resolution) automatically.
let perfCap = 0; // 0 = no cap, 1 = medium max, 2 = low max
let perfEma = 16;
let perfSlowMs = 0;
let perfLastT = 0;
const capQuality = (q: 'low' | 'medium' | 'high'): 'low' | 'medium' | 'high' =>
  perfCap >= 2 ? 'low' : perfCap === 1 && q === 'high' ? 'medium' : q;
let prevDamageFlash = 0;
let prevBoost = 0;
const buzz = (ms: number) => {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* ignore */
  }
};

const VIEW_LABEL: Record<ViewMode, string> = { COCKPIT: 'داخل العربية', CHASE: 'كاميرا خلفية', BUMPER: 'الصدّامة' };

interface GameCanvasProps {
  cars: Car[];
  scenery: TrackScenery[];
  obstacles: Obstacle[];
  hazards: TrackHazard[];
  powerups: PowerUp[];
  coins: Coin[];
  projectiles: Projectile[];
  branchZones: BranchZone[];
  coinPopups: CoinPopup[];
  impactEffects: ImpactEffect[];
  env: EnvironmentType;
  cameraMode: CameraMode;
  controlMode: ControlMode;
  graphicsSettings?: GraphicsSettings;
  localCarId?: string;
  isMultiplayer?: boolean;
  showPlayerNames?: boolean;
  trackDistance: number;
  elapsedTime: number;
  screenShake: number;
  isAccelerating: boolean;
  isBraking: boolean;
  isAllFinished: boolean;
  /** Coin combo streak (coin rush mode), used for highlight capture */
  coinStreak?: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
}

export interface TopDownChaseConfig {
  camAnchorX: number;
  camAnchorY: number;
  pxPerMeterNear: number;
  roadHalfPx: number;
  carScale: number;
  Z_FOCAL: number;
  Z_AHEAD_TARGET: number;
  vertScale: number;
}

export function computeTopDownChaseConfig(
  width: number,
  height: number,
  controlMode: ControlMode
): TopDownChaseConfig {
  const camAnchorX = width / 2;
  const camAnchorY = height * 0.74;
  const pxPerMeterNear = Math.min(
    12.4,
    Math.max(8.2, (width * 0.46) / (ROAD_HALF_WIDTH_METERS * 2))
  );
  const roadHalfPx = ROAD_HALF_WIDTH_METERS * pxPerMeterNear;
  const carScale = Math.min(1.06, Math.max(0.86, pxPerMeterNear / 11.4));

  // C1-continuous 2.5D tilted chase projection: maps ~132m ahead cleanly to top edge (y = 0)
  const Z_FOCAL = 76;
  const Z_AHEAD_TARGET = 132;
  const uMax = (Z_AHEAD_TARGET * Z_FOCAL) / (Z_FOCAL + Z_AHEAD_TARGET);
  const vertScale = camAnchorY / uMax;

  return {
    camAnchorX,
    camAnchorY,
    pxPerMeterNear,
    roadHalfPx,
    carScale,
    Z_FOCAL,
    Z_AHEAD_TARGET,
    vertScale,
  };
}

export function projectTopDownLocal(
  localRight: number,
  localFwd: number,
  cfg: TopDownChaseConfig
) {
  const safeFwd = Math.max(-32, localFwd);
  const denom = Math.max(24, cfg.Z_FOCAL + safeFwd);
  const persp = cfg.Z_FOCAL / denom;
  const u = (safeFwd * cfg.Z_FOCAL) / denom;
  return {
    x: cfg.camAnchorX + localRight * cfg.pxPerMeterNear * persp,
    y: cfg.camAnchorY - u * cfg.vertScale,
    persp,
    localFwd,
  };
}

export interface CockpitProjectionConfig {
  horizonY: number;
  dashTop: number;
  viewHeight: number;
  P_ZERO: number;
  Z_NEAR: number;
  Z_CAM: number;
  Z_FACTOR: number;
  roadMinHalf: number;
  roadMaxHalf: number;
  stripH: number;
  maxVisDistOffset: number;
  mirrorW: number;
  mirrorH: number;
  mirrorY: number;
  mirrorBottom: number;
  sideMirrorW: number;
  sideMirrorH: number;
  sideMirrorY: number;
}

export function computeCockpitConfig(
  width: number,
  height: number,
  textureDetail: 'low' | 'medium' | 'high' = 'medium'
): CockpitProjectionConfig {
  const horizonY = Math.floor(height * 0.285);
  const dashTop = Math.floor(height * 0.875);
  const viewHeight = Math.max(120, dashTop - horizonY);
  const P_ZERO = 0.056;
  const Z_NEAR = 2.0;
  const Z_CAM = 23.5;
  const Z_FACTOR = (1 + P_ZERO) * (Z_NEAR + Z_CAM);
  const roadMinHalf = Math.max(19, width * 0.042);
  const roadMaxHalf = Math.min(width * 0.72, 680);
  const stripH = textureDetail === 'high' ? 2 : textureDetail === 'low' ? (height > 560 ? 4 : 3) : height > 560 ? 3 : 2;
  const maxVisDistOffset = 330;

  const mirrorH = Math.max(38, Math.min(68, Math.floor(height * 0.112)));
  const mirrorW = Math.max(164, Math.min(340, Math.floor(width * 0.285)));
  const mirrorY = Math.max(38, Math.min(58, Math.floor(height * 0.098)));
  const mirrorBottom = mirrorY + mirrorH + 4;

  const sideMirrorW = Math.max(66, Math.min(148, Math.floor(width * 0.112)));
  const sideMirrorH = Math.max(36, Math.min(66, Math.floor(height * 0.108)));
  const sideMirrorY = Math.max(142, Math.floor(height * 0.375));

  return {
    horizonY,
    dashTop,
    viewHeight,
    P_ZERO,
    Z_NEAR,
    Z_CAM,
    Z_FACTOR,
    roadMinHalf,
    roadMaxHalf,
    stripH,
    maxVisDistOffset,
    mirrorW,
    mirrorH,
    mirrorY,
    mirrorBottom,
    sideMirrorW,
    sideMirrorH,
    sideMirrorY,
  };
}

export function projectCockpitRelDist(relDist: number, cfg: CockpitProjectionConfig) {
  if (relDist < cfg.Z_NEAR || relDist > cfg.maxVisDistOffset) return null;
  const p = cfg.Z_FACTOR / (relDist + cfg.Z_CAM) - cfg.P_ZERO;
  if (p <= 0.005 || p > 1.05) return null;
  const screenY = cfg.horizonY + p * cfg.viewHeight;
  return { p, screenY };
}

export const GameCanvas: React.FC<GameCanvasProps> = (props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef<GameCanvasProps>(props);
  propsRef.current = props;

  const confettiRef = useRef<ConfettiPiece[]>([]);
  const celebrationTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animId: number;

    const renderTopDownChase2D = (
      width: number,
      height: number,
      biome: BiomeConfig,
      state: GameCanvasProps
    ) => {
      const {
        cars,
        scenery,
        obstacles,
        hazards,
        powerups,
        coins,
        projectiles,
        branchZones,
        coinPopups,
        impactEffects,
        isBraking,
        controlMode,
        trackDistance,
        elapsedTime,
      } = state;
      const localId = state.localCarId || 'player';
      const player = cars.find((c) => c.id === localId) || cars.find((c) => c.id === 'player') || cars[0];
      if (!player) return;

      const showNames = state.showPlayerNames ?? true;
      const playerDist = player.distance;

      const tdCfg = computeTopDownChaseConfig(width, height, controlMode);
      const { roadHalfPx, carScale } = tdCfg;

      const playerCenterWp = getBranchWorldPointAt(
        playerDist,
        0,
        player.activeBranchIndex,
        branchZones
      );
      const playerSample = getTrackSampleAt(playerDist);
      const camHeading = playerSample.heading;
      const cosC = Math.cos(camHeading);
      const sinC = Math.sin(camHeading);

      const worldToScreen = (wx: number, wy: number) => {
        const dx = wx - playerCenterWp.x;
        const dy = wy - playerCenterWp.y;
        const localRight = dx * cosC - dy * sinC;
        const localFwd = dx * sinC + dy * cosC;
        return projectTopDownLocal(localRight, localFwd, tdCfg);
      };

      // 1. Atmospheric Terrain Backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, biome.groundAltColor);
      bgGrad.addColorStop(1, biome.groundColor);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const tileSizeM = 34;
      const startTileX = Math.floor((playerSample.x - 170) / tileSizeM) * tileSizeM;
      const startTileY = Math.floor((playerSample.y - 170) / tileSizeM) * tileSizeM;
      ctx.fillStyle = 'rgba(255,255,255,0.032)';
      for (let gx = startTileX; gx < playerSample.x + 170; gx += tileSizeM) {
        for (let gy = startTileY; gy < playerSample.y + 170; gy += tileSizeM) {
          if (Math.abs(Math.round(gx / tileSizeM) + Math.round(gy / tileSizeM)) % 2 === 0) {
            const p0 = worldToScreen(gx, gy);
            const p1 = worldToScreen(gx + tileSizeM, gy);
            const p2 = worldToScreen(gx + tileSizeM, gy + tileSizeM);
            const p3 = worldToScreen(gx, gy + tileSizeM);
            if (Math.min(p0.localFwd, p1.localFwd, p2.localFwd, p3.localFwd) <= -30) {
              continue;
            }
            if (
              Math.max(p0.x, p1.x, p2.x, p3.x) < -24 ||
              Math.min(p0.x, p1.x, p2.x, p3.x) > width + 24 ||
              Math.max(p0.y, p1.y, p2.y, p3.y) < -24 ||
              Math.min(p0.y, p1.y, p2.y, p3.y) > height + 24
            ) {
              continue;
            }
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // 2. Wide 2.5D Tilted Track Geometry Ribbons (Main Road + 3-Way Branch Ribbons)
      const backM = 28;
      const aheadM = 162;
      const stepM = 4;
      const minD = Math.max(0, Math.floor((playerDist - backM) / stepM) * stepM);
      const maxD = Math.min(trackDistance + 35, Math.ceil((playerDist + aheadM) / stepM) * stepM);

      const renderRibbonBand = (
        dStart: number,
        dEnd: number,
        branchIdx: number | null,
        zone: BranchZone | null
      ) => {
        interface RibbonSlice {
          d: number;
          c: ReturnType<typeof worldToScreen>;
          lOuter: ReturnType<typeof worldToScreen>;
          rOuter: ReturnType<typeof worldToScreen>;
          lEdge: ReturnType<typeof worldToScreen>;
          rEdge: ReturnType<typeof worldToScreen>;
          lGroove: ReturnType<typeof worldToScreen>;
          rGroove: ReturnType<typeof worldToScreen>;
          lLane: ReturnType<typeof worldToScreen>;
          rLane: ReturnType<typeof worldToScreen>;
        }
        const slices: RibbonSlice[] = [];
        for (let d = dStart; d <= dEnd; d += stepM) {
          const samp = getTrackSampleAt(d);
          const nx = Math.cos(samp.heading);
          const ny = -Math.sin(samp.heading);
          let centerOffsetM = 0;
          let halfW = ROAD_HALF_WIDTH_METERS;
          if (zone && branchIdx !== null) {
            const g = getBranchGeometryAt(d, branchIdx, zone);
            centerOffsetM = g.centerOffsetM;
            halfW = g.halfWidthM;
          }
          const rightExtraM = zone ? 0 : getRightExtensionNormAt(d) * ROAD_HALF_WIDTH_METERS;
          const cx = samp.x + nx * centerOffsetM;
          const cy = samp.y + ny * centerOffsetM;
          const rAsphaltM = halfW + rightExtraM;

          slices.push({
            d,
            c: worldToScreen(cx, cy),
            lOuter: worldToScreen(cx - nx * (halfW + 1.45), cy - ny * (halfW + 1.45)),
            rOuter: worldToScreen(cx + nx * (rAsphaltM + 1.45), cy + ny * (rAsphaltM + 1.45)),
            lEdge: worldToScreen(cx - nx * halfW, cy - ny * halfW),
            rEdge: worldToScreen(cx + nx * rAsphaltM, cy + ny * rAsphaltM),
            lGroove: worldToScreen(cx - nx * (halfW * 0.72), cy - ny * (halfW * 0.72)),
            rGroove: worldToScreen(
              cx + nx * (halfW * 0.72 + rightExtraM * 0.5),
              cy + ny * (halfW * 0.72 + rightExtraM * 0.5)
            ),
            lLane: worldToScreen(cx - nx * (halfW * 0.5), cy - ny * (halfW * 0.5)),
            rLane: worldToScreen(cx + nx * (halfW * 0.5), cy + ny * (halfW * 0.5)),
          });
        }

        for (let i = 0; i < slices.length - 1; i++) {
          const a = slices[i];
          const b = slices[i + 1];
          const stripeEven = Math.floor(a.d / 6) % 2 === 0;
          const persp = a.c.persp;

          ctx.fillStyle = stripeEven ? biome.curbColorA : biome.curbColorB;
          ctx.beginPath();
          ctx.moveTo(a.lOuter.x, a.lOuter.y);
          ctx.lineTo(a.rOuter.x, a.rOuter.y);
          ctx.lineTo(b.rOuter.x, b.rOuter.y);
          ctx.lineTo(b.lOuter.x, b.lOuter.y);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = biome.roadColor;
          ctx.beginPath();
          ctx.moveTo(a.lEdge.x, a.lEdge.y);
          ctx.lineTo(a.rEdge.x, a.rEdge.y);
          ctx.lineTo(b.rEdge.x, b.rEdge.y);
          ctx.lineTo(b.lEdge.x, b.lEdge.y);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = biome.roadInnerColor;
          ctx.beginPath();
          ctx.moveTo(a.lGroove.x, a.lGroove.y);
          ctx.lineTo(a.rGroove.x, a.rGroove.y);
          ctx.lineTo(b.rGroove.x, b.rGroove.y);
          ctx.lineTo(b.lGroove.x, b.lGroove.y);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(248, 250, 252, 0.56)';
          ctx.lineWidth = Math.max(1.2, 2.2 * persp);
          ctx.beginPath();
          ctx.moveTo(a.lEdge.x, a.lEdge.y);
          ctx.lineTo(b.lEdge.x, b.lEdge.y);
          ctx.moveTo(a.rEdge.x, a.rEdge.y);
          ctx.lineTo(b.rEdge.x, b.rEdge.y);
          ctx.stroke();

          if (Math.floor(a.d / 12) % 2 === 0) {
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
            ctx.lineWidth = Math.max(1, 1.5 * persp);
            ctx.beginPath();
            ctx.moveTo(a.lLane.x, a.lLane.y);
            ctx.lineTo(b.lLane.x, b.lLane.y);
            ctx.moveTo(a.rLane.x, a.rLane.y);
            ctx.lineTo(b.rLane.x, b.rLane.y);
            ctx.stroke();

            ctx.strokeStyle = biome.laneLineColor;
            ctx.lineWidth = Math.max(1.4, 3 * persp);
            ctx.beginPath();
            ctx.moveTo(a.c.x, a.c.y);
            ctx.lineTo(b.c.x, b.c.y);
            ctx.stroke();
          }
        }
      };

      // Split [minD, maxD] across main road and any overlapping BranchZone into clean sub-intervals
      let cursorD = minD;
      const overlappingZones = branchZones.filter(
        (z) => z.mergeEndDist >= minD && z.splitStartDist <= maxD
      );
      for (const z of overlappingZones) {
        if (cursorD < z.splitStartDist) {
          const segEnd = Math.min(maxD, z.splitStartDist);
          if (segEnd > cursorD) renderRibbonBand(cursorD, segEnd, null, null);
          cursorD = segEnd;
        }
        const zStart = Math.max(cursorD, z.splitStartDist);
        const zEnd = Math.min(maxD, z.mergeEndDist);
        if (zEnd > zStart) {
          // Draw all 3 parallel forks symmetrically (never disclose route type visually before entry)
          renderRibbonBand(zStart, zEnd, 0, z);
          renderRibbonBand(zStart, zEnd, 2, z);
          renderRibbonBand(zStart, zEnd, 1, z);
          cursorD = zEnd;
        }
      }
      if (cursorD < maxD) {
        renderRibbonBand(cursorD, maxD, null, null);
      }

      // 3. Sharp Corner Chevron Barrier Walls & Painted Asphalt Arrows
      for (let i = 0; i < TRACK_CORNERS.length; i++) {
        const corner = TRACK_CORNERS[i];
        if (corner.end < minD - 20 || corner.start > maxD + 30) continue;

        [corner.start - 72, corner.start - 36].forEach((arrowDist) => {
          if (arrowDist >= minD && arrowDist <= maxD) {
            const s = getTrackSampleAt(arrowDist);
            const p = worldToScreen(s.x, s.y);
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(s.heading - camHeading);
            ctx.scale(p.persp, p.persp);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
            const sign = corner.dir === 'right' ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(-4, 14);
            ctx.lineTo(-4, -2);
            ctx.lineTo(sign * 14, -14);
            ctx.lineTo(sign * 10, -20);
            ctx.lineTo(sign * 24, -16);
            ctx.lineTo(sign * 18, -4);
            ctx.lineTo(sign * 15, -9);
            ctx.lineTo(4, 0);
            ctx.lineTo(4, 14);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        });

        const baseOuter = corner.dir === 'right' ? -1.16 : 1.16;
        for (let t = 0.15; t <= 0.85; t += 0.35) {
          const cd = corner.start + corner.length * t;
          if (cd >= minD && cd <= maxD) {
            const outerXNorm =
              corner.dir === 'left' ? baseOuter + getRightExtensionNormAt(cd) : baseOuter;
            const wp = getWorldPointAt(cd, outerXNorm);
            const sp = worldToScreen(wp.x, wp.y);
            drawCornerChevronSign(ctx, sp.x, sp.y, corner.dir, 0.88 * sp.persp);
          }
        }
      }

      // 4. World-Projected 12-Slot Starting Grid & Start Line (Aligned 1:1 with vehicle starting coordinates!)
      if (minD <= START_LINE_DISTANCE + 8) {
        drawWorldStartLineAndGrid(
          ctx,
          worldToScreen,
          getWorldPointAt,
          START_LINE_DISTANCE,
          GRID_ROWS_DIST,
          GRID_COLS_XNORM,
          camHeading,
          tdCfg.pxPerMeterNear,
          (dist) => {
            const s = getTrackSampleAt(dist);
            return worldToScreen(s.x, s.y).persp;
          }
        );
      }

      if (trackDistance >= minD && trackDistance <= maxD) {
        const fSamp = getTrackSampleAt(trackDistance);
        const fCenter = worldToScreen(fSamp.x, fSamp.y);
        ctx.save();
        ctx.translate(fCenter.x, fCenter.y);
        ctx.rotate(fSamp.heading - camHeading);
        drawFinishArch(
          ctx,
          -roadHalfPx * fCenter.persp,
          roadHalfPx * fCenter.persp,
          0,
          width,
          Math.max(0.32, fCenter.persp)
        );
        ctx.restore();
      }

      // 5. Windowed Roadside Scenery (binary-search O(log N + K) across 50 km)
      const visScenery = findDistanceWindow(scenery, minD, maxD, (s) => s.y);
      for (let i = 0; i < visScenery.length; i++) {
        const s = visScenery[i];
        const z = getBranchZoneAt(s.y, branchZones);
        const branchSpread = z ? 2.55 : 0;
        const rightApron = s.side === 'right' ? getRightExtensionNormAt(s.y) : 0;
        const sideX =
          s.side === 'left'
            ? -1.24 - branchSpread - s.offset * 0.013
            : 1.24 + branchSpread + rightApron + s.offset * 0.013;
        const wp = getWorldPointAt(s.y, sideX);
        const sp = worldToScreen(wp.x, wp.y);
        if (sp.x > -60 && sp.x < width + 60 && sp.y > -60 && sp.y < height + 60) {
          drawToonScenery(ctx, sp.x, sp.y, s.type, 1.9 * sp.persp, s.variant);
        }
      }

      // 6. Windowed Track Hazards
      const visHazards = findDistanceWindow(hazards, minD, maxD, (h) => h.distance);
      for (let i = 0; i < visHazards.length; i++) {
        const haz = visHazards[i];
        const rt = getHazardRuntimeState(haz, elapsedTime);
        const wp = getBranchWorldPointAt(haz.distance, rt.activeXNorm, haz.branchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        drawTrackHazard(ctx, sp.x, sp.y, sp.persp, haz, rt, wp.halfWidthM * tdCfg.pxPerMeterNear);
      }

      // 7. Windowed Obstacles + Destructible HP Bars
      const visObstacles = findDistanceWindow(obstacles, minD, maxD, (o) => o.distance);
      for (let i = visObstacles.length - 1; i >= 0; i--) {
        const o = visObstacles[i];
        if (o.hit) continue;
        const wp = getBranchWorldPointAt(o.distance, o.xNorm, o.branchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        const sc = Math.max(0.24, 1.06 * sp.persp);
        drawToonObstacle(ctx, sp.x, sp.y, o.type, o.variant, sc);
        drawDestructibleHpBar(ctx, sp.x, sp.y, sc, o.hp, o.maxHp, o.destructible);
      }

      // 8. Windowed Pickups (Turbo, Fuel, Ammo Canisters, Standard Shield, Electric Shield)
      const isMp = Boolean(state.isMultiplayer);
      const visPowerups = findDistanceWindow(powerups, minD, maxD, (p) => p.distance);
      for (let i = 0; i < visPowerups.length; i++) {
        const p = visPowerups[i];
        if (p.type === 'speed_boost' && p.collectedBy.length > 0) continue;
        if (p.type === 'shield' || p.type === 'electric_shield') {
          const claimed = isMp ? p.collectedBy.length > 0 : p.collectedBy.includes(localId);
          if (claimed) continue;
        }
        if (p.type === 'ammo' && p.collectedBy.includes(localId)) continue;

        const wp = getBranchWorldPointAt(p.distance, p.xNorm, p.branchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        if (p.type === 'speed_boost') {
          drawStylizedTurboPickup(ctx, sp.x, sp.y, 1.04 * sp.persp);
        } else if (p.type === 'ammo') {
          drawStylizedAmmoPickup(ctx, sp.x, sp.y, 1.02 * sp.persp);
        } else if (p.type === 'shield') {
          drawStylizedShieldPickup(ctx, sp.x, sp.y, 1.05 * sp.persp);
        } else if (p.type === 'electric_shield') {
          drawStylizedElectricShieldPickup(ctx, sp.x, sp.y, 1.08 * sp.persp);
        } else {
          drawStylizedFuelPickup(ctx, sp.x, sp.y, 0.98 * sp.persp, p.collectedBy.includes(localId));
        }
      }

      // 9. Windowed Coins
      const visCoins = findDistanceWindow(coins, minD, maxD, (c) => c.distance);
      for (let i = 0; i < visCoins.length; i++) {
        const coin = visCoins[i];
        if (coin.collectedBy.includes(localId)) continue;
        const wp = getBranchWorldPointAt(coin.distance, coin.xNorm, coin.branchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        drawStylizedCoinPickup(ctx, sp.x, sp.y, 0.95 * sp.persp, i * 0.55);
      }

      // 10. Projectiles
      for (let i = 0; i < projectiles.length; i++) {
        const proj = projectiles[i];
        if (!proj.active || proj.distance < minD || proj.distance > maxD) continue;
        const wp = getBranchWorldPointAt(proj.distance, proj.xNorm, proj.branchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        drawProjectileSprite(ctx, sp.x, sp.y, Math.max(0.42, 1.05 * sp.persp), proj);
      }

      // 11. Cars + Shields + Crisp Toggleable Nameplates
      const sortedCars = [...cars].sort((a, b) => b.distance - a.distance);
      sortedCars.forEach((car) => {
        const cDist = car.finished ? trackDistance : car.distance;
        const wp = getBranchWorldPointAt(cDist, car.xNorm, car.activeBranchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        const effCarScale = carScale * sp.persp;

        if (sp.y > -100 && sp.y < height + 120 && sp.x > -100 && sp.x < width + 100 && effCarScale > 0.16) {
          const carScreenAngle = wp.heading + car.headingOffset - camHeading;
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(carScreenAngle);
          if (car.disconnected) ctx.globalAlpha = 0.45;
          car.exhaustParticles.forEach((p) =>
            drawExhaustParticle(ctx, { ...p, x: p.x * effCarScale, y: p.y * effCarScale })
          );
          drawToonCarTopDown(
            ctx,
            { ...car, headingOffset: 0 },
            0,
            0,
            effCarScale,
            car.id === localId && isBraking
          );
          ctx.restore();

          if (car.finishRank) {
            const badgeScale = Math.max(0.6, effCarScale);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(sp.x - 14 * badgeScale, sp.y - 52 * effCarScale, 28 * badgeScale, 17 * badgeScale);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(sp.x - 14 * badgeScale, sp.y - 52 * effCarScale, 28 * badgeScale, 17 * badgeScale);
            ctx.fillStyle = '#fef08a';
            ctx.font = `bold ${Math.max(9, Math.round(11 * badgeScale))}px "Chakra Petch", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(`#${car.finishRank}`, sp.x, sp.y - 39 * effCarScale);
          }

          if (showNames && (cars.length > 1 || car.showNameplate)) {
            const plateY = sp.y - (car.finishRank ? 60 : 42) * effCarScale;
            drawCarNameplate(
              ctx,
              sp.x,
              plateY,
              car.name,
              car.teamColorHex || car.colorHex,
              car.id === localId,
              Math.max(0.68, Math.min(1, sp.persp * 1.15))
            );
          }
        }
      });

      // 12. Sparks & Floating Coin/Pickup Popups
      impactEffects.forEach((fx) => {
        const wp = getBranchWorldPointAt(fx.distance, fx.xNorm, fx.branchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        drawImpactBurst(ctx, sp.x, sp.y, fx, (fx.sizeScale || 1) * 0.95 * sp.persp);
      });

      coinPopups.forEach((pop) => {
        const wp = getBranchWorldPointAt(pop.distance, pop.xNorm, pop.branchIndex, branchZones);
        const sp = worldToScreen(wp.x, wp.y);
        drawCoinPopup(ctx, sp.x, sp.y - 14 * sp.persp, pop, Math.max(0.7, sp.persp));
      });

      if (player.boostTimer > 0) {
        drawBoostSpeedLines(ctx, width, height, player.boostLevel);
      }
      if (player.damageFlashTimer > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.28, player.damageFlashTimer)})`;
        ctx.fillRect(0, 0, width, height);
      }

      drawSharpCornerBanner(ctx, width, height, player.distance, 'TOP_DOWN', 0, 0);
    };

    const renderCockpit = (
      width: number,
      height: number,
      biome: BiomeConfig,
      state: GameCanvasProps
    ) => {
      const {
        cars,
        scenery,
        obstacles,
        hazards,
        powerups,
        coins,
        projectiles,
        branchZones,
        coinPopups,
        impactEffects,
        env,
        trackDistance,
        elapsedTime,
      } = state;
      const localId = state.localCarId || 'player';
      const player = cars.find((c) => c.id === localId) || cars.find((c) => c.id === 'player') || cars[0];
      if (!player) return;

      const playerZone = getBranchZoneAt(player.distance, branchZones);
      let playerWorldOffsetM = player.xNorm * ROAD_HALF_WIDTH_METERS;
      if (
        playerZone &&
        player.activeBranchIndex !== null &&
        player.distance >= playerZone.commitDist
      ) {
        const gP = getBranchGeometryAt(player.distance, player.activeBranchIndex, playerZone);
        playerWorldOffsetM = gP.centerOffsetM + player.xNorm * gP.halfWidthM;
      }

      const gfx = state.graphicsSettings;
      const textureDetail = gfx?.textureDetail ?? 'high';
      const shadowQuality = gfx?.shadowQuality ?? 'high';
      const reflectionQuality = gfx?.reflectionQuality ?? 'high';
      const mirrorQuality = gfx?.mirrorQuality ?? 'hd';
      const effectsQuality = capQuality(gfx?.effectsQuality ?? 'high');
      const spriteQuality: SpriteRenderQuality = {
        shadows: shadowQuality,
        reflections: reflectionQuality,
        hdMirrorDetail: mirrorQuality === 'hd',
      };

      const showNames = state.showPlayerNames ?? true;
      const ckCfg = computeCockpitConfig(width, height, textureDetail);
      const {
        horizonY,
        dashTop,
        viewHeight,
        P_ZERO,
        Z_NEAR,
        Z_CAM,
        Z_FACTOR,
        roadMinHalf,
        roadMaxHalf,
        stripH,
        maxVisDistOffset,
        mirrorW,
        mirrorH,
        mirrorY,
        mirrorBottom,
        sideMirrorW,
        sideMirrorH,
        sideMirrorY,
      } = ckCfg;

      const cameraX = playerWorldOffsetM / ROAD_HALF_WIDTH_METERS;
      const curCurvature = getTrackCurvature(player.distance);
      const basePlayerSpec = getVehicleById(player.vehicleId);
      const playerSpec = player.teamColorHex
        ? {
            ...basePlayerSpec,
            primaryHex: player.teamColorHex,
            secondaryHex: player.teamSecondaryHex || basePlayerSpec.secondaryHex,
            lightHex: player.teamLightHex || basePlayerSpec.lightHex,
          }
        : basePlayerSpec;

      const dampedYaw = Math.max(-0.34, Math.min(0.34, player.headingOffset * 0.3));
      const projectGeometry = (p: number, relZ: number) => {
        const halfRoad = roadMinHalf + p * (roadMaxHalf - roadMinHalf);
        const metersLatShift = getProjectedCurveOffset(player.distance, Math.max(0, relZ));
        const headingTiltMeters = -Math.tan(dampedYaw) * relZ;
        const totalLatMeters = metersLatShift + headingTiltMeters;
        const curveHalfUnits = Math.max(
          -6.2,
          Math.min(6.2, totalLatMeters / ROAD_HALF_WIDTH_METERS)
        );
        const roadCenterX =
          width / 2 + curveHalfUnits * halfRoad - cameraX * (halfRoad * 0.9);
        return { halfRoad, roadCenterX };
      };

      // 1. Atmospheric Sky, Horizon Haze & Dual-Layer Mountain Parallax
      const skyShift = -curCurvature * 26 - cameraX * 7;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, biome.skyTopColor);
      skyGrad.addColorStop(0.76, biome.skyBottomColor);
      skyGrad.addColorStop(1, biome.horizonColor);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, horizonY);

      const sunX = width * 0.78 + skyShift * 0.45;
      const sunY = horizonY * 0.34;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 78);
      sunGlow.addColorStop(0, env === 'FROZEN' ? '#ffffff' : '#fef9c3');
      sunGlow.addColorStop(0.45, env === 'FROZEN' ? 'rgba(186,230,253,0.48)' : 'rgba(253,224,71,0.48)');
      sunGlow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 78, 0, Math.PI * 2);
      ctx.fill();

      // Parallax cloud layer (soft ellipses, drifting with steering/curve)
      {
        const cloudT = (player.distance * 0.004) % 1;
        ctx.save();
        for (let ci = 0; ci < 7; ci++) {
          const seed = (ci * 97 + 13) % 100;
          const cx = (((seed * 9.7 + ci * width * 0.19 - skyShift * (0.18 + (ci % 3) * 0.08) - cloudT * 40) % (width + 240)) + (width + 240)) % (width + 240) - 120;
          const cy = horizonY * (0.16 + ((ci * 37) % 50) / 100);
          const cw = 46 + (seed % 5) * 14;
          const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, cw);
          cg.addColorStop(0, env === 'FROZEN' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.42)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(cx, cy, cw, cw * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Far mountain ridge
      ctx.fillStyle = biome.mountainColorA;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      for (let mx = -80; mx <= width + 140; mx += 82) {
        const idx = Math.round((mx - skyShift * 0.25) / 82);
        const peakH = 20 + ((Math.abs(idx * 43) % 5) * 9);
        ctx.lineTo(mx + ((skyShift * 0.25) % 82), horizonY - peakH);
      }
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fill();

      // Near foothill ridge
      ctx.fillStyle = biome.mountainColorB;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      for (let mx = -60; mx <= width + 120; mx += 66) {
        const idx = Math.round((mx - skyShift * 0.48) / 66);
        const peakH = 12 + ((Math.abs(idx * 37) % 4) * 7);
        ctx.lineTo(mx + ((skyShift * 0.48) % 66), horizonY - peakH);
      }
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fill();

      // Horizon atmospheric blend band
      const hazeGrad = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + 18);
      hazeGrad.addColorStop(0, 'rgba(255,255,255,0)');
      hazeGrad.addColorStop(0.5, env === 'FROZEN' ? 'rgba(224,242,254,0.22)' : 'rgba(255,255,255,0.12)');
      hazeGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, horizonY - 12, width, 30);

      // 2. Perspective 2.5D Road Scanlines with Surface Texture Distinction (Asphalt, Snow/Ice Sheen, Sand Ridges, Shoulders)
      for (let y = horizonY; y < height; y += stripH) {
        const p = Math.max(0.001, (y - horizonY) / viewHeight);
        const relZ = Math.max(0.2, Z_FACTOR / (p + P_ZERO) - Z_CAM);
        const worldDist = player.distance + relZ;

        const bandEven = Math.floor(worldDist / 16) % 2 === 0;
        const fineRipple = Math.floor(worldDist / 5) % 2 === 0;
        ctx.fillStyle = bandEven ? biome.groundColor : biome.groundAltColor;
        ctx.fillRect(0, y, width, stripH);

        // Subtle off-road terrain texture bands (turf ridges / snow drifts / desert ripples)
        if (fineRipple && p > 0.08) {
          ctx.fillStyle =
            env === 'FROZEN'
              ? 'rgba(255, 255, 255, 0.12)'
              : env === 'DESERT'
              ? 'rgba(254, 243, 199, 0.07)'
              : 'rgba(52, 211, 153, 0.05)';
          ctx.fillRect(0, y, width, Math.max(1, stripH * 0.5));
        }

        const { halfRoad, roadCenterX } = projectGeometry(p, relZ);
        const scanZone = getBranchZoneAt(worldDist, branchZones);

        const paintRoadSurfaceSlice = (leftX: number, centerX: number, halfW: number, totalW: number) => {
          const shoulderW = Math.max(2, halfW * 0.055);
          // Gravel / frost / sand shoulder border outside curbs
          ctx.fillStyle =
            env === 'FROZEN'
              ? 'rgba(224, 242, 254, 0.42)'
              : env === 'DESERT'
              ? 'rgba(180, 83, 9, 0.35)'
              : 'rgba(15, 23, 42, 0.25)';
          ctx.fillRect(leftX - shoulderW * 2, y, shoulderW, stripH);
          ctx.fillRect(leftX + totalW + shoulderW, y, shoulderW, stripH);

          // Main Asphalt Body
          ctx.fillStyle = bandEven ? biome.roadColor : biome.roadInnerColor;
          ctx.fillRect(leftX, y, totalW, stripH);

          // Inner Tire-Track Wear Grooves + Specular Center Reflection Sheen (on medium/high reflection)
          const grooveOff = halfW * 0.48;
          const grooveW = Math.max(2, halfW * 0.22);
          ctx.fillStyle =
            env === 'FROZEN'
              ? reflectionQuality === 'high'
                ? 'rgba(186, 230, 253, 0.15)'
                : 'rgba(186, 230, 253, 0.08)'
              : 'rgba(2, 6, 23, 0.22)';
          ctx.fillRect(centerX - grooveOff - grooveW * 0.5, y, grooveW, stripH);
          ctx.fillRect(centerX + grooveOff - grooveW * 0.5, y, grooveW, stripH);

          if (reflectionQuality === 'high' && p > 0.22) {
            ctx.fillStyle =
              env === 'FROZEN'
                ? 'rgba(224, 242, 254, 0.11)'
                : env === 'DESERT'
                ? 'rgba(253, 224, 71, 0.045)'
                : 'rgba(248, 250, 252, 0.04)';
            ctx.fillRect(centerX - halfW * 0.16, y, halfW * 0.32, stripH);
          }

          if (textureDetail !== 'low' && fineRipple && p > 0.14) {
            ctx.fillStyle = biome.roadSpeckColor;
            ctx.globalAlpha = textureDetail === 'high' ? 0.32 : 0.22;
            const speckW = Math.max(2, p * 8);
            ctx.fillRect(centerX - halfW * 0.72, y, speckW, stripH);
            ctx.fillRect(centerX + halfW * 0.65, y, speckW, stripH);
            ctx.globalAlpha = 1;
          }
        };

        if (scanZone) {
          if (worldDist < scanZone.commitDist || worldDist > scanZone.mergeStartDist) {
            // Open, barrier-free Split/Merge Plaza: one unified flared asphalt apron with ONLY outer track curbs
            const g0 = getBranchGeometryAt(worldDist, 0, scanZone);
            const g1 = getBranchGeometryAt(worldDist, 1, scanZone);
            const g2 = getBranchGeometryAt(worldDist, 2, scanZone);
            const b0Center = roadCenterX + (g0.centerOffsetM / ROAD_HALF_WIDTH_METERS) * halfRoad;
            const b1Center = roadCenterX + (g1.centerOffsetM / ROAD_HALF_WIDTH_METERS) * halfRoad;
            const b2Center = roadCenterX + (g2.centerOffsetM / ROAD_HALF_WIDTH_METERS) * halfRoad;
            const plazaLeft = b0Center - halfRoad * g0.widthNorm;
            const plazaRight = b2Center + halfRoad * g2.widthNorm;
            const plazaTotalW = Math.max(halfRoad * 2, plazaRight - plazaLeft);

            const outerCurbW = Math.max(3, halfRoad * 0.125);
            ctx.fillStyle = bandEven ? biome.curbColorA : biome.curbColorB;
            ctx.fillRect(plazaLeft - outerCurbW, y, outerCurbW, stripH);
            ctx.fillRect(plazaRight, y, outerCurbW, stripH);

            paintRoadSurfaceSlice(plazaLeft, (plazaLeft + plazaRight) * 0.5, plazaTotalW * 0.5, plazaTotalW);

            ctx.fillStyle = 'rgba(248, 250, 252, 0.58)';
            const edgeW = Math.max(1, p * 2.4);
            ctx.fillRect(plazaLeft + edgeW, y, edgeW, stripH);
            ctx.fillRect(plazaRight - edgeW * 2, y, edgeW, stripH);

            // Clean dashed lane guide stripes leading into Left / Center / Right routes (zero internal barriers)
            if (Math.floor(worldDist / 10) % 2 === 0) {
              ctx.fillStyle = biome.laneLineColor;
              const guideW = Math.max(1.2, p * 3.8);
              ctx.fillRect(b0Center - guideW / 2, y, guideW, stripH);
              ctx.fillRect(b1Center - guideW / 2, y, guideW, stripH);
              ctx.fillRect(b2Center - guideW / 2, y, guideW, stripH);
            }
          } else {
            // Parallel 3-Route Corridor: outer safety curbs only, clean painted white borders on each route
            for (let bIdx = 0; bIdx < 3; bIdx++) {
              const g = getBranchGeometryAt(worldDist, bIdx, scanZone);
              const bCenter = roadCenterX + (g.centerOffsetM / ROAD_HALF_WIDTH_METERS) * halfRoad;
              const bHalf = halfRoad * g.widthNorm;
              const bLeft = bCenter - bHalf;
              const bRight = bCenter + bHalf;
              const curbW = Math.max(2, bHalf * 0.08);

              if (bIdx === 0) {
                ctx.fillStyle = bandEven ? biome.curbColorA : biome.curbColorB;
                ctx.fillRect(bLeft - curbW, y, curbW, stripH);
              }
              if (bIdx === 2) {
                ctx.fillStyle = bandEven ? biome.curbColorA : biome.curbColorB;
                ctx.fillRect(bRight, y, curbW, stripH);
              }

              paintRoadSurfaceSlice(bLeft, bCenter, bHalf, bHalf * 2);

              ctx.fillStyle = 'rgba(248, 250, 252, 0.62)';
              const edgeW = Math.max(1, p * 2.2);
              ctx.fillRect(bLeft + edgeW, y, edgeW, stripH);
              ctx.fillRect(bRight - edgeW * 2, y, edgeW, stripH);

              if (Math.floor(worldDist / 10) % 2 === 0) {
                ctx.fillStyle = biome.laneLineColor;
                const centerW = Math.max(1.2, p * 4);
                ctx.fillRect(bCenter - centerW / 2, y, centerW, stripH);
              }
            }
          }
        } else {
          const rightExtHalf = halfRoad * getRightExtensionNormAt(worldDist);
          const rLeft = roadCenterX - halfRoad;
          const rRight = roadCenterX + halfRoad + rightExtHalf;

          const curbW = Math.max(3, halfRoad * 0.125);
          ctx.fillStyle = bandEven ? biome.curbColorA : biome.curbColorB;
          ctx.fillRect(rLeft - curbW, y, curbW, stripH);
          ctx.fillRect(rRight, y, curbW, stripH);

          paintRoadSurfaceSlice(rLeft, roadCenterX, halfRoad, halfRoad * 2 + rightExtHalf);

          ctx.fillStyle = 'rgba(248, 250, 252, 0.6)';
          const edgeW = Math.max(1, p * 2.5);
          ctx.fillRect(rLeft + edgeW, y, edgeW, stripH);
          ctx.fillRect(rRight - edgeW * 2, y, edgeW, stripH);

          if (Math.abs(worldDist - START_LINE_DISTANCE) < 1.2) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.fillRect(rLeft, y, halfRoad * 2 + rightExtHalf, stripH);
          } else if (Math.floor(worldDist / 10) % 2 === 0) {
            ctx.fillStyle = 'rgba(248, 250, 252, 0.24)';
            const subW = Math.max(1, p * 2.4);
            ctx.fillRect(roadCenterX - halfRoad * 0.5 - subW / 2, y, subW, stripH);
            ctx.fillRect(roadCenterX + halfRoad * 0.5 - subW / 2, y, subW, stripH);

            ctx.fillStyle = biome.laneLineColor;
            const centerW = Math.max(1.5, p * 5);
            ctx.fillRect(roadCenterX - centerW / 2, y, centerW, stripH);
          }
        }
      }

      // Distance fog (Jake Gordon style exponential haze) blending road and terrain into the horizon
      {
        const fogDepth = (height - horizonY) * 0.5;
        const fg = ctx.createLinearGradient(0, horizonY - 2, 0, horizonY + fogDepth);
        fg.addColorStop(0, biome.horizonColor + 'ee');
        fg.addColorStop(0.35, biome.horizonColor + '66');
        fg.addColorStop(1, biome.horizonColor + '00');
        ctx.fillStyle = fg;
        ctx.fillRect(0, horizonY - 2, width, fogDepth + 2);
      }

      // 3. Inverse World-to-Screen Projection (smoothly continuous across 3-route zones)
      const projectPoint = (
        xNorm: number,
        dist: number,
        branchIndex?: number | null
      ) => {
        const relDist = dist - player.distance;
        const projDist = projectCockpitRelDist(relDist, ckCfg);
        if (!projDist) return null;

        const { p, screenY } = projDist;
        const { halfRoad, roadCenterX } = projectGeometry(p, relDist);
        let branchCenterShift = 0;
        let widthFactor = 1;
        if (branchIndex !== null && branchIndex !== undefined) {
          const z = getBranchZoneAt(dist, branchZones);
          if (z && dist >= z.commitDist) {
            const g = getBranchGeometryAt(dist, branchIndex, z);
            branchCenterShift = (g.centerOffsetM / ROAD_HALF_WIDTH_METERS) * halfRoad;
            widthFactor = g.widthNorm;
          }
        }
        const effHalfRoad = halfRoad * widthFactor;
        const screenX = roadCenterX + branchCenterShift * 0.92 + xNorm * (effHalfRoad * 0.92);
        const scale = Math.max(0.16, p * 1.42);
        return { screenX, screenY, scale, halfRoad: effHalfRoad, roadCenterX: roadCenterX + branchCenterShift, relDist };
      };

      type DrawItem = { dist: number; draw: () => void };
      const drawQueue: DrawItem[] = [];

      for (let i = 0; i < TRACK_CORNERS.length; i++) {
        const corner = TRACK_CORNERS[i];
        if (corner.end < player.distance + Z_NEAR || corner.start > player.distance + maxVisDistOffset - 10) continue;
        const baseOuter = corner.dir === 'right' ? -1.06 : 1.06;
        for (let t = 0.12; t <= 0.85; t += 0.24) {
          const cd = corner.start + corner.length * t;
          const outerXNorm =
            corner.dir === 'left' ? baseOuter + getRightExtensionNormAt(cd) : baseOuter;
          const proj = projectPoint(outerXNorm, cd);
          if (proj) {
            drawQueue.push({
              dist: cd,
              draw: () =>
                drawCornerChevronSign(
                  ctx,
                  proj.screenX,
                  proj.screenY - 12 * proj.scale,
                  corner.dir,
                  proj.scale * 1.1
                ),
            });
          }
        }
      }

      if (
        trackDistance - player.distance > Z_NEAR &&
        trackDistance - player.distance < maxVisDistOffset - 8
      ) {
        const proj = projectPoint(0, trackDistance);
        if (proj) {
          drawQueue.push({
            dist: trackDistance,
            draw: () =>
              drawFinishArch(
                ctx,
                proj.roadCenterX - proj.halfRoad,
                proj.roadCenterX + proj.halfRoad,
                proj.screenY - 12 * proj.scale,
                width,
                proj.scale
              ),
          });
        }
      }

      const minVisDist = player.distance + Z_NEAR;
      const maxVisDist = player.distance + maxVisDistOffset;

      const visScenery = findDistanceWindow(scenery, minVisDist, maxVisDist, (s) => s.y);
      for (let i = 0; i < visScenery.length; i++) {
        const s = visScenery[i];
        const z = getBranchZoneAt(s.y, branchZones);
        const branchSpread = z ? 2.6 : 0;
        const rightApron = s.side === 'right' ? getRightExtensionNormAt(s.y) : 0;
        const sideX =
          s.side === 'left'
            ? -1.26 - branchSpread - s.offset * 0.013
            : 1.26 + branchSpread + rightApron + s.offset * 0.013;
        const proj = projectPoint(sideX, s.y);
        if (proj) {
          drawQueue.push({
            dist: s.y,
            draw: () =>
              drawToonScenery(ctx, proj.screenX, proj.screenY, s.type, proj.scale * 1.9, s.variant),
          });
        }
      }

      const visHazards = findDistanceWindow(hazards, minVisDist, maxVisDist, (h) => h.distance);
      for (let i = 0; i < visHazards.length; i++) {
        const haz = visHazards[i];
        const rt = getHazardRuntimeState(haz, elapsedTime);
        const proj = projectPoint(rt.activeXNorm, haz.distance, haz.branchIndex);
        if (proj) {
          drawQueue.push({
            dist: haz.distance,
            draw: () =>
              drawTrackHazard(
                ctx,
                proj.screenX,
                proj.screenY - 4 * proj.scale,
                proj.scale,
                haz,
                rt,
                proj.halfRoad / Math.max(0.16, proj.scale)
              ),
          });
        }
      }

      const visObstacles = findDistanceWindow(obstacles, minVisDist, maxVisDist, (o) => o.distance);
      for (let i = 0; i < visObstacles.length; i++) {
        const o = visObstacles[i];
        if (o.hit) continue;
        const proj = projectPoint(o.xNorm, o.distance, o.branchIndex);
        if (proj) {
          drawQueue.push({
            dist: o.distance,
            draw: () => {
              const sc = Math.max(0.2, proj.scale * 1.15);
              drawToonObstacle(
                ctx,
                proj.screenX,
                proj.screenY - 6 * proj.scale,
                o.type,
                o.variant,
                sc
              );
              drawDestructibleHpBar(
                ctx,
                proj.screenX,
                proj.screenY - 6 * proj.scale,
                sc,
                o.hp,
                o.maxHp,
                o.destructible
              );
            },
          });
        }
      }

      const isMp = Boolean(state.isMultiplayer);
      const visPowerups = findDistanceWindow(powerups, minVisDist, maxVisDist, (p) => p.distance);
      for (let i = 0; i < visPowerups.length; i++) {
        const pw = visPowerups[i];
        if (pw.type === 'speed_boost' && pw.collectedBy.length > 0) continue;
        if (pw.type === 'shield' || pw.type === 'electric_shield') {
          const claimed = isMp ? pw.collectedBy.length > 0 : pw.collectedBy.includes(localId);
          if (claimed) continue;
        }
        if (pw.type === 'ammo' && pw.collectedBy.includes(localId)) continue;

        const proj = projectPoint(pw.xNorm, pw.distance, pw.branchIndex);
        if (proj) {
          drawQueue.push({
            dist: pw.distance,
            draw: () => {
              if (pw.type === 'speed_boost') {
                drawStylizedTurboPickup(ctx, proj.screenX, proj.screenY - 12 * proj.scale, proj.scale * 1.1);
              } else if (pw.type === 'ammo') {
                drawStylizedAmmoPickup(ctx, proj.screenX, proj.screenY - 10 * proj.scale, proj.scale * 1.05);
              } else if (pw.type === 'shield') {
                drawStylizedShieldPickup(ctx, proj.screenX, proj.screenY - 12 * proj.scale, proj.scale * 1.1);
              } else if (pw.type === 'electric_shield') {
                drawStylizedElectricShieldPickup(ctx, proj.screenX, proj.screenY - 12 * proj.scale, proj.scale * 1.15);
              } else {
                drawStylizedFuelPickup(
                  ctx,
                  proj.screenX,
                  proj.screenY - 10 * proj.scale,
                  proj.scale * 1.02,
                  pw.collectedBy.includes(localId)
                );
              }
            },
          });
        }
      }

      const visCoins = findDistanceWindow(coins, minVisDist, maxVisDist, (c) => c.distance);
      for (let i = 0; i < visCoins.length; i++) {
        const coin = visCoins[i];
        if (coin.collectedBy.includes(localId)) continue;
        const proj = projectPoint(coin.xNorm, coin.distance, coin.branchIndex);
        if (proj) {
          drawQueue.push({
            dist: coin.distance,
            draw: () =>
              drawStylizedCoinPickup(
                ctx,
                proj.screenX,
                proj.screenY - 10 * proj.scale,
                proj.scale * 0.95,
                i * 0.55
              ),
          });
        }
      }

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        if (!p.active || p.distance < minVisDist || p.distance > maxVisDist) continue;
        const proj = projectPoint(p.xNorm, p.distance, p.branchIndex);
        if (proj) {
          drawQueue.push({
            dist: p.distance,
            draw: () => drawProjectileSprite(ctx, proj.screenX, proj.screenY - 8 * proj.scale, proj.scale, p),
          });
        }
      }

      cars.forEach((car) => {
        if (car.id === localId) return;
        const proj = projectPoint(car.xNorm, car.distance, car.activeBranchIndex);
        if (proj) {
          drawQueue.push({
            dist: car.distance,
            draw: () => {
              drawToonCarRear(
                ctx,
                car,
                proj.screenX,
                proj.screenY,
                proj.scale * 1.05
              );
              if (showNames && proj.scale > 0.3 && (cars.length > 1 || car.showNameplate)) {
                drawCarNameplate(
                  ctx,
                  proj.screenX,
                  proj.screenY - 52 * proj.scale,
                  car.name,
                  car.teamColorHex || car.colorHex,
                  false,
                  Math.min(1, proj.scale * 1.1)
                );
              }
            },
          });
        }
      });

      impactEffects.forEach((fx) => {
        const proj = projectPoint(fx.xNorm, fx.distance, fx.branchIndex);
        if (proj) {
          drawQueue.push({
            dist: fx.distance,
            draw: () =>
              drawImpactBurst(
                ctx,
                proj.screenX,
                proj.screenY - 12 * proj.scale,
                fx,
                proj.scale * (fx.sizeScale || 1)
              ),
          });
        }
      });

      coinPopups.forEach((pop) => {
        const proj = projectPoint(pop.xNorm, pop.distance, pop.branchIndex);
        if (proj) {
          drawQueue.push({
            dist: pop.distance - 1,
            draw: () =>
              drawCoinPopup(
                ctx,
                proj.screenX,
                proj.screenY - 18 * proj.scale,
                pop,
                proj.scale * 1.1
              ),
          });
        }
      });

      drawQueue.sort((a, b) => b.dist - a.dist);
      drawQueue.forEach((item) => item.draw());

      if (player.boostTimer > 0 && effectsQuality !== 'low') {
        drawBoostSpeedLines(
          ctx,
          width,
          height,
          effectsQuality === 'high' ? player.boostLevel : Math.min(2, player.boostLevel)
        );
      }

      // Time of day atmosphere (dusk / night) with headlight beams
      if (timeOfDay !== 'DAY') {
        const night = timeOfDay === 'NIGHT';
        ctx.fillStyle = night ? 'rgba(4, 8, 36, 0.58)' : 'rgba(255, 110, 30, 0.16)';
        ctx.fillRect(0, 0, width, height);
        if (!night) {
          const dg = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 80);
          dg.addColorStop(0, 'rgba(255,150,60,0)');
          dg.addColorStop(0.5, 'rgba(255,140,50,0.30)');
          dg.addColorStop(1, 'rgba(255,140,50,0)');
          ctx.fillStyle = dg;
          ctx.fillRect(0, horizonY - 60, width, 140);
        }
        if (night && effectsQuality !== 'low') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const beam = ctx.createRadialGradient(width / 2, height * 0.9, 4, width / 2, height * 0.72, height * 0.62);
          beam.addColorStop(0, 'rgba(255,244,200,0.42)');
          beam.addColorStop(0.5, 'rgba(255,240,190,0.16)');
          beam.addColorStop(1, 'rgba(255,240,190,0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(width * 0.42, height * 0.92);
          ctx.lineTo(width * 0.08, horizonY + (height - horizonY) * 0.35);
          ctx.lineTo(width * 0.92, horizonY + (height - horizonY) * 0.35);
          ctx.lineTo(width * 0.58, height * 0.92);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Haptic feedback on hits and turbo pickups (Android WebView)
      if (player.damageFlashTimer > prevDamageFlash + 0.05) buzz(45);
      if (player.boostTimer > 0 && prevBoost <= 0) buzz(25);
      prevDamageFlash = player.damageFlashTimer;
      prevBoost = player.boostTimer;

      // Alternate camera angles (chase / bumper): skip the cockpit frame
      if (viewMode !== 'COCKPIT') {
        if (viewMode === 'CHASE') {
          const sp = Math.min(1, player.speed / 420);
          const bob = Math.sin(elapsedTime * 22) * sp * 1.2;
          const cx = width / 2 + Math.max(-1, Math.min(1, player.leanAngle * 6)) * width * 0.03;
          drawToonCarRear(ctx, player, cx, height * 0.82 + bob, Math.max(0.8, height / 300));
        }
        if (player.electricShieldTimer > 0) {
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
          ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, width - 8, height - 8);
        } else if (player.shieldTimer > 0) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
          ctx.lineWidth = 7;
          ctx.strokeRect(4, 4, width - 8, height - 8);
        }
        if (player.damageFlashTimer > 0) {
          ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.28, player.damageFlashTimer)})`;
          ctx.fillRect(0, 0, width, height);
        }
        const spd2 = Math.min(1, Math.max(0, player.speed / 420));
        const vg2 = ctx.createRadialGradient(width / 2, height * 0.52, Math.min(width, height) * 0.4, width / 2, height * 0.52, Math.max(width, height) * 0.72);
        vg2.addColorStop(0, 'rgba(0,0,0,0)');
        vg2.addColorStop(1, `rgba(2,6,23,${0.3 + spd2 * 0.2})`);
        ctx.fillStyle = vg2;
        ctx.fillRect(0, 0, width, height);
        return;
      }

      // Cockpit Shield & Damage Screen Rim Overlays
      if (player.electricShieldTimer > 0) {
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, width - 8, height - 8);
      } else if (player.shieldTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 7;
        ctx.strokeRect(4, 4, width - 8, height - 8);
      }
      if (player.damageFlashTimer > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.28, player.damageFlashTimer)})`;
        ctx.fillRect(0, 0, width, height);
      }

      // 4. Vehicle-Specific Cockpit Frame, Hood Silhouette & Dashboard Cowl (with Team Paint support + gentle turn lean)
      ctx.save();
      const cockpitRoll = Math.max(-0.022, Math.min(0.022, player.leanAngle * 0.016));
      ctx.translate(width / 2, height);
      ctx.rotate(cockpitRoll);
      ctx.translate(-width / 2, -height);

      const isF1 = playerSpec.bodyArchetype === 'formula_open';
      const isProto = playerSpec.bodyArchetype === 'apex_proto';
      const isMuscle = playerSpec.bodyArchetype === 'muscle_aero' || playerSpec.bodyArchetype === 'gt3_widebody';
      const isStealth = playerSpec.bodyArchetype === 'stealth_blade' || playerSpec.bodyArchetype === 'hyper_wedge';

      if (!isF1) {
        const pillarW = Math.max(8, Math.floor(width * (isProto ? 0.028 : 0.02)));
        ctx.fillStyle = '#190a3d';
        ctx.fillRect(-16, -20, pillarW + 16, height + 40);
        ctx.fillRect(width - pillarW, -20, pillarW + 16, height + 40);
        ctx.fillStyle = playerSpec.primaryHex;
        ctx.fillRect(pillarW - 2, -20, 2, dashTop + 20);
        ctx.fillRect(width - pillarW, -20, 2, dashTop + 20);
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.moveTo(width / 2 - 4, dashTop);
        ctx.lineTo(width / 2 - 2.5, horizonY - 18);
        ctx.lineTo(width / 2 + 2.5, horizonY - 18);
        ctx.lineTo(width / 2 + 4, dashTop);
        ctx.closePath();
        ctx.fill();
      }

      // Cinematic grade: vignette + speed-based edge streaks
      {
        const spd = Math.min(1, Math.max(0, player.speed / 420));
        const vg = ctx.createRadialGradient(width / 2, height * 0.52, Math.min(width, height) * 0.38, width / 2, height * 0.52, Math.max(width, height) * 0.72);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(2,6,23,${0.38 + spd * 0.2})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, width, height);
        if (spd > 0.35 && textureDetail !== 'low') {
          ctx.save();
          ctx.strokeStyle = `rgba(255,255,255,${(spd - 0.35) * 0.22})`;
          ctx.lineWidth = 1;
          const t = (player.distance * 3) % 1;
          for (let k = 0; k < 14; k++) {
            const side = k % 2 === 0 ? -1 : 1;
            const ang = ((k * 53) % 100) / 100;
            const r0 = Math.min(width, height) * (0.46 + ((k * 17 + t * 40) % 20) / 100);
            const x0 = width / 2 + side * r0 * (1 + ang) * 1.6;
            const y0 = horizonY + (height - horizonY) * (0.15 + ang * 0.55);
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x0 + side * (14 + spd * 40), y0 + (14 + spd * 40) * 0.3);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      const noseW = isF1
        ? Math.min(width * 0.14, 110)
        : isMuscle
        ? Math.min(width * 0.28, 200)
        : Math.min(width * 0.22, 166);
      const noseLeft = (width - noseW) / 2;

      const hoodGrad = ctx.createLinearGradient(0, dashTop - 14, 0, dashTop + 4);
      hoodGrad.addColorStop(0, playerSpec.lightHex);
      hoodGrad.addColorStop(0.55, playerSpec.primaryHex);
      hoodGrad.addColorStop(1, playerSpec.secondaryHex);
      ctx.fillStyle = hoodGrad;

      ctx.beginPath();
      if (isF1) {
        ctx.moveTo(noseLeft + 8, dashTop + 2);
        ctx.lineTo(noseLeft + noseW * 0.32, dashTop - 16);
        ctx.lineTo(noseLeft + noseW * 0.68, dashTop - 16);
        ctx.lineTo(noseLeft + noseW - 8, dashTop + 2);
      } else if (isProto) {
        ctx.moveTo(noseLeft - 22, dashTop + 2);
        ctx.quadraticCurveTo(noseLeft + 10, dashTop - 15, noseLeft + 42, dashTop - 6);
        ctx.lineTo(noseLeft + noseW - 42, dashTop - 6);
        ctx.quadraticCurveTo(noseLeft + noseW - 10, dashTop - 15, noseLeft + noseW + 22, dashTop + 2);
      } else if (isStealth) {
        ctx.moveTo(noseLeft, dashTop + 2);
        ctx.lineTo(noseLeft + 24, dashTop - 11);
        ctx.lineTo(width / 2, dashTop - 14);
        ctx.lineTo(noseLeft + noseW - 24, dashTop - 11);
        ctx.lineTo(noseLeft + noseW, dashTop + 2);
      } else {
        ctx.moveTo(noseLeft, dashTop + 2);
        ctx.lineTo(noseLeft + 20, dashTop - 10);
        ctx.lineTo(noseLeft + noseW - 20, dashTop - 10);
        ctx.lineTo(noseLeft + noseW, dashTop + 2);
      }
      ctx.closePath();
      ctx.fill();

      if (playerSpec.id === 'nitro_v8') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(width / 2 - 18, dashTop - 16, 36, 16);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(width / 2 - 14, dashTop - 16, 28, 3);
      } else {
        ctx.fillStyle = playerSpec.accentHex;
        ctx.fillRect(width / 2 - 4.5, dashTop - 10, 9, 12);
      }

      const dashGrad = ctx.createLinearGradient(0, dashTop, 0, height);
      dashGrad.addColorStop(0, '#0f1a24');
      dashGrad.addColorStop(0.22, '#0b1119');
      dashGrad.addColorStop(1, '#05080d');
      ctx.fillStyle = dashGrad;
      ctx.fillRect(-20, dashTop, width + 40, height - dashTop + 24);

      ctx.fillStyle = '#12062e';
      ctx.fillRect(-20, dashTop - 3, width + 40, 7);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-20, dashTop + 4, width + 40, 3.5);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-20, dashTop + 7.5, width + 40, 2);

      const centerPodW = Math.min(210, width * 0.34);
      const rpmSegments = 12;
      const ledWidth = Math.max(5, Math.floor((centerPodW - 40) / rpmSegments));
      const ledGap = 2;
      const totalLedW = rpmSegments * (ledWidth + ledGap) - ledGap;
      const ledStartX = Math.floor((width - totalLedW) / 2);
      const speedCap = Math.max(450, player.maxSpeed * 1.15);
      const filledLeds = Math.round((player.speed / speedCap) * rpmSegments);
      for (let i = 0; i < rpmSegments; i++) {
        const lx = ledStartX + i * (ledWidth + ledGap);
        ctx.fillStyle =
          i < filledLeds ? (i >= 9 ? '#f43f5e' : i >= 6 ? '#22d3ee' : '#10b981') : '#1e293b';
        ctx.fillRect(lx, dashTop + 5, ledWidth, 4);
      }
      ctx.restore();

      // 5. HD Triple Rear-View Mirror Suite (Panoramic Center Mirror + Left & Right Side Wing Mirrors)
      const mirrorMaxRange = mirrorQuality === 'hd' ? 225 : 155;
      if (mirrorQuality !== 'off') {
        const mirrorCars = cars
          .filter(
            (other) =>
              other.id !== localId &&
              !other.disconnected &&
              player.distance - other.distance > 1.5 &&
              player.distance - other.distance < mirrorMaxRange
          )
          .sort((a, b) => a.distance - b.distance);

        const renderMirrorViewport = (
          mxBox: number,
          myBox: number,
          mwBox: number,
          mhBox: number,
          laneFilter: 'CENTER' | 'LEFT' | 'RIGHT',
          titleText: string
        ) => {
          const skySlice = Math.max(10, Math.floor(mhBox * 0.34));
          const framePad = 3;

          // Toon mirror housing: thick ink outline + sun-yellow rim + hard drop shadow
          ctx.save();
          ctx.fillStyle = 'rgba(18, 6, 46, 0.7)';
          ctx.beginPath();
          ctx.roundRect(mxBox - 6, myBox - 2, mwBox + 12, mhBox + 12, 18);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#12062e';
          ctx.beginPath();
          ctx.roundRect(mxBox - 7, myBox - 7, mwBox + 14, mhBox + 14, 18);
          ctx.fill();
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(mxBox, myBox, mwBox, mhBox, 12);
          ctx.clip();

          // Sky-to-horizon backdrop
          const skyG = ctx.createLinearGradient(0, myBox, 0, myBox + skySlice);
          skyG.addColorStop(0, biome.skyTopColor);
          skyG.addColorStop(1, biome.horizonColor);
          ctx.fillStyle = skyG;
          ctx.fillRect(mxBox, myBox, mwBox, skySlice);

          // Ground plane
          ctx.fillStyle = biome.groundColor;
          ctx.fillRect(mxBox, myBox + skySlice, mwBox, mhBox - skySlice);

          // Perspective rear road
          const rearCurv = getTrackCurvature(Math.max(0, player.distance - 24));
          const viewShift = laneFilter === 'LEFT' ? 0.32 : laneFilter === 'RIGHT' ? -0.32 : 0;
          const rearHorizX = mxBox + mwBox * (0.5 + viewShift) - rearCurv * 14 - cameraX * 9;
          const rearBotX = mxBox + mwBox * (0.5 + viewShift) - cameraX * 16;

          ctx.fillStyle = biome.roadColor;
          ctx.beginPath();
          ctx.moveTo(rearHorizX - mwBox * 0.14, myBox + skySlice);
          ctx.lineTo(rearHorizX + mwBox * 0.14, myBox + skySlice);
          ctx.lineTo(rearBotX + mwBox * 0.56, myBox + mhBox);
          ctx.lineTo(rearBotX - mwBox * 0.56, myBox + mhBox);
          ctx.closePath();
          ctx.fill();

          // Crisp rear road edges + center stripe
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(rearHorizX - mwBox * 0.14, myBox + skySlice);
          ctx.lineTo(rearBotX - mwBox * 0.56, myBox + mhBox);
          ctx.moveTo(rearHorizX + mwBox * 0.14, myBox + skySlice);
          ctx.lineTo(rearBotX + mwBox * 0.56, myBox + mhBox);
          ctx.stroke();

          ctx.strokeStyle = biome.laneLineColor;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(rearHorizX, myBox + skySlice + 2);
          ctx.lineTo(rearBotX, myBox + mhBox - 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Oncoming rear cars rendered via archetype-aware front-facing car renderer
          mirrorCars.forEach((other) => {
            const behind = player.distance - other.distance;
            const relX = other.xNorm - cameraX;
            if (laneFilter === 'LEFT' && relX > 0.15) return;
            if (laneFilter === 'RIGHT' && relX < -0.15) return;

            const depthT = Math.max(0.05, 1 - behind / mirrorMaxRange);
            const mScale = (0.36 + depthT * 0.74) * (laneFilter === 'CENTER' ? 1.0 : 0.86);
            const rowCenter = rearHorizX + (rearBotX - rearHorizX) * depthT;
            const laneSpan = mwBox * 0.12 + depthT * (mwBox * 0.44 - mwBox * 0.12);
            const cx = rowCenter + other.xNorm * laneSpan;
            const cy = myBox + skySlice + depthT * (mhBox - skySlice - 3);

            drawMirrorOncomingCar(ctx, other, cx, cy, mScale, behind, spriteQuality);
          });

          // Glass specular sweep + micro label
          if (reflectionQuality !== 'off') {
            const glassSheen = ctx.createLinearGradient(mxBox, myBox, mxBox + mwBox * 0.6, myBox + mhBox);
            glassSheen.addColorStop(0, 'rgba(255,255,255,0.13)');
            glassSheen.addColorStop(0.35, 'rgba(255,255,255,0.03)');
            glassSheen.addColorStop(1, 'rgba(0,0,0,0.08)');
            ctx.fillStyle = glassSheen;
            ctx.fillRect(mxBox, myBox, mwBox, mhBox);
          }

          ctx.fillStyle = '#ffe58a';
          ctx.font = 'bold 9px "Chakra Petch", sans-serif';
          ctx.textAlign = laneFilter === 'RIGHT' ? 'right' : laneFilter === 'LEFT' ? 'left' : 'center';
          const tx =
            laneFilter === 'RIGHT'
              ? mxBox + mwBox - 4
              : laneFilter === 'LEFT'
              ? mxBox + 4
              : mxBox + mwBox / 2;
          ctx.fillText(titleText, tx, myBox + 9);

          ctx.restore();
        };

        const mirrorX = Math.floor((width - mirrorW) / 2);
        renderMirrorViewport(mirrorX, mirrorY, mirrorW, mirrorH, 'CENTER', 'REAR VIEW');

        const sideMarginX = Math.max(12, Math.floor(width * 0.022));
        renderMirrorViewport(sideMarginX, sideMirrorY, sideMirrorW, sideMirrorH, 'LEFT', 'L');
        renderMirrorViewport(
          width - sideMarginX - sideMirrorW,
          sideMirrorY,
          sideMirrorW,
          sideMirrorH,
          'RIGHT',
          'R'
        );
      }

      drawSharpCornerBanner(
        ctx,
        width,
        height,
        player.distance,
        'COCKPIT',
        horizonY,
        mirrorQuality === 'off' ? Math.max(44, Math.floor(height * 0.1)) : mirrorBottom
      );
    };

    const drawSharpCornerBanner = (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      playerDist: number,
      cameraMode: CameraMode,
      horizonY: number,
      mirrorBottom: number
    ) => {
      const warning = getUpcomingCornerWarning(playerDist, 155);
      if (!warning) return;

      const label =
        warning.dir === 'right'
          ? `↱ انعطف يميناً ${Math.round(warning.turnDeg)}°`
          : `↰ انعطف يساراً ${Math.round(warning.turnDeg)}°`;
      const distLabel = warning.inCorner ? 'داخل المنعطف!' : `بعد ${Math.round(warning.distToStart)}م`;

      ctx.save();
      const isCompact = height < 420;
      const boxW = Math.min(200, Math.max(162, Math.floor(width * 0.28)));
      const boxH = cameraMode === 'COCKPIT' ? (isCompact ? 23 : 28) : (isCompact ? 28 : 34);
      const bx = width / 2 - boxW / 2;
      // Non-overlapping placement: strictly below top HUD bar & (in Cockpit) tucked cleanly between mirror and sky horizon
      const by =
        cameraMode === 'COCKPIT'
          ? Math.min(horizonY - boxH - 2, mirrorBottom + 4)
          : Math.max(36, Math.floor(height * 0.1));

      ctx.fillStyle = warning.inCorner
        ? 'rgba(220, 38, 38, 0.92)'
        : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = `800 ${isCompact ? 11 : 12.5}px "Cairo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${label} • ${distLabel}`, width / 2, by + boxH / 2 + 0.5);
      ctx.restore();
    };

    const drawBoostSpeedLines = (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      level: number
    ) => {
      const time = Date.now() * 0.022;
      const count = 8 + level * 4;
      ctx.save();
      ctx.globalAlpha = 0.28 + level * 0.08;
      ctx.fillStyle = level >= 3 ? '#fda4af' : level === 2 ? '#ffe58a' : '#67e8f9';
      for (let i = 0; i < count; i++) {
        const isLeft = i % 2 === 0;
        const sx = isLeft ? 8 + ((i * 11) % 28) : width - 10 - ((i * 11) % 28);
        const sy = ((i * 89 + time * 26) % (height + 80)) - 40;
        ctx.fillRect(sx, sy, 2.5, 26 + level * 8);
      }
      ctx.restore();
    };

    const renderWeather = (
      width: number,
      height: number,
      biome: BiomeConfig,
      playerSpeed: number,
      effectsQuality: 'low' | 'medium' | 'high'
    ) => {
      const time = Date.now() * 0.001;
      const count = effectsQuality === 'low' ? 6 : effectsQuality === 'medium' ? 18 : 34;
      ctx.fillStyle = biome.weatherParticleColor;
      ctx.save();
      ctx.globalAlpha = effectsQuality === 'high' ? 0.42 : 0.32;
      for (let i = 0; i < count; i++) {
        const px =
          (((i * 97 + time * (45 + playerSpeed * 0.32) * (i % 2 === 0 ? 1 : -0.4)) %
            width) +
            width) %
          width;
        const py =
          (((i * 61 + time * (90 + playerSpeed * 0.72)) % height) + height) % height;
        ctx.beginPath();
        ctx.arc(px, py, effectsQuality === 'high' ? 2.0 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    let lastRenderAt = 0;

    const render = (nowTs: number = performance.now()): void => {
      try {
        renderFrame(nowTs);
      } catch (err) {
        // Never let one bad frame stop the render loop
        console.error('render error', err);
        try { ctx.setTransform(1, 0, 0, 1, 0, 0); } catch { /* ignore */ }
        animId = requestAnimationFrame(render);
      }
    };

    const renderFrame = (nowTs: number = performance.now()) => {
      const state = propsRef.current;
      const gfx = state.graphicsSettings;
      const fpsLimit = gfx?.fpsLimit ?? 0;
      if (fpsLimit > 0 && lastRenderAt > 0) {
        const minInterval = 1000 / fpsLimit;
        if (nowTs - lastRenderAt < minInterval * 0.92) {
          animId = requestAnimationFrame(render);
          return;
        }
      }
      lastRenderAt = nowTs;

      const resScale = gfx?.resolutionScale ?? 1.0;
      const dpr = Math.min((window.devicePixelRatio || 1) * resScale, 2.5) * (perfCap >= 2 ? 0.7 : perfCap === 1 ? 0.85 : 1);
      const displayW = Math.max(1, canvas.clientWidth);
      const displayH = Math.max(1, canvas.clientHeight);

      if (
        canvas.width !== Math.floor(displayW * dpr) ||
        canvas.height !== Math.floor(displayH * dpr)
      ) {
        canvas.width = Math.floor(displayW * dpr);
        canvas.height = Math.floor(displayH * dpr);
      }

      {
        const nowT = performance.now();
        if (perfLastT > 0) {
          const dtMs = Math.min(200, nowT - perfLastT);
          perfEma = perfEma * 0.93 + dtMs * 0.07;
          if (perfEma > 28 && perfCap < 2) {
            perfSlowMs += dtMs;
            if (perfSlowMs > 2500) {
              perfCap += 1;
              perfSlowMs = 0;
              perfEma = 16;
            }
          } else {
            perfSlowMs = 0;
          }
        }
        perfLastT = nowT;
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      const aaEnabled = gfx?.antiAliasing ?? true;
      ctx.imageSmoothingEnabled = aaEnabled;
      ctx.imageSmoothingQuality = aaEnabled ? 'high' : 'low';

      if (state.screenShake > 0) {
        const mag = state.screenShake * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      const biome = getBiomeConfig(state.env);
      const localId = state.localCarId || 'player';
      const player = state.cars.find((c) => c.id === localId) || state.cars[0];

      // Drift feedback: a small camera roll when the tyres break traction.
      if (player && (player.slipAngle || 0) > 0.04) {
        const slip = Math.min(1, (player.slipAngle || 0) / 0.5);
        const dir = Math.sign(player.headingOffset) || 1;
        const angle = dir * slip * 0.035;
        ctx.translate(displayW / 2, displayH / 2);
        ctx.rotate(angle);
        ctx.translate(-displayW / 2, -displayH / 2);
      }

      // Driver-Only Camera Experience enforced across all modes
      void renderTopDownChase2D;
      renderCockpit(displayW, displayH, biome, state);
      if (player) drawSkillOverlay(ctx, displayW, displayH, player, state.env, state.elapsedTime, !state.isMultiplayer || true);

      const effectsQual = capQuality(gfx?.effectsQuality ?? 'high');
      renderWeather(displayW, displayH, biome, player ? player.speed : 0, effectsQual);

      if (state.isAllFinished && effectsQual !== 'low') {
        if (!celebrationTriggeredRef.current) {
          celebrationTriggeredRef.current = true;
          const palette = ['#fbbf24', '#ef4444', '#22c55e', '#38bdf8', '#a855f7'];
          confettiRef.current = Array.from({ length: effectsQual === 'high' ? 60 : 32 }, () => ({
            x: Math.random() * displayW,
            y: -Math.random() * 80,
            vx: (Math.random() - 0.5) * 3,
            vy: 2.5 + Math.random() * 3.5,
            color: palette[Math.floor(Math.random() * palette.length)],
            size: 6 + Math.floor(Math.random() * 5),
          }));
        }
        confettiRef.current.forEach((c) => {
          c.x += c.vx;
          c.y += c.vy;
          if (c.y > displayH) c.y = -10;
          ctx.fillStyle = c.color;
          ctx.fillRect(c.x, c.y, c.size, c.size * 0.65);
        });
      } else {
        celebrationTriggeredRef.current = false;
      }

      if (player && state.elapsedTime > 1.5 && !state.isAllFinished) {
        considerHighlight(canvas, {
          speed: player.speed,
          slip: player.slipAngle || 0,
          combo: state.coinStreak || 1,
          boost: player.boostTimer > 0,
        });
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const [view, setView] = React.useState<ViewMode>(viewMode);
  const cycleView = React.useCallback(() => {
    const next = VIEW_ORDER[(VIEW_ORDER.indexOf(viewMode) + 1) % VIEW_ORDER.length];
    viewMode = next;
    try {
      localStorage.setItem('hr_view', next);
    } catch {
      /* ignore */
    }
    setView(next);
  }, []);
  const [tod, setTod] = React.useState<TimeOfDay>(timeOfDay);
  const cycleTod = React.useCallback(() => {
    const next = TOD_ORDER[(TOD_ORDER.indexOf(timeOfDay) + 1) % TOD_ORDER.length];
    timeOfDay = next;
    try {
      localStorage.setItem('hr_tod', next);
    } catch {
      /* ignore */
    }
    setTod(next);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'c' || e.key === 'C') cycleView();
      if (e.key === 'n' || e.key === 'N') cycleTod();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cycleView, cycleTod]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1b0b44]">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        style={{ touchAction: 'none' }}
      />
      <button
        type="button"
        onClick={cycleView}
        onPointerDown={(e) => e.stopPropagation()}
        aria-label="تغيير الكاميرا"
        className="absolute left-2 top-14 z-20 rounded-full bg-black/45 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur"
        style={{ touchAction: 'manipulation' }}
      >
        🎥 {VIEW_LABEL[view]} (C)
      </button>
      <button
        type="button"
        onClick={cycleTod}
        onPointerDown={(e) => e.stopPropagation()}
        aria-label="تغيير الوقت"
        className="absolute left-2 top-24 z-20 rounded-full bg-black/45 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur"
        style={{ touchAction: 'manipulation' }}
      >
        🌙 {TOD_LABEL[tod]} (N)
      </button>
    </div>
  );
};

