/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BiomeObstacleType,
  Car,
  ImpactEffect,
  Projectile,
  SceneryKind,
  TrackHazard,
} from '../types';
import { getVehicleById, VehicleSpec } from './vehicles';

/**
 * Stylized 2.5D Modern Motorsport Asset Renderer.
 * Zero Pixel Art — crisp vector silhouettes, multi-stop metallic/pearl/satin paints,
 * 12 genuinely distinct vehicle chassis/wheel/wing geometries, and scaled non-intrusive scenery.
 */

export interface SpriteRenderQuality {
  shadows?: 'off' | 'low' | 'high';
  reflections?: 'off' | 'medium' | 'high';
  hdMirrorDetail?: boolean;
}

function roundPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawTopDownWheel(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  ww: number,
  wh: number,
  spec: VehicleSpec
) {
  ctx.save();
  // Rubber tire casing
  ctx.fillStyle = '#09090b';
  roundPath(ctx, wx, wy, ww, wh, 2.5);
  ctx.fill();

  // Tire tread shoulder
  ctx.fillStyle = '#1f2937';
  roundPath(ctx, wx + 0.8, wy + 1.5, ww - 1.6, wh - 3, 2);
  ctx.fill();

  // Outer alloy lip & caliper gleam by wheelDesign
  const isLeft = wx < 0;
  const edgeX = isLeft ? wx + 0.5 : wx + ww - 2.2;
  let lipColor = '#94a3b8';
  if (spec.wheelDesign === 'bronze_racing' || spec.wheelDesign === '6_spoke_rally') {
    lipColor = '#f59e0b';
  } else if (spec.wheelDesign === 'carbon_disc' || spec.wheelDesign === 'aero_cover') {
    lipColor = spec.accentHex;
  } else if (spec.wheelDesign === 'turbine_blade') {
    lipColor = '#f43f5e';
  }
  ctx.fillStyle = lipColor;
  ctx.fillRect(edgeX, wy + 3.2, 1.7, wh - 6.4);

  // Brake rotor / spoke glint inside exposed open wheels
  if (spec.bodyArchetype === 'formula_open') {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5, wy + 3);
    ctx.lineTo(wx + ww * 0.5, wy + wh - 3);
    ctx.stroke();
  }
  ctx.restore();
}

function buildPaintGradient(
  ctx: CanvasRenderingContext2D,
  halfW: number,
  halfLen: number,
  spec: VehicleSpec
): CanvasGradient {
  const grad = ctx.createLinearGradient(-halfW, -halfLen * 0.5, halfW, halfLen * 0.5);
  if (spec.paintFinish === 'satin') {
    grad.addColorStop(0, spec.secondaryHex);
    grad.addColorStop(0.32, spec.primaryHex);
    grad.addColorStop(0.5, '#475569');
    grad.addColorStop(0.68, spec.primaryHex);
    grad.addColorStop(1, spec.secondaryHex);
  } else if (spec.paintFinish === 'pearl') {
    grad.addColorStop(0, spec.secondaryHex);
    grad.addColorStop(0.22, spec.primaryHex);
    grad.addColorStop(0.5, spec.lightHex);
    grad.addColorStop(0.78, spec.primaryHex);
    grad.addColorStop(1, spec.secondaryHex);
  } else {
    grad.addColorStop(0, spec.secondaryHex);
    grad.addColorStop(0.26, spec.primaryHex);
    grad.addColorStop(0.5, spec.lightHex);
    grad.addColorStop(0.74, spec.primaryHex);
    grad.addColorStop(1, spec.secondaryHex);
  }
  return grad;
}

function resolveEffectiveSpec(
  spec: VehicleSpec,
  car: {
    teamColorHex?: string;
    teamSecondaryHex?: string;
    teamLightHex?: string;
  }
): VehicleSpec {
  if (!car.teamColorHex) return spec;
  return {
    ...spec,
    primaryHex: car.teamColorHex,
    secondaryHex: car.teamSecondaryHex || spec.secondaryHex,
    lightHex: car.teamLightHex || spec.lightHex,
    wingHex: '#0f172a',
  };
}

/**
 * High-Detail Stylized 2.5D Top-Down Renderer covering 12 distinct automotive chassis.
 */
export function drawStylizedCarTopDown(
  ctx: CanvasRenderingContext2D,
  car: Pick<
    Car,
    | 'id'
    | 'vehicleId'
    | 'wheelRotation'
    | 'engineVibe'
    | 'isBlinking'
    | 'blinkTimer'
    | 'boostTimer'
    | 'boostLevel'
    | 'impactTimer'
    | 'leanAngle'
  > & {
    headingOffset?: number;
    shieldTimer?: number;
    electricShieldTimer?: number;
    damageFlashTimer?: number;
    teamColorHex?: string;
    teamSecondaryHex?: string;
    teamLightHex?: string;
  },
  x: number,
  y: number,
  scale: number = 1,
  isBraking: boolean = false
) {
  if (car.isBlinking && Math.floor(car.blinkTimer * 12) % 2 === 0) {
    return;
  }

  const baseSpec: VehicleSpec = getVehicleById(car.vehicleId);
  const spec: VehicleSpec = resolveEffectiveSpec(baseSpec, car);

  ctx.save();
  ctx.imageSmoothingEnabled = true;

  const impactShakeX = car.impactTimer > 0 ? Math.sin(car.impactTimer * 65) * 3 : 0;
  const impactShakeY = car.impactTimer > 0 ? Math.cos(car.impactTimer * 50) * 2 : 0;

  ctx.translate(x + impactShakeX, y + car.engineVibe + impactShakeY);
  ctx.scale(scale, scale);

  const yaw = (car.headingOffset || 0) * 0.65 + (car.leanAngle || 0) * 0.1;
  if (yaw) ctx.rotate(yaw);

  const halfW = 19 * spec.bodyWidthFactor;
  const halfLen = 39 * spec.bodyLengthFactor;
  const isF1 = spec.bodyArchetype === 'formula_open';
  const isProto = spec.bodyArchetype === 'apex_proto';
  const isHatch = spec.bodyArchetype === 'sport_hatch';
  const isMuscle = spec.bodyArchetype === 'muscle_aero' || spec.bodyArchetype === 'gt3_widebody';
  const isExotic =
    spec.bodyArchetype === 'exotic_mid' ||
    spec.bodyArchetype === 'hyper_wedge' ||
    spec.bodyArchetype === 'stealth_blade';

  // 1. Soft Ambient Ground Shadow
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  roundPath(
    ctx,
    -halfW - (isF1 ? 5 : 3.5),
    -halfLen + 2,
    (halfW + (isF1 ? 5 : 3.5)) * 2,
    halfLen * 2 + 4,
    isF1 ? 9 : 13
  );
  ctx.fill();
  ctx.restore();

  // 2. Tires & Open-Wheel Suspension
  const fTireW = isF1 ? 7.5 : 5.8;
  const rTireW = isF1 ? 8.8 : spec.tireStyle === 'wide_rear' ? 8.4 : 6.4;
  if (isF1) {
    // Exposed carbon wishbone arms for Formula Open-Wheel
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, -halfLen + 17);
    ctx.lineTo(-halfW - 2, -halfLen + 15);
    ctx.moveTo(-6, -halfLen + 22);
    ctx.lineTo(-halfW - 2, -halfLen + 22);
    ctx.moveTo(6, -halfLen + 17);
    ctx.lineTo(halfW + 2, -halfLen + 15);
    ctx.moveTo(6, -halfLen + 22);
    ctx.lineTo(halfW + 2, -halfLen + 22);
    // Rear suspension
    ctx.moveTo(-8, halfLen - 16);
    ctx.lineTo(-halfW - 2, halfLen - 16);
    ctx.moveTo(8, halfLen - 16);
    ctx.lineTo(halfW + 2, halfLen - 16);
    ctx.stroke();

    drawTopDownWheel(ctx, -halfW - 5, -halfLen + 11, fTireW, 14, spec);
    drawTopDownWheel(ctx, halfW - fTireW + 5, -halfLen + 11, fTireW, 14, spec);
    drawTopDownWheel(ctx, -halfW - 5.5, halfLen - 23, rTireW, 16, spec);
    drawTopDownWheel(ctx, halfW - rTireW + 5.5, halfLen - 23, rTireW, 16, spec);
  } else {
    drawTopDownWheel(ctx, -halfW - 2.4, -halfLen + 10, fTireW, 14, spec);
    drawTopDownWheel(ctx, halfW - fTireW + 2.4, -halfLen + 10, fTireW, 14, spec);
    drawTopDownWheel(ctx, -halfW - 2.8, halfLen - 22, rTireW, 16, spec);
    drawTopDownWheel(ctx, halfW - rTireW + 2.8, halfLen - 22, rTireW, 16, spec);
  }

  // 3. Front Wing / Splitter Geometry (Distinct per class)
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  if (isF1) {
    // Wide multi-element Formula Front Wing
    ctx.moveTo(-halfW - 4.5, -halfLen + 8);
    ctx.lineTo(-halfW - 4.5, -halfLen + 1);
    ctx.lineTo(-6, -halfLen - 2);
    ctx.lineTo(6, -halfLen - 2);
    ctx.lineTo(halfW + 4.5, -halfLen + 1);
    ctx.lineTo(halfW + 4.5, -halfLen + 8);
    ctx.lineTo(halfW * 0.45, -halfLen + 9);
    ctx.lineTo(-halfW * 0.45, -halfLen + 9);
  } else if (spec.frontWingStyle === 'hyper_fang' || spec.bodyArchetype === 'stealth_blade') {
    ctx.moveTo(-halfW - 1.5, -halfLen + 10);
    ctx.lineTo(-halfW * 0.56, -halfLen - 4.5);
    ctx.lineTo(0, -halfLen - 0.5);
    ctx.lineTo(halfW * 0.56, -halfLen - 4.5);
    ctx.lineTo(halfW + 1.5, -halfLen + 10);
    ctx.lineTo(halfW - 2, -halfLen + 14);
    ctx.lineTo(-halfW + 2, -halfLen + 14);
  } else if (isProto) {
    ctx.moveTo(-halfW, -halfLen + 12);
    ctx.quadraticCurveTo(-halfW * 0.7, -halfLen - 3, 0, -halfLen - 4);
    ctx.quadraticCurveTo(halfW * 0.7, -halfLen - 3, halfW, -halfLen + 12);
    ctx.lineTo(halfW - 3, -halfLen + 16);
    ctx.lineTo(-halfW + 3, -halfLen + 16);
  } else {
    ctx.moveTo(-halfW - 0.5, -halfLen + 9);
    ctx.quadraticCurveTo(0, -halfLen - 4, halfW + 0.5, -halfLen + 9);
    ctx.lineTo(halfW - 2, -halfLen + 13);
    ctx.lineTo(-halfW + 2, -halfLen + 13);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Splitter accent edge
  ctx.fillStyle = spec.accentHex;
  if (isF1) {
    ctx.fillRect(-halfW - 3.5, -halfLen + 2, (halfW + 3.5) * 2, 1.8);
  } else {
    ctx.fillRect(-halfW * 0.62, -halfLen + 4, halfW * 1.24, 1.5);
  }

  // 4. Chassis Body Shell — Truly Distinct 12-Archetype Silhouettes
  ctx.beginPath();
  if (isF1) {
    // Needle Nosecone + Sculpted Sidepods + Tapered Engine Cover
    ctx.moveTo(-4.2, -halfLen + 1);
    ctx.lineTo(4.2, -halfLen + 1);
    ctx.lineTo(6.5, -halfLen + 22);
    ctx.lineTo(halfW * 0.78, -8);
    ctx.quadraticCurveTo(halfW * 0.85, 6, halfW * 0.52, halfLen - 12);
    ctx.lineTo(5.5, halfLen - 2);
    ctx.lineTo(-5.5, halfLen - 2);
    ctx.lineTo(-halfW * 0.52, halfLen - 12);
    ctx.quadraticCurveTo(-halfW * 0.85, 6, -halfW * 0.78, -8);
    ctx.lineTo(-6.5, -halfLen + 22);
  } else if (isProto) {
    // Le Mans LMP Prototype: Pronounced front wheel-arch pods + pinched waist + long tail
    ctx.moveTo(-halfW * 0.42, -halfLen + 2);
    ctx.quadraticCurveTo(0, -halfLen - 1, halfW * 0.42, -halfLen + 2);
    ctx.quadraticCurveTo(halfW + 1.5, -halfLen + 10, halfW, -8);
    ctx.lineTo(halfW * 0.78, 4);
    ctx.lineTo(halfW + 1, halfLen - 16);
    ctx.quadraticCurveTo(halfW, halfLen, halfW * 0.58, halfLen);
    ctx.lineTo(-halfW * 0.58, halfLen);
    ctx.quadraticCurveTo(-halfW, halfLen, -halfW - 1, halfLen - 16);
    ctx.lineTo(-halfW * 0.78, 4);
    ctx.lineTo(-halfW, -8);
    ctx.quadraticCurveTo(-halfW - 1.5, -halfLen + 10, -halfW * 0.42, -halfLen + 2);
  } else if (spec.bodyArchetype === 'stealth_blade') {
    // Razor-edged angular stealth fighter bodywork
    ctx.moveTo(-halfW * 0.48, -halfLen + 2);
    ctx.lineTo(0, -halfLen - 2);
    ctx.lineTo(halfW * 0.48, -halfLen + 2);
    ctx.lineTo(halfW + 1, -halfLen + 18);
    ctx.lineTo(halfW * 0.86, 2);
    ctx.lineTo(halfW + 1.5, halfLen - 14);
    ctx.lineTo(halfW * 0.68, halfLen);
    ctx.lineTo(-halfW * 0.68, halfLen);
    ctx.lineTo(-halfW - 1.5, halfLen - 14);
    ctx.lineTo(-halfW * 0.86, 2);
    ctx.lineTo(-halfW - 1, -halfLen + 18);
  } else if (isExotic) {
    // Cab-forward sculpted hyper-wedge with deep side waist
    ctx.moveTo(-halfW * 0.52, -halfLen + 2);
    ctx.quadraticCurveTo(0, -halfLen - 2.5, halfW * 0.52, -halfLen + 2);
    ctx.quadraticCurveTo(halfW + 0.5, -halfLen + 15, halfW * 0.94, -4);
    ctx.lineTo(halfW * 0.82, 4);
    ctx.lineTo(halfW + 1.5, halfLen - 15);
    ctx.quadraticCurveTo(halfW, halfLen, halfW * 0.64, halfLen);
    ctx.lineTo(-halfW * 0.64, halfLen);
    ctx.quadraticCurveTo(-halfW, halfLen, -halfW - 1.5, halfLen - 15);
    ctx.lineTo(-halfW * 0.82, 4);
    ctx.lineTo(-halfW * 0.94, -4);
    ctx.quadraticCurveTo(-halfW - 0.5, -halfLen + 15, -halfW * 0.52, -halfLen + 2);
  } else if (isHatch) {
    // Compact wide-stance hot hatch with flat truncated rear
    ctx.moveTo(-halfW * 0.7, -halfLen + 3);
    ctx.quadraticCurveTo(0, -halfLen - 1, halfW * 0.7, -halfLen + 3);
    ctx.lineTo(halfW, -halfLen + 15);
    ctx.lineTo(halfW, halfLen - 6);
    ctx.quadraticCurveTo(halfW, halfLen + 1, halfW * 0.78, halfLen + 1);
    ctx.lineTo(-halfW * 0.78, halfLen + 1);
    ctx.quadraticCurveTo(-halfW, halfLen + 1, -halfW, halfLen - 6);
    ctx.lineTo(-halfW, -halfLen + 15);
  } else if (isMuscle) {
    // Broad-shouldered squared muscle / GT3 widebody haunches
    ctx.moveTo(-halfW * 0.74, -halfLen + 1);
    ctx.lineTo(halfW * 0.74, -halfLen + 1);
    ctx.lineTo(halfW + 1, -halfLen + 12);
    ctx.lineTo(halfW, 0);
    ctx.lineTo(halfW + 1.8, halfLen - 15);
    ctx.lineTo(halfW * 0.82, halfLen);
    ctx.lineTo(-halfW * 0.82, halfLen);
    ctx.lineTo(-halfW - 1.8, halfLen - 15);
    ctx.lineTo(-halfW, 0);
    ctx.lineTo(-halfW - 1, -halfLen + 12);
  } else {
    // Sleek Touring Fastback / GT Endurance / Street Coupe
    ctx.moveTo(-halfW * 0.58, -halfLen + 2);
    ctx.quadraticCurveTo(0, -halfLen - 2, halfW * 0.58, -halfLen + 2);
    ctx.quadraticCurveTo(halfW, -halfLen + 14, halfW, halfLen - 10);
    ctx.quadraticCurveTo(halfW, halfLen, halfW * 0.68, halfLen);
    ctx.lineTo(-halfW * 0.68, halfLen);
    ctx.quadraticCurveTo(-halfW, halfLen, -halfW, halfLen - 10);
    ctx.quadraticCurveTo(-halfW, -halfLen + 14, -halfW * 0.58, -halfLen + 2);
  }
  ctx.closePath();

  ctx.fillStyle = buildPaintGradient(ctx, halfW, halfLen, spec);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Clear-coat specular reflection sweep
  if (spec.paintFinish !== 'satin') {
    const glossGrad = ctx.createLinearGradient(-halfW, -halfLen, halfW * 0.5, 10);
    glossGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
    glossGrad.addColorStop(0.45, 'rgba(255,255,255,0.06)');
    glossGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glossGrad;
    ctx.fill();
  }

  // 5. Vehicle-Specific Livery Patterns (distinct across all 12)
  ctx.save();
  ctx.fillStyle = spec.accentHex;
  switch (spec.liveryPattern) {
    case 'twin_offset':
      ctx.globalAlpha = 0.92;
      ctx.fillRect(-5.5, -halfLen + 2, 2.5, halfLen * 1.9);
      ctx.fillRect(-1.5, -halfLen + 2, 1.4, halfLen * 1.9);
      break;
    case 'roof_contrast':
      ctx.fillStyle = '#0f172a';
      ctx.globalAlpha = 0.88;
      ctx.fillRect(-3.8, -halfLen + 3, 7.6, halfLen * 1.85);
      break;
    case 'pinstripe_wing':
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-halfW * 0.52, -halfLen + 12, 1.4, halfLen * 1.5);
      ctx.fillRect(halfW * 0.52 - 1.4, -halfLen + 12, 1.4, halfLen * 1.5);
      break;
    case 'chevron_dart':
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -halfLen + 4);
      ctx.lineTo(10, -halfLen + 22);
      ctx.lineTo(5, -halfLen + 22);
      ctx.lineTo(0, -halfLen + 12);
      ctx.lineTo(-5, -halfLen + 22);
      ctx.lineTo(-10, -halfLen + 22);
      ctx.closePath();
      ctx.fill();
      break;
    case 'hood_bars':
      ctx.globalAlpha = 0.92;
      ctx.fillRect(-7, -halfLen + 2, 4.5, 25);
      ctx.fillRect(2.5, -halfLen + 2, 4.5, 25);
      break;
    case 'center_spine':
      ctx.globalAlpha = 0.9;
      ctx.fillRect(-2.4, -halfLen + 2, 4.8, halfLen * 1.92);
      break;
    case 'aqua_sweep':
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.moveTo(-halfW + 3, -12);
      ctx.lineTo(-4, halfLen - 8);
      ctx.lineTo(-8, halfLen - 8);
      ctx.lineTo(-halfW + 1, -6);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(halfW - 3, -12);
      ctx.lineTo(4, halfLen - 8);
      ctx.lineTo(8, halfLen - 8);
      ctx.lineTo(halfW - 1, -6);
      ctx.closePath();
      ctx.fill();
      break;
    case 'stealth_facet':
      ctx.globalAlpha = 0.92;
      ctx.fillRect(-halfW + 2, -halfLen + 17, 2.2, 22);
      ctx.fillRect(halfW - 4.2, -halfLen + 17, 2.2, 22);
      break;
    case 'gt3_banner':
      ctx.globalAlpha = 0.88;
      ctx.fillRect(-halfW + 2, -halfLen + 8, (halfW - 2) * 2, 4);
      ctx.fillRect(-2, -halfLen + 12, 4, halfLen * 1.6);
      break;
    case 'venturi_slashes':
      ctx.globalAlpha = 0.9;
      ctx.fillRect(-9, -halfLen + 14, 2.4, halfLen * 1.55);
      ctx.fillRect(6.6, -halfLen + 14, 2.4, halfLen * 1.55);
      break;
    case 'f1_arrow':
      ctx.globalAlpha = 0.92;
      ctx.fillRect(-2, -halfLen + 3, 4, 26);
      ctx.fillRect(-halfW * 0.65, -2, halfW * 1.3, 3);
      break;
    case 'lmp_crest':
      ctx.globalAlpha = 0.92;
      ctx.fillRect(-2.5, -halfLen + 3, 5, 22);
      ctx.fillRect(-halfW * 0.72, -16, 3, 24);
      ctx.fillRect(halfW * 0.72 - 3, -16, 3, 24);
      break;
  }
  ctx.restore();

  // Hood Sculpting / V8 Shaker Intake / Carbon Louvers
  if (spec.id === 'nitro_v8') {
    // Prominent V8 Supercharger Shaker Scoop
    ctx.fillStyle = '#0f172a';
    roundPath(ctx, -5.5, -halfLen + 12, 11, 13, 2.5);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-4, -halfLen + 12, 8, 2.5);
  } else if (spec.hasHoodVents && !isF1) {
    ctx.fillStyle = '#09090b';
    roundPath(ctx, -9, -halfLen + 12, 4.8, 8, 1.5);
    ctx.fill();
    roundPath(ctx, 4.2, -halfLen + 12, 4.8, 8, 1.5);
    ctx.fill();
  }

  // Side Intake Blades / Aero Mirrors
  if (!isF1) {
    ctx.fillStyle = '#09090b';
    roundPath(ctx, -halfW + 1.5, -2, 3.2, 14, 1.5);
    ctx.fill();
    roundPath(ctx, halfW - 4.7, -2, 3.2, 14, 1.5);
    ctx.fill();

    ctx.fillStyle = spec.secondaryHex;
    roundPath(ctx, -halfW - 3.2, -12, 4.2, 3.2, 1.2);
    ctx.fill();
    roundPath(ctx, halfW - 1, -12, 4.2, 3.2, 1.2);
    ctx.fill();
  }

  // 6. Cockpit Canopy / Greenhouse / Open-Cockpit F1 Halo
  if (isF1) {
    // Open cockpit tub + driver helmet + F1 halo bar
    ctx.fillStyle = '#09090b';
    roundPath(ctx, -5.8, -11, 11.6, 22, 5.5);
    ctx.fill();
    // Driver Helmet
    ctx.fillStyle = spec.accentHex;
    ctx.beginPath();
    ctx.arc(0, 1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -2.5, 6, 2.2); // visor
    // Carbon Halo Y-Bar
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -2);
    ctx.moveTo(-5.5, 4);
    ctx.quadraticCurveTo(0, -4, 5.5, 4);
    ctx.stroke();
    // Airbox behind helmet
    ctx.fillStyle = spec.primaryHex;
    roundPath(ctx, -3.5, 7, 7, 13, 2.5);
    ctx.fill();
  } else {
    const cabinW = isProto ? 17 : isExotic ? 19.5 : 22;
    const cabinTop = isExotic ? -19 : isHatch ? -13 : -16;
    const cabinH = isHatch ? 33 : 34;

    const glassGrad = ctx.createLinearGradient(-cabinW / 2, cabinTop, cabinW / 2, cabinTop + cabinH);
    glassGrad.addColorStop(0, '#0284c7');
    glassGrad.addColorStop(0.32, '#0f172a');
    glassGrad.addColorStop(0.68, '#090d16');
    glassGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = glassGrad;
    roundPath(ctx, -cabinW / 2, cabinTop, cabinW, cabinH, isProto ? 9 : 7.5);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Windshield specular reflection
    ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.beginPath();
    ctx.moveTo(-cabinW * 0.36, cabinTop + 2);
    ctx.lineTo(cabinW * 0.14, cabinTop + 2);
    ctx.lineTo(-cabinW * 0.12, cabinTop + 10);
    ctx.lineTo(-cabinW * 0.4, cabinTop + 10);
    ctx.closePath();
    ctx.fill();

    // Roof panel (Hot hatch extends longer rear roof; Prototypes get teardrop bubble)
    const roofGrad = ctx.createLinearGradient(-7, -6, 7, 10);
    roofGrad.addColorStop(0, spec.lightHex);
    roofGrad.addColorStop(0.5, spec.primaryHex);
    roofGrad.addColorStop(1, spec.secondaryHex);
    ctx.fillStyle = isHatch ? '#0f172a' : roofGrad;
    roundPath(
      ctx,
      -cabinW * 0.34,
      cabinTop + 11,
      cabinW * 0.68,
      isHatch ? 19 : 14.5,
      isProto ? 6 : 4
    );
    ctx.fill();

    if (spec.hasRoofScoop) {
      ctx.fillStyle = '#09090b';
      roundPath(ctx, -2.8, cabinTop + 12, 5.6, 12, 2);
      ctx.fill();
      ctx.fillStyle = spec.accentHex;
      ctx.fillRect(-1.6, cabinTop + 12.5, 3.2, 2);
    }

    // Le Mans LMP Dorsal Shark Fin (Thunder Apex X)
    if (isProto) {
      ctx.fillStyle = spec.accentHex;
      ctx.fillRect(-1.4, cabinTop + 23, 2.8, halfLen - (cabinTop + 23) - 4);
    }

    // Mid-Engine Glass Louvers (Exotic / Hyper)
    if (isExotic) {
      ctx.fillStyle = '#09090b';
      for (let ly = 14; ly <= 25; ly += 3.5) {
        ctx.fillRect(-7, ly, 14, 1.8);
      }
    }
  }

  // 7. Headlights
  if (!isF1) {
    ctx.fillStyle = '#fef9c3';
    if (spec.headlightStyle === 'laser_slit' || spec.headlightStyle === 'matrix_blade') {
      ctx.beginPath();
      ctx.moveTo(-halfW + 3, -halfLen + 7);
      ctx.lineTo(-halfW + 10, -halfLen + 3.5);
      ctx.lineTo(-halfW + 9, -halfLen + 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(halfW - 3, -halfLen + 7);
      ctx.lineTo(halfW - 10, -halfLen + 3.5);
      ctx.lineTo(halfW - 9, -halfLen + 7.5);
      ctx.closePath();
      ctx.fill();
    } else {
      roundPath(ctx, -halfW + 3, -halfLen + 4, 5, 4, 1.5);
      ctx.fill();
      roundPath(ctx, halfW - 8, -halfLen + 4, 5, 4, 1.5);
      ctx.fill();
    }
  }

  // 8. Rear Diffuser & Aero Rear Wing
  ctx.fillStyle = '#09090b';
  roundPath(ctx, -halfW * 0.55, halfLen - 3, halfW * 1.1, 4.5, 1.5);
  ctx.fill();

  if (spec.rearWingStyle !== 'ducktail') {
    const rwW = isF1
      ? halfW * 1.65
      : spec.rearWingStyle === 'gt_carbon' || spec.rearWingStyle === 'triple_blade'
      ? halfW * 2.06
      : halfW * 1.85;
    ctx.fillStyle = spec.wingHex;
    roundPath(ctx, -rwW / 2, halfLen - 5.5, rwW, isF1 ? 7.5 : 6.2, 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Active split flap gap on Stealth / Prototype
    if (spec.rearWingStyle === 'active_split') {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-2.5, halfLen - 5.5, 5, 6.2);
    }

    // Endplates
    ctx.fillStyle = spec.primaryHex;
    roundPath(ctx, -rwW / 2 - 1, halfLen - 6.5, 2.8, 8.2, 1);
    ctx.fill();
    roundPath(ctx, rwW / 2 - 1.8, halfLen - 6.5, 2.8, 8.2, 1);
    ctx.fill();
  }

  // 9. Taillights / Rain Light
  ctx.fillStyle = isBraking ? '#ff1e42' : '#ef4444';
  if (isF1) {
    // Formula central FIA rain light
    roundPath(ctx, -2.5, halfLen - 2.5, 5, 3, 1);
    ctx.fill();
  } else if (spec.taillightStyle === 'full_bar' || spec.taillightStyle === 'wing_strip') {
    roundPath(ctx, -halfW + 4, halfLen - 2.5, (halfW - 4) * 2, 2.4, 1);
    ctx.fill();
  } else {
    roundPath(ctx, -halfW + 4, halfLen - 2.8, 6.8, 2.5, 1);
    ctx.fill();
    roundPath(ctx, halfW - 10.8, halfLen - 2.8, 6.8, 2.5, 1);
    ctx.fill();
  }

  if (isBraking) {
    ctx.fillStyle = 'rgba(255, 30, 66, 0.36)';
    roundPath(ctx, -halfW, halfLen - 1, halfW * 2, 7.5, 4);
    ctx.fill();
  }

  // 10. Nitro/Turbo Aura & Impact Highlight
  if (car.boostTimer > 0) {
    const auraColor =
      car.boostLevel >= 3 ? '#f43f5e' : car.boostLevel === 2 ? '#fbbf24' : '#22d3ee';
    ctx.strokeStyle = auraColor;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.5 + Math.sin(Date.now() * 0.025) * 0.3;
    roundPath(ctx, -halfW - 5, -halfLen - 6, (halfW + 5) * 2, halfLen * 2 + 12, 12);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (car.impactTimer > 0) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    roundPath(ctx, -halfW - 4, -halfLen - 4, (halfW + 4) * 2, halfLen * 2 + 8, 12);
    ctx.stroke();
  }

  if (car.damageFlashTimer && car.damageFlashTimer > 0) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.36)';
    roundPath(ctx, -halfW - 1, -halfLen - 1, (halfW + 1) * 2, halfLen * 2 + 2, 11);
    ctx.fill();
  }

  if (car.shieldTimer && car.shieldTimer > 0) {
    const pulse = 0.62 + Math.sin(Date.now() * 0.014) * 0.25;
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, halfW + 11, halfLen + 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (car.electricShieldTimer && car.electricShieldTimer > 0) {
    const t = Date.now() * 0.018;
    ctx.strokeStyle = '#c084fc';
    ctx.fillStyle = 'rgba(168, 85, 247, 0.17)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, halfW + 13, halfLen + 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.7;
    for (let k = 0; k < 4; k++) {
      const a0 = t + (k * Math.PI) / 2;
      const a1 = a0 + 0.55;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * (halfW + 12), Math.sin(a0) * (halfLen + 12));
      ctx.lineTo(
        Math.cos((a0 + a1) * 0.5) * (halfW + 18),
        Math.sin((a0 + a1) * 0.5) * (halfLen + 16)
      );
      ctx.lineTo(Math.cos(a1) * (halfW + 12), Math.sin(a1) * (halfLen + 12));
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * High-Clarity 2.5D Rear-Perspective Renderer for Driver Perspective across all 12 distinct archetypes.
 */
export function drawStylizedCarRear25D(
  ctx: CanvasRenderingContext2D,
  car: Car,
  x: number,
  y: number,
  scale: number,
  quality?: SpriteRenderQuality
) {
  if (car.isBlinking && Math.floor(car.blinkTimer * 12) % 2 === 0) return;
  if (scale <= 0.04) return;

  const shadowLevel = quality?.shadows ?? 'high';
  const reflectionLevel = quality?.reflections ?? 'high';

  const baseSpec = getVehicleById(car.vehicleId);
  const spec = resolveEffectiveSpec(baseSpec, car);
  const isF1 = spec.bodyArchetype === 'formula_open';
  const isProto = spec.bodyArchetype === 'apex_proto';
  const isHatch = spec.bodyArchetype === 'sport_hatch';

  ctx.save();

  const shakeX = car.impactTimer > 0 ? Math.sin(car.impactTimer * 65) * 4 * scale : 0;
  ctx.translate(x + shakeX, y + car.engineVibe * scale);
  ctx.scale(scale, scale);

  const w = 88 * spec.bodyWidthFactor;
  const halfW = w / 2;

  // Neon underglow in the car's light color (additive), grounds the car on the road and reads at distance
  if (reflectionLevel !== 'off' && scale > 0.12) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ug = ctx.createRadialGradient(0, 2, 6, 0, 2, halfW + 26);
    ug.addColorStop(0, spec.lightHex + '66');
    ug.addColorStop(0.55, spec.primaryHex + '2a');
    ug.addColorStop(1, spec.primaryHex + '00');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.ellipse(0, 3, halfW + 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Ground Contact & Directional Drop Shadow (scaled by Shadow Quality)
  if (shadowLevel !== 'off') {
    if (shadowLevel === 'high') {
      const outerShadow = ctx.createRadialGradient(2, 1.5, 8, 2, 1.5, halfW + 15);
      outerShadow.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
      outerShadow.addColorStop(0.6, 'rgba(2, 6, 23, 0.34)');
      outerShadow.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = outerShadow;
      ctx.beginPath();
      ctx.ellipse(2, 1.5, halfW + 15, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 0, halfW + 8, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rear Tires with crisp shoulder tread, alloy lip & brake caliper glint
  const tireW = isF1 ? 18 : spec.tireStyle === 'wide_rear' ? 18 : 15;
  const drawTire = (tx: number) => {
    ctx.fillStyle = '#09090b';
    roundPath(ctx, tx, -26, tireW, 26, 3.5);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    roundPath(ctx, tx + 2, -24, tireW - 4, 22, 2);
    ctx.fill();
    ctx.fillStyle = spec.accentHex;
    ctx.fillRect(tx + 2.6, -17, 2.2, 7);
    if (reflectionLevel !== 'off') {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(tx + 3, -22, 2, 16);
    }
  };
  drawTire(-halfW - (isF1 ? 4 : 0));
  drawTire(halfW + (isF1 ? 4 : 0) - tireW);

  if (isF1) {
    // Formula central gearbox + narrow engine cowling + tall rear wing
    ctx.fillStyle = '#0f172a';
    roundPath(ctx, -18, -14, 36, 12, 3);
    ctx.fill();
    ctx.fillStyle = buildPaintGradient(ctx, 20, 20, spec);
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.lineTo(-7, -36);
    ctx.lineTo(7, -36);
    ctx.lineTo(14, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Central FIA rain light
    ctx.fillStyle = '#ff1e42';
    roundPath(ctx, -4, -12, 8, 5, 1.5);
    ctx.fill();

    // Tall F1 Rear Wing
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-3, -38, 6, 14);
    ctx.fillStyle = spec.wingHex;
    roundPath(ctx, -halfW + 6, -44, w - 12, 8, 2);
    ctx.fill();
    ctx.fillStyle = spec.primaryHex;
    roundPath(ctx, -halfW + 4, -46, 5, 22, 1.5);
    ctx.fill();
    roundPath(ctx, halfW - 9, -46, 5, 22, 1.5);
    ctx.fill();

    ctx.restore();
    return;
  }

  // Sculpted Rear Quarter Panels & Cabin Greenhouse (varied by Hatch vs Proto vs GT)
  const roofH = isHatch ? -48 : isProto ? -41 : -44;
  const roofHalf = isHatch ? 26 : isProto ? 17 : 21;
  ctx.beginPath();
  ctx.moveTo(-halfW + 6, -6);
  ctx.quadraticCurveTo(-halfW + 4, -27, -halfW + 15, -30);
  ctx.lineTo(-roofHalf, roofH);
  ctx.lineTo(roofHalf, roofH);
  ctx.lineTo(halfW - 15, -30);
  ctx.quadraticCurveTo(halfW - 4, -27, halfW - 6, -6);
  ctx.closePath();

  ctx.fillStyle = buildPaintGradient(ctx, halfW, 24, spec);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Rear Window Glass with crisp diagonal sky sheen
  const glassGrad = ctx.createLinearGradient(0, roofH + 2, 0, -29);
  glassGrad.addColorStop(0, '#0ea5e9');
  glassGrad.addColorStop(0.45, '#075985');
  glassGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(-roofHalf + 3, roofH + 3);
  ctx.lineTo(roofHalf - 3, roofH + 3);
  ctx.lineTo(25, -30);
  ctx.lineTo(-25, -30);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.moveTo(-roofHalf + 6, roofH + 4);
  ctx.lineTo(-roofHalf + 15, roofH + 4);
  ctx.lineTo(-7, -30);
  ctx.lineTo(-14, -30);
  ctx.closePath();
  ctx.fill();

  // Metallic Roof & Shoulder Rim Highlights + Clearcoat Specular Streak on High Reflection
  if (reflectionLevel !== 'off') {
    ctx.strokeStyle = reflectionLevel === 'high' ? 'rgba(255, 255, 255, 0.48)' : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = reflectionLevel === 'high' ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.moveTo(-roofHalf + 2, roofH + 1);
    ctx.lineTo(roofHalf - 2, roofH + 1);
    ctx.stroke();

    if (reflectionLevel === 'high') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-halfW + 14, -27);
      ctx.lineTo(-halfW + 25, -28);
      ctx.moveTo(halfW - 25, -28);
      ctx.lineTo(halfW - 14, -27);
      ctx.stroke();
    }
  }

  // Racing livery accent stripe along rear deck
  ctx.fillStyle = spec.accentHex;
  ctx.fillRect(-3, -29, 6, 7);

  // Dorsal Shark Fin for Prototype
  if (isProto) {
    ctx.fillStyle = spec.accentHex;
    ctx.fillRect(-2, roofH - 6, 4, 18);
  }

  // Rear Diffuser & Exhaust Tips
  ctx.fillStyle = '#09090b';
  roundPath(ctx, -halfW + 14, -13, w - 28, 10, 3);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  if (spec.exhaustStyle === 'quad') {
    [-22, -13, 7, 16].forEach((ex) => {
      roundPath(ctx, ex, -10, 5.5, 4.5, 2);
      ctx.fill();
    });
  } else if (spec.exhaustStyle === 'central') {
    roundPath(ctx, -7, -10, 14, 5, 2.5);
    ctx.fill();
  } else {
    roundPath(ctx, -20, -10, 8.5, 4.5, 2);
    ctx.fill();
    roundPath(ctx, 11.5, -10, 8.5, 4.5, 2);
    ctx.fill();
  }

  // Glowing LED Taillights + Emissive Lens Core
  ctx.fillStyle = 'rgba(255, 30, 66, 0.34)';
  if (spec.taillightStyle === 'full_bar' || spec.taillightStyle === 'wing_strip') {
    roundPath(ctx, -halfW + 9, -25, w - 18, 8, 3);
    ctx.fill();
  } else {
    roundPath(ctx, -halfW + 9, -26, 18, 8.5, 3);
    ctx.fill();
    roundPath(ctx, halfW - 27, -26, 18, 8.5, 3);
    ctx.fill();
  }

  ctx.fillStyle = '#ff1e42';
  if (spec.taillightStyle === 'full_bar' || spec.taillightStyle === 'wing_strip') {
    roundPath(ctx, -halfW + 11, -23, w - 22, 4.2, 2);
    ctx.fill();
    ctx.fillStyle = '#fecdd3';
    ctx.fillRect(-halfW + 14, -21.8, w - 28, 1.4);
  } else {
    roundPath(ctx, -halfW + 11, -24, 14, 4.8, 2);
    ctx.fill();
    roundPath(ctx, halfW - 25, -24, 14, 4.8, 2);
    ctx.fill();
    ctx.fillStyle = '#fecdd3';
    ctx.fillRect(-halfW + 13, -22.4, 10, 1.5);
    ctx.fillRect(halfW - 23, -22.4, 10, 1.5);
  }

  // Elevated Carbon Rear Wing
  if (spec.rearWingStyle !== 'ducktail') {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-19, -37, 3.5, 8);
    ctx.fillRect(15.5, -37, 3.5, 8);

    ctx.fillStyle = spec.wingHex;
    roundPath(ctx, -halfW + 4, -41, w - 8, 6.5, 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = spec.primaryHex;
    roundPath(ctx, -halfW + 2, -43, 5, 11, 1.5);
    ctx.fill();
    roundPath(ctx, halfW - 7, -43, 5, 11, 1.5);
    ctx.fill();
  }

  // Active Nitro Flame Glow
  if (car.boostTimer > 0) {
    const flameColor =
      car.boostLevel >= 3 ? '#f43f5e' : car.boostLevel === 2 ? '#fbbf24' : '#22d3ee';
    const flameGrad = ctx.createRadialGradient(-16, -7, 1, -16, -7, 11);
    flameGrad.addColorStop(0, '#ffffff');
    flameGrad.addColorStop(0.5, flameColor);
    flameGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.arc(-16, -7, 11, 0, Math.PI * 2);
    ctx.arc(16, -7, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  if (car.damageFlashTimer > 0) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
    roundPath(ctx, -halfW, -48, w, 46, 10);
    ctx.fill();
  }

  if (car.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, -24, halfW + 14, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (car.electricShieldTimer > 0) {
    const t = Date.now() * 0.02;
    ctx.strokeStyle = '#c084fc';
    ctx.fillStyle = 'rgba(168, 85, 247, 0.2)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -24, halfW + 16, 37, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 3; k++) {
      const ang = t + k * 2.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * (halfW + 14), -24 + Math.sin(ang) * 33);
      ctx.lineTo(Math.cos(ang + 0.35) * (halfW + 22), -24 + Math.sin(ang + 0.35) * 40);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Detailed Front-Facing Automotive Renderer for HD Rear-View & Side Wing Mirrors.
 * Renders distinct front chassis geometry per archetype (Formula Open-Wheel, Prototype, Hatch, GT/Muscle, Exotic)
 * plus a crisp far-distance (>115m) automotive silhouette LOD — never dot blobs or spheres.
 */
export function drawMirrorOncomingCar(
  ctx: CanvasRenderingContext2D,
  car: Pick<Car, 'id' | 'vehicleId' | 'boostTimer' | 'isBlinking' | 'blinkTimer'> & {
    teamColorHex?: string;
    teamSecondaryHex?: string;
    teamLightHex?: string;
  },
  x: number,
  y: number,
  scale: number,
  behindMeters: number,
  quality?: SpriteRenderQuality
) {
  if (car.isBlinking && Math.floor(car.blinkTimer * 12) % 2 === 0) return;
  if (scale <= 0.06) return;

  const shadowLevel = quality?.shadows ?? 'high';
  const reflectionLevel = quality?.reflections ?? 'high';
  const hdMirror = quality?.hdMirrorDetail ?? true;

  const baseSpec = getVehicleById(car.vehicleId);
  const spec = resolveEffectiveSpec(baseSpec, car);
  const isF1 = spec.bodyArchetype === 'formula_open';
  const isProto = spec.bodyArchetype === 'apex_proto';
  const isHatch = spec.bodyArchetype === 'sport_hatch';
  const isMuscle = spec.bodyArchetype === 'muscle_aero' || spec.bodyArchetype === 'gt3_widebody';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const w = 52 * spec.bodyWidthFactor;
  const hw = w / 2;

  // Ground shadow under chassis
  if (shadowLevel !== 'off') {
    ctx.fillStyle = shadowLevel === 'high' ? 'rgba(2, 6, 23, 0.68)' : 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 2, hw + 6, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (behindMeters > (hdMirror ? 155 : 115)) {
    // Sleek Far-Distance Automotive Silhouette LOD (side wing mirrors + windshield + chassis + twin headlights)
    ctx.fillStyle = spec.primaryHex;
    ctx.beginPath();
    ctx.moveTo(-hw + 1, 0);
    ctx.lineTo(-hw + 3.5, -9.5);
    ctx.lineTo(-hw * 0.52, -17);
    ctx.lineTo(hw * 0.52, -17);
    ctx.lineTo(hw - 3.5, -9.5);
    ctx.lineTo(hw - 1, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Windshield glass
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-hw * 0.58, -9.5);
    ctx.lineTo(-hw * 0.42, -15.5);
    ctx.lineTo(hw * 0.42, -15.5);
    ctx.lineTo(hw * 0.58, -9.5);
    ctx.closePath();
    ctx.fill();

    // Side mirrors + twin LED headlights
    ctx.fillStyle = spec.primaryHex;
    ctx.fillRect(-hw - 2, -10.5, 3, 2.2);
    ctx.fillRect(hw - 1, -10.5, 3, 2.2);

    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-hw + 3.5, -6.5, 6, 3.2);
    ctx.fillRect(hw - 9.5, -6.5, 6, 3.2);
    ctx.restore();
    return;
  }

  // Front Tires
  const tireW = isF1 ? 9.5 : 8;
  ctx.fillStyle = '#09090b';
  roundPath(ctx, -hw - (isF1 ? 3 : 0.5), -13, tireW, 14, 2.2);
  ctx.fill();
  roundPath(ctx, hw + (isF1 ? 3 : 0.5) - tireW, -13, tireW, 14, 2.2);
  ctx.fill();

  if (isF1) {
    // Formula Open-Wheel Front Nose, Halo & Wide Multi-Plane Wing
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, -8);
    ctx.lineTo(-hw + 2, -7);
    ctx.moveTo(7, -8);
    ctx.lineTo(hw - 2, -7);
    ctx.stroke();

    // Multi-plane front wing
    ctx.fillStyle = spec.wingHex;
    roundPath(ctx, -hw - 4, -5.5, w + 8, 4.5, 1.5);
    ctx.fill();
    ctx.fillStyle = spec.primaryHex;
    ctx.fillRect(-hw - 4, -7.5, 3.5, 6);
    ctx.fillRect(hw + 0.5, -7.5, 3.5, 6);

    // Tapered nose cone & cockpit helmet
    ctx.fillStyle = buildPaintGradient(ctx, 13, 12, spec);
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(-7, -18);
    ctx.lineTo(7, -18);
    ctx.lineTo(12, -3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cockpit halo + driver helmet
    ctx.fillStyle = spec.accentHex;
    ctx.beginPath();
    ctx.arc(0, -17, 4.2, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -14, 7.2, Math.PI, 0);
    ctx.stroke();

    // Nose intake & twin safety LEDs
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3.5, -9, 7, 3);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-10.5, -5.5, 3.2, 2.2);
    ctx.fillRect(7.3, -5.5, 3.2, 2.2);

    ctx.restore();
    return;
  }

  // Sculpted Hood, Fenders & Cabin Roof
  const roofY = isHatch ? -27 : isProto ? -22 : -24;
  const roofHW = isHatch ? hw * 0.64 : isProto ? hw * 0.44 : hw * 0.56;
  const fenderY = isMuscle ? -13 : -11.5;

  // Main painted front bodywork
  ctx.fillStyle = buildPaintGradient(ctx, hw, 15, spec);
  ctx.beginPath();
  ctx.moveTo(-hw + 1.5, -2);
  ctx.lineTo(-hw + 3, fenderY);
  ctx.lineTo(-roofHW, roofY);
  ctx.lineTo(roofHW, roofY);
  ctx.lineTo(hw - 3, fenderY);
  ctx.lineTo(hw - 1.5, -2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hood racing stripe / splitter
  ctx.fillStyle = spec.accentHex;
  ctx.fillRect(-2.4, fenderY, 4.8, 9.5);

  // Windshield Glass with angled sky reflection
  const wg = ctx.createLinearGradient(0, roofY + 1.5, 0, fenderY);
  wg.addColorStop(0, '#38bdf8');
  wg.addColorStop(0.55, '#0369a1');
  wg.addColorStop(1, '#090d16');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(-roofHW + 2.5, roofY + 2);
  ctx.lineTo(roofHW - 2.5, roofY + 2);
  ctx.lineTo(hw - 6.5, fenderY - 1);
  ctx.lineTo(-hw + 6.5, fenderY - 1);
  ctx.closePath();
  ctx.fill();

  if (reflectionLevel !== 'off') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-roofHW + 4.5, roofY + 2.5);
    ctx.lineTo(-roofHW + 10.5, roofY + 2.5);
    ctx.lineTo(-6, fenderY - 1);
    ctx.lineTo(-11, fenderY - 1);
    ctx.closePath();
    ctx.fill();
  }

  // Side Wing Mirrors on closed-cabin vehicles for crisp automotive recognition in HD Mirrors
  if (hdMirror) {
    ctx.fillStyle = spec.primaryHex;
    roundPath(ctx, -hw - 2.6, fenderY - 4.5, 4.4, 2.8, 1);
    ctx.fill();
    roundPath(ctx, hw - 1.8, fenderY - 4.5, 4.4, 2.8, 1);
    ctx.fill();
  }

  // Front grille & lower carbon splitter
  ctx.fillStyle = '#09090b';
  roundPath(ctx, -hw + 1, -3.5, w - 2, 3.5, 1.5);
  ctx.fill();
  roundPath(ctx, -hw * 0.42, -9.5, w * 0.42, 5.5, 2);
  ctx.fill();

  // Crisp Twin Headlights + Soft Glow Bloom
  const hlW = isMuscle ? 8.5 : 7.5;
  const hlXLeft = -hw + 4;
  const hlXRight = hw - 4 - hlW;
  const hlY = -9.5;

  const drawHeadlight = (lx: number) => {
    const cx = lx + hlW * 0.5;
    const cy = hlY + 2;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 9.5);
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.72)');
    glow.addColorStop(0.6, 'rgba(253, 224, 71, 0.22)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef9c3';
    roundPath(ctx, lx, hlY, hlW, 4, 1.5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lx + 1.4, hlY + 1, hlW - 2.8, 1.6);
  };
  drawHeadlight(hlXLeft);
  drawHeadlight(hlXRight);

  ctx.restore();
}

/**
 * Refined, Proportionally Scaled Roadside Scenery (Trees, Cacti, Ice Crystals, Rocks).
 * Sized cleanly so roadside vegetation frames the wide circuit without overpowering the screen.
 */
export function drawStylizedScenery(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: SceneryKind,
  scale: number = 1
) {
  if (scale <= 0.05) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(x, y);
  // Naturally proportioned landscape scale framed outside wide 28.4m circuit
  ctx.scale(scale * 0.56, scale * 0.56);

  // Soft elliptical ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  switch (kind) {
    case 'forest_pine':
    case 'ice_pine': {
      const isIce = kind === 'ice_pine';
      ctx.fillStyle = '#451a03';
      roundPath(ctx, -3.5, 4, 7, 15, 2);
      ctx.fill();

      const drawTier = (w: number, ty: number, h: number, base: string, cap: string) => {
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.moveTo(-w, ty + h);
        ctx.lineTo(0, ty);
        ctx.lineTo(w, ty + h);
        ctx.closePath();
        ctx.fill();

        if (isIce) {
          ctx.fillStyle = cap;
          ctx.beginPath();
          ctx.moveTo(-w * 0.52, ty + h * 0.52);
          ctx.lineTo(0, ty);
          ctx.lineTo(w * 0.52, ty + h * 0.52);
          ctx.closePath();
          ctx.fill();
        }
      };
      drawTier(19, -7, 14, isIce ? '#0f766e' : '#14532d', '#e0f2fe');
      drawTier(15, -16, 13, isIce ? '#0d9488' : '#15803d', '#f0f9ff');
      drawTier(10.5, -25, 11.5, isIce ? '#14b8a6' : '#22c55e', '#ffffff');
      break;
    }
    case 'forest_oak': {
      ctx.fillStyle = '#5c3a21';
      roundPath(ctx, -4, 4, 8, 15, 2);
      ctx.fill();
      const grad = ctx.createRadialGradient(-5, -15, 3, 0, -9, 20);
      grad.addColorStop(0, '#4ade80');
      grad.addColorStop(0.6, '#16a34a');
      grad.addColorStop(1, '#14532d');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -9, 17.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'forest_bush': {
      const grad = ctx.createRadialGradient(-3, -2, 2, 0, 2, 14);
      grad.addColorStop(0, '#4ade80');
      grad.addColorStop(1, '#14532d');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 4, 14, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ice_crystal': {
      const grad = ctx.createLinearGradient(-9, -22, 9, 14);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, '#7dd3fc');
      grad.addColorStop(1, '#0284c7');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(9.5, -2);
      ctx.lineTo(6, 13);
      ctx.lineTo(-6, 13);
      ctx.lineTo(-9.5, -2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'ice_mound': {
      const grad = ctx.createLinearGradient(0, -7, 0, 14);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#93c5fd');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 7, 17, 9, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'desert_cactus': {
      ctx.fillStyle = '#15803d';
      roundPath(ctx, -4, -22, 8, 38, 4);
      ctx.fill();
      roundPath(ctx, -12, -12, 9, 5, 2.5);
      ctx.fill();
      roundPath(ctx, -12, -18, 5, 10, 2.5);
      ctx.fill();
      roundPath(ctx, 4, -7, 9, 5, 2.5);
      ctx.fill();
      roundPath(ctx, 7.5, -14, 5, 12, 2.5);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      roundPath(ctx, -1.8, -19, 2, 30, 1);
      ctx.fill();
      break;
    }
    case 'desert_dune': {
      const grad = ctx.createLinearGradient(0, -6, 0, 14);
      grad.addColorStop(0, '#fde68a');
      grad.addColorStop(1, '#b45309');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-21, 13);
      ctx.quadraticCurveTo(0, -6, 21, 13);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'desert_rock': {
      const grad = ctx.createLinearGradient(-11, -11, 11, 13);
      grad.addColorStop(0, '#d97706');
      grad.addColorStop(1, '#78350f');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-13, 13);
      ctx.lineTo(-9, -7);
      ctx.lineTo(2.5, -11);
      ctx.lineTo(12, 2);
      ctx.lineTo(14, 13);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'city_tower': {
      const h = 58;
      ctx.fillStyle = '#0b1424';
      roundPath(ctx, -13, -h + 18, 26, h, 3);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          const lit = (r * 3 + c) % 4 !== 0;
          ctx.fillStyle = lit ? 'rgba(103,232,249,0.85)' : 'rgba(30,41,59,0.9)';
          ctx.fillRect(-9 + c * 7, -h + 24 + r * 9, 4, 5);
        }
      }
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-1.5, -h + 14, 3, 5);
      break;
    }
    case 'city_sign': {
      ctx.fillStyle = '#1e293b';
      roundPath(ctx, -2, -20, 4, 38, 1.5);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      roundPath(ctx, -17, -46, 34, 26, 3);
      ctx.fill();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = 'rgba(244,114,182,0.85)';
      ctx.fillRect(-12, -41, 24, 3);
      ctx.fillStyle = 'rgba(34,211,238,0.85)';
      ctx.fillRect(-12, -34, 16, 3);
      ctx.fillStyle = 'rgba(250,204,21,0.8)';
      ctx.fillRect(-12, -27, 20, 3);
      break;
    }
    case 'city_lamp': {
      ctx.fillStyle = '#334155';
      roundPath(ctx, -2, -34, 4, 50, 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      roundPath(ctx, -2, -38, 18, 5, 2.5);
      ctx.fill();
      const g = ctx.createRadialGradient(12, -34, 1, 12, -34, 13);
      g.addColorStop(0, 'rgba(255,237,160,0.95)');
      g.addColorStop(1, 'rgba(255,237,160,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(12, -34, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(12, -34, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'volcano_rock': {
      const g = ctx.createLinearGradient(-16, -22, 16, 16);
      g.addColorStop(0, '#4b1d16');
      g.addColorStop(0.6, '#2a110d');
      g.addColorStop(1, '#170a08');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-18, 14);
      ctx.lineTo(-11, -12);
      ctx.lineTo(-2, -22);
      ctx.lineTo(9, -10);
      ctx.lineTo(17, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, 10);
      ctx.lineTo(-3, -4);
      ctx.lineTo(2, 2);
      ctx.lineTo(7, -8);
      ctx.stroke();
      break;
    }
    case 'volcano_spike': {
      const spike = (sx: number, h: number, w: number, fill: string) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(sx - w, 14);
        ctx.lineTo(sx, 14 - h);
        ctx.lineTo(sx + w, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ff7a45';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      };
      spike(-9, 34, 7, '#1c0f0d');
      spike(4, 44, 8, '#241310');
      spike(13, 26, 6, '#180c0a');
      break;
    }
    case 'volcano_vent': {
      ctx.fillStyle = '#1a0b09';
      ctx.beginPath();
      ctx.ellipse(0, 12, 17, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createRadialGradient(0, 10, 1, 0, 10, 17);
      g.addColorStop(0, 'rgba(255,183,3,0.95)');
      g.addColorStop(0.5, 'rgba(255,95,31,0.55)');
      g.addColorStop(1, 'rgba(255,95,31,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 10, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'coast_palm': {
      ctx.strokeStyle = '#8b5e34';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(-3, -12, 2, -30);
      ctx.stroke();
      const frond = (ang: number, len: number) => {
        ctx.save();
        ctx.translate(2, -30);
        ctx.rotate(ang);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, '#22c55e');
        g.addColorStop(1, '#0f766e');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.6, -7, len, 2);
        ctx.quadraticCurveTo(len * 0.6, 5, 0, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      frond(-2.5, 20);
      frond(-0.6, 22);
      frond(0.9, 20);
      frond(2.3, 18);
      break;
    }
    case 'coast_rock': {
      const g = ctx.createLinearGradient(-14, -12, 14, 14);
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.6, '#94a3b8');
      g.addColorStop(1, '#64748b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-15, 14);
      ctx.quadraticCurveTo(-16, -4, -6, -11);
      ctx.quadraticCurveTo(4, -17, 12, -5);
      ctx.quadraticCurveTo(18, 8, 15, 14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'coast_umbrella': {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -18);
      ctx.stroke();
      const seg = ['#f43f5e', '#f8fafc', '#f43f5e', '#f8fafc', '#f43f5e'];
      for (let i = 0; i < seg.length; i++) {
        const a0 = Math.PI + (i * Math.PI) / seg.length;
        const a1 = Math.PI + ((i + 1) * Math.PI) / seg.length;
        ctx.fillStyle = seg[i];
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.arc(0, -18, 20, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

/**
 * Stylized 2.5D Track Obstacles (Snowmen / Ice Barriers, Desert Boulders, Fallen Logs/Trees).
 */
export function drawStylizedObstacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: BiomeObstacleType,
  variant: number = 0,
  scale: number = 1
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // High-contrast asphalt separation ring + hazard ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 25, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle =
    type === 'sand_hazard'
      ? 'rgba(250, 204, 21, 0.78)'
      : type === 'snowman'
      ? 'rgba(56, 189, 248, 0.68)'
      : 'rgba(248, 250, 252, 0.56)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 13.5, 23, 6.8, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (type === 'city_barrier') {
    ctx.fillStyle = '#f8fafc';
    roundPath(ctx, -22, -10, 44, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    for (let i = -20; i < 20; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, 12);
      ctx.lineTo(i + 7, 12);
      ctx.lineTo(i + 13, -10);
      ctx.lineTo(i + 6, -10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-22, 8, 44, 3.5);
  } else if (type === 'lava_rock') {
    const g = ctx.createLinearGradient(-20, -26, 20, 14);
    g.addColorStop(0, '#3f1210');
    g.addColorStop(0.55, '#1c0d0b');
    g.addColorStop(1, '#0d0605');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-21, 14);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-3, -26);
    ctx.lineTo(10, -12);
    ctx.lineTo(20, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ff6b35';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,183,3,0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, 12);
    ctx.lineTo(-4, -2);
    ctx.lineTo(2, 4);
    ctx.lineTo(9, -8);
    ctx.stroke();
  } else if (type === 'palm_log') {
    ctx.fillStyle = '#8b5e34';
    roundPath(ctx, -22, -6, 44, 18, 7);
    ctx.fill();
    ctx.strokeStyle = '#3f2a15';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#a9713f';
    ctx.beginPath();
    ctx.ellipse(-21, 3, 5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-9, -6, 4.5, 18);
    ctx.fillRect(6, -6, 4.5, 18);
  } else if (type === 'snowman') {
    // Jagged ice crystals flanking base so snowman reads unmistakably as an obstacle
    const spike = (sx: number, sy: number, h: number, w: number) => {
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(sx - w, sy);
      ctx.lineTo(sx, sy - h);
      ctx.lineTo(sx + w, sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    };
    spike(-16, 12, 20, 6.5);
    spike(16, 12, 18, 6);

    const ball = (cy: number, r: number) => {
      const g = ctx.createRadialGradient(-r * 0.3, cy - r * 0.3, 2, 0, cy, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.75, '#e2e8f0');
      g.addColorStop(1, '#94a3b8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.9;
      ctx.stroke();
    };
    ball(4, 15);
    ball(-11, 11);
    ctx.fillStyle = '#0284c7';
    roundPath(ctx, -11, -17, 22, 5, 2.5);
    ctx.fill();
    ball(-24, 8.5);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-3, -26, 1.7, 0, Math.PI * 2);
    ctx.arc(3, -26, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(8, -22);
    ctx.lineTo(0, -21);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundPath(ctx, -11, -33, 22, 3, 1.5);
    ctx.fill();
    roundPath(ctx, -7.5, -43, 15, 11, 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-7.5, -35, 15, 2.5);
  } else if (type === 'sand_hazard') {
    if (variant % 2 === 0) {
      // Tall, thorny 3-arm Saguaro Cactus Hazard (unmistakably distinct from red fuel cans & cyan turbo pods)
      ctx.fillStyle = '#1f2937';
      roundPath(ctx, -14, 9, 28, 6.5, 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-10, 10.5, 6, 3);
      ctx.fillRect(4, 10.5, 6, 3);

      const cactusGrad = ctx.createLinearGradient(-14, -42, 14, 10);
      cactusGrad.addColorStop(0, '#4ade80');
      cactusGrad.addColorStop(0.45, '#16a34a');
      cactusGrad.addColorStop(1, '#14532d');
      ctx.fillStyle = cactusGrad;

      // Left arm
      roundPath(ctx, -19, -24, 8, 17, 4);
      ctx.fill();
      roundPath(ctx, -19, -12, 15, 7, 3);
      ctx.fill();
      // Right arm
      roundPath(ctx, 11, -29, 8, 19, 4);
      ctx.fill();
      roundPath(ctx, 4, -16, 15, 7, 3);
      ctx.fill();
      // Main tall trunk
      roundPath(ctx, -7.5, -44, 15, 55, 7);
      ctx.fill();

      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.2;
      roundPath(ctx, -7.5, -44, 15, 55, 7);
      ctx.stroke();

      // Inner vertical ribs + bright cream thorns so silhouette reads immediately
      ctx.strokeStyle = 'rgba(187, 247, 208, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-2.5, -38);
      ctx.lineTo(-2.5, 8);
      ctx.moveTo(2.5, -38);
      ctx.lineTo(2.5, 8);
      ctx.stroke();

      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      // Left/right trunk & arm spines
      for (const sy of [-37, -28, -19, -8, 1]) {
        ctx.moveTo(-7.5, sy);
        ctx.lineTo(-12, sy - 2);
        ctx.moveTo(7.5, sy);
        ctx.lineTo(12, sy - 2);
      }
      ctx.moveTo(-19, -21);
      ctx.lineTo(-23.5, -23);
      ctx.moveTo(19, -26);
      ctx.lineTo(23.5, -28);
      ctx.stroke();
    } else {
      // Wide jagged dark-sandstone boulder cluster + black/yellow chevron hazard beam (never orange/red can look)
      const rockGrad = ctx.createLinearGradient(-22, -26, 20, 14);
      rockGrad.addColorStop(0, '#d6b27c');
      rockGrad.addColorStop(0.55, '#78553a');
      rockGrad.addColorStop(1, '#3b2718');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.moveTo(-24, 14);
      ctx.lineTo(-20, -10);
      ctx.lineTo(-9, -25);
      ctx.lineTo(2, -16);
      ctx.lineTo(12, -23);
      ctx.lineTo(23, -6);
      ctx.lineTo(24, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Craggy highlight ridge
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15, -6);
      ctx.lineTo(-9, -22);
      ctx.lineTo(-1, -10);
      ctx.stroke();

      // Bold black & yellow diagonal chevron hazard beam across base
      ctx.fillStyle = '#0f172a';
      roundPath(ctx, -20, 5, 40, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      for (let sx = -16; sx <= 10; sx += 11) {
        ctx.beginPath();
        ctx.moveTo(sx, 12.5);
        ctx.lineTo(sx + 4.5, 5.5);
        ctx.lineTo(sx + 9, 5.5);
        ctx.lineTo(sx + 4.5, 12.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      roundPath(ctx, -20, 5, 40, 8, 2);
      ctx.stroke();
    }
  } else if (variant % 2 === 1) {
    // Fallen heavy timber log hazard with yellow caution bands
    ctx.fillStyle = '#78350f';
    roundPath(ctx, -22, -4, 44, 16, 6);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.ellipse(-20, 4, 5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.fillRect(-9, -4, 5, 16);
    ctx.fillRect(7, -4, 5, 16);
  } else {
    // Multi-tiered evergreen pine hazard silhouette with strong outline
    ctx.fillStyle = '#5c3a21';
    roundPath(ctx, -5, 3, 10, 13, 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const tier = (yBase: number, halfW: number, h: number, topCol: string, botCol: string) => {
      const g = ctx.createLinearGradient(0, yBase - h, 0, yBase);
      g.addColorStop(0, topCol);
      g.addColorStop(1, botCol);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-halfW, yBase);
      ctx.lineTo(0, yBase - h);
      ctx.lineTo(halfW, yBase);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2.1;
      ctx.stroke();
    };
    tier(6, 21, 20, '#22c55e', '#14532d');
    tier(-8, 17, 19, '#4ade80', '#15803d');
    tier(-22, 12, 16, '#86efac', '#16a34a');
  }

  ctx.restore();
}

/**
 * Metallic Racing Fuel Canister (Persistent Per-Car World Object).
 */
export function drawStylizedFuelPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1,
  alreadyCollectedByPlayer: boolean = false
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const bounce = Math.sin(Date.now() * 0.007) * 3 * scale;
  ctx.translate(x, y + bounce);
  ctx.scale(scale, scale);

  if (alreadyCollectedByPlayer) {
    ctx.globalAlpha = 0.36;
  }

  if (!alreadyCollectedByPlayer) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    glow.addColorStop(0, 'rgba(239, 68, 68, 0.52)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 16 - bounce / scale, 16, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!alreadyCollectedByPlayer) {
    ctx.strokeStyle = 'rgba(252, 165, 165, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Yellow fuel spout + handle
  ctx.fillStyle = '#facc15';
  roundPath(ctx, -11, -19.5, 6.5, 7.5, 2);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#991b1b';
  roundPath(ctx, -2, -18, 12, 5, 2);
  ctx.fill();

  // Heavy ribbed crimson canister body
  const bodyGrad = ctx.createLinearGradient(-13, -13, 13, 14);
  bodyGrad.addColorStop(0, '#fca5a5');
  bodyGrad.addColorStop(0.28, '#ef4444');
  bodyGrad.addColorStop(0.7, '#dc2626');
  bodyGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = bodyGrad;
  roundPath(ctx, -13, -13, 26, 27, 5);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // X rib indentation on canister
  ctx.strokeStyle = 'rgba(127, 29, 29, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.lineTo(9, 10);
  ctx.moveTo(9, -8);
  ctx.lineTo(-9, 10);
  ctx.stroke();

  // High-contrast flame badge
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, 1, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(0, -4.2);
  ctx.quadraticCurveTo(4.2, 1, 0, 5.2);
  ctx.quadraticCurveTo(-4.2, 1, 0, -4.2);
  ctx.fill();

  ctx.restore();
}

/**
 * Electric Cyan/Gold Turbo Booster Pod (Shared Global World Pickup — dynamically respawns ahead).
 */
export function drawStylizedTurboPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const hover = Math.sin(Date.now() * 0.009) * 3.5 * scale;
  ctx.translate(x, y + hover);
  ctx.scale(scale, scale);

  const aura = ctx.createRadialGradient(0, 0, 5, 0, 0, 31);
  aura.addColorStop(0, 'rgba(34, 211, 238, 0.68)');
  aura.addColorStop(0.65, 'rgba(14, 165, 233, 0.24)');
  aura.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 31, 0, Math.PI * 2);
  ctx.fill();

  // Crisp cyan target ring on asphalt for high-speed distance readability
  ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 17 - hover / scale, 18, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Side aero stabilizer fins
  ctx.fillStyle = '#0369a1';
  roundPath(ctx, -21, -7, 8, 14, 3);
  ctx.fill();
  roundPath(ctx, 13, -7, 8, 14, 3);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Glowing Nitro/Turbo pressurized core
  const capGrad = ctx.createLinearGradient(-13, -18, 13, 18);
  capGrad.addColorStop(0, '#ecfeff');
  capGrad.addColorStop(0.32, '#22d3ee');
  capGrad.addColorStop(0.7, '#0284c7');
  capGrad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = capGrad;
  roundPath(ctx, -13, -18, 26, 36, 10);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Metallic top & bottom pressure collars
  ctx.fillStyle = '#e2e8f0';
  roundPath(ctx, -9, -18, 18, 4.5, 2);
  ctx.fill();
  roundPath(ctx, -9, 13.5, 18, 4.5, 2);
  ctx.fill();

  // Bold Golden Lightning Emblem
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(2.5, -11.5);
  ctx.lineTo(-6.5, 1);
  ctx.lineTo(0, 1);
  ctx.lineTo(-2.5, 11.5);
  ctx.lineTo(6.5, -1);
  ctx.lineTo(0, -1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

/**
 * Brushed 3D Gold Coin Collectible.
 */
export function drawStylizedCoinPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1,
  phaseOffset: number = 0
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const time = Date.now() * 0.006 + phaseOffset;
  const spin = Math.max(0.32, Math.abs(Math.cos(time)));
  const hover = Math.sin(time * 1.4) * 2.5 * scale;

  ctx.translate(x, y + hover);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 14 - hover / scale, 11 * spin, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(spin, 1);

  const goldGrad = ctx.createRadialGradient(-3, -4, 2, 0, 0, 13);
  goldGrad.addColorStop(0, '#fef9c3');
  goldGrad.addColorStop(0.45, '#facc15');
  goldGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#92400e';
  roundPath(ctx, -2, -5, 4, 10, 1.5);
  ctx.fill();

  ctx.restore();
}

/**
 * High-Visibility Sharp Corner Chevron Barrier Signboard.
 */
export function drawCornerChevronSign(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 'left' | 'right',
  scale: number = 1
) {
  if (scale <= 0.05) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#334155';
  ctx.fillRect(-16, 4, 4, 18);
  ctx.fillRect(12, 4, 4, 18);

  ctx.fillStyle = '#09090b';
  roundPath(ctx, -24, -18, 48, 24, 4);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();

  const pulse = 0.72 + Math.sin(Date.now() * 0.012) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const sign = dir === 'right' ? 1 : -1;
  [-9, 3].forEach((ox) => {
    ctx.beginPath();
    ctx.moveTo(ox - sign * 5, -13);
    ctx.lineTo(ox + sign * 4, -6);
    ctx.lineTo(ox - sign * 5, 1);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  ctx.restore();
}

export function drawImpactBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  effect: ImpactEffect,
  scale: number = 1
) {
  const progress = 1 - effect.timer / effect.maxTimer;
  const radius = (8 + progress * 26) * scale;
  const alpha = Math.max(0, effect.timer / effect.maxTimer);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 + progress * 0.45;
    const sx = Math.cos(angle) * radius;
    const sy = Math.sin(angle) * radius;
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f97316';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  if (progress < 0.4) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawExhaustParticle(
  ctx: CanvasRenderingContext2D,
  p: { x: number; y: number; size: number; alpha: number; isFlame: boolean; color: string }
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, Math.max(1, p.size * 0.6), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCoinPopup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  popup: { timer: number; maxTimer: number; text: string },
  scale: number = 1
) {
  const progress = 1 - popup.timer / Math.max(0.01, popup.maxTimer);
  const alpha = Math.max(0, 1 - Math.pow(progress, 1.5));
  const riseY = -progress * 38 * scale;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + riseY);
  ctx.font = `800 ${Math.max(13, Math.floor(16 * scale))}px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4;
  ctx.strokeText(popup.text, 0, 0);
  ctx.fillStyle = '#fde047';
  ctx.fillText(popup.text, 0, 0);
  ctx.restore();
}

export function drawFinishArch(
  ctx: CanvasRenderingContext2D,
  roadLeft: number,
  roadRight: number,
  y: number,
  _width: number,
  scale: number = 1
) {
  ctx.save();
  const roadWidth = roadRight - roadLeft;
  const checkerSize = Math.max(6, Math.floor(14 * scale));
  const numCols = Math.ceil(roadWidth / checkerSize);
  const numRows = 3;

  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < numCols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(
        roadLeft + c * checkerSize,
        y + r * checkerSize,
        checkerSize,
        checkerSize
      );
    }
  }

  const archHeight = Math.floor(48 * scale);
  const pillarW = Math.max(6, Math.floor(16 * scale));
  const archTop = y - archHeight;

  ctx.fillStyle = '#1e293b';
  roundPath(ctx, roadLeft - pillarW, archTop, pillarW, archHeight + Math.floor(28 * scale), 4);
  ctx.fill();
  roundPath(ctx, roadRight, archTop, pillarW, archHeight + Math.floor(28 * scale), 4);
  ctx.fill();

  const headerGrad = ctx.createLinearGradient(0, archTop, 0, archTop + Math.floor(26 * scale));
  headerGrad.addColorStop(0, '#0f172a');
  headerGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = headerGrad;
  roundPath(
    ctx,
    roadLeft - pillarW,
    archTop,
    roadWidth + pillarW * 2,
    Math.max(12, Math.floor(26 * scale)),
    6
  );
  ctx.fill();

  if (scale > 0.35) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = `800 ${Math.max(10, Math.floor(13 * scale))}px "Cairo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏁 خط النهاية 🏁', roadLeft + roadWidth / 2, archTop + Math.floor(14 * scale));
  }
  ctx.restore();
}

export function drawCarNameplate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  name: string,
  accentHex: string,
  isLocal: boolean,
  scale: number = 1
) {
  if (!name || scale <= 0.28) return;
  const cleanName = name.length > 14 ? `${name.slice(0, 13)}…` : name;
  const fontSize = Math.max(9, Math.min(12, Math.round(11 * scale)));

  ctx.save();
  ctx.font = `800 ${fontSize}px "Cairo", sans-serif`;
  const textW = ctx.measureText(cleanName).width;
  const padX = 7;
  const dotR = 3;
  const boxW = Math.ceil(textW + padX * 2 + dotR * 2 + 5);
  const boxH = Math.ceil(fontSize + 7);
  const bx = Math.round(x - boxW / 2);
  const by = Math.round(y - boxH);

  ctx.fillStyle = isLocal ? 'rgba(15, 23, 42, 0.88)' : 'rgba(8, 10, 15, 0.78)';
  roundPath(ctx, bx, by, boxW, boxH, 6);
  ctx.fill();

  ctx.strokeStyle = isLocal ? '#f5b700' : accentHex || 'rgba(255,255,255,0.28)';
  ctx.lineWidth = isLocal ? 1.5 : 1.1;
  ctx.stroke();

  // Team / Racer Color Indicator Dot
  ctx.fillStyle = accentHex || '#38bdf8';
  ctx.beginPath();
  ctx.arc(bx + padX + dotR, by + boxH / 2, dotR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLocal ? '#fef08a' : '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(cleanName, bx + padX + dotR * 2 + 4, by + boxH / 2 + 0.5);
  ctx.restore();
}

export function drawWorldStartLineAndGrid(
  ctx: CanvasRenderingContext2D,
  worldToScreen: (wx: number, wy: number) => { x: number; y: number },
  getWorldPoint: (distance: number, xNorm: number) => { x: number; y: number; heading: number },
  startLineDist: number,
  rowsDist: readonly number[],
  colsXNorm: readonly number[],
  camHeading: number,
  pxPerMeter: number,
  getScaleAt?: (dist: number) => number
) {
  ctx.save();
  const slScale = getScaleAt ? getScaleAt(startLineDist) : 1;
  // Crisp White Start Line Bar across full width of the 28.4m asphalt
  const slLeftWp = getWorldPoint(startLineDist, -0.98);
  const slRightWp = getWorldPoint(startLineDist, 0.98);
  const slLeft = worldToScreen(slLeftWp.x, slLeftWp.y);
  const slRight = worldToScreen(slRightWp.x, slRightWp.y);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = Math.max(3, pxPerMeter * 0.48 * slScale);
  ctx.beginPath();
  ctx.moveTo(slLeft.x, slLeft.y);
  ctx.lineTo(slRight.x, slRight.y);
  ctx.stroke();

  // Checkered Start Marker Accent just before the bar
  const midWp = getWorldPoint(startLineDist + 1.5, 0);
  const midSp = worldToScreen(midWp.x, midWp.y);
  ctx.save();
  ctx.translate(midSp.x, midSp.y);
  ctx.rotate(midWp.heading - camHeading);
  ctx.scale(slScale, slScale);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
  ctx.font = `800 ${Math.max(10, Math.round(pxPerMeter * 0.95))}px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('START', 0, -4);
  ctx.restore();

  // All 12 Starting Grid Slots aligned 1:1 with exact GRID_ROWS_DIST & GRID_COLS_XNORM world coordinates
  const boxW = Math.max(30, pxPerMeter * 3.8);
  const boxH = Math.max(44, pxPerMeter * 6.0);
  let slotNum = 1;

  rowsDist.forEach((rowDist) => {
    const rowScale = getScaleAt ? getScaleAt(rowDist) : 1;
    colsXNorm.forEach((xNorm) => {
      const wp = getWorldPoint(rowDist, xNorm);
      const sp = worldToScreen(wp.x, wp.y);

      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(wp.heading - camHeading);
      ctx.scale(rowScale, rowScale);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.lineWidth = 2;
      roundPath(ctx, -boxW / 2, -boxH * 0.48, boxW, boxH, 5);
      ctx.stroke();

      // Open back of F1/Motorsport starting box + crisp slot number
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.font = `700 ${Math.max(10, Math.round(pxPerMeter * 0.88))}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${slotNum++}`, 0, boxH * 0.45);
      ctx.restore();
    });
  });

  ctx.restore();
}

export function drawStartLine(
  ctx: CanvasRenderingContext2D,
  roadLeft: number,
  roadRight: number,
  y: number,
  roadWidth: number
) {
  ctx.save();
  const stripY = y - 165;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(roadLeft, stripY, roadRight - roadLeft, 6);

  const cols = [-0.66, -0.22, 0.22, 0.66];
  const rows = [0, 81, 162];
  const roadCenter = (roadLeft + roadRight) / 2;

  let slotNum = 1;
  rows.forEach((rowOff) => {
    cols.forEach((xNorm) => {
      const cx = roadCenter + xNorm * (roadWidth * 0.46);
      const cy = y - 162 + rowOff;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 2;
      roundPath(ctx, cx - 18, cy - 26, 36, 46, 5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${slotNum++}`, cx, cy + 16);
    });
  });

  ctx.restore();
}

/**
 * Distinct Military Olive/Brass Ammo Canister Pickup (distinct silhouette & color vs Fuel & Turbo).
 */
export function drawStylizedAmmoPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const hover = Math.sin(Date.now() * 0.008) * 3 * scale;
  ctx.translate(x, y + hover);
  ctx.scale(scale, scale);

  // Amber/lime halo
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
  aura.addColorStop(0, 'rgba(132, 204, 22, 0.56)');
  aura.addColorStop(1, 'rgba(132, 204, 22, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  // Ground ring
  ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 17 - hover / scale, 18, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a3e635';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Tactical Ammo Crate Body
  const crateGrad = ctx.createLinearGradient(-15, -13, 15, 13);
  crateGrad.addColorStop(0, '#65a30d');
  crateGrad.addColorStop(0.5, '#3f6212');
  crateGrad.addColorStop(1, '#1a2e05');
  ctx.fillStyle = crateGrad;
  roundPath(ctx, -15, -13, 30, 25, 4);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Lid latch & top band
  ctx.fillStyle = '#a3e635';
  roundPath(ctx, -16, -15, 32, 5.5, 2);
  ctx.fill();
  ctx.stroke();

  // 3 Brass Cartridge Silhouettes
  for (const bx of [-7, 0, 7]) {
    ctx.fillStyle = '#facc15';
    roundPath(ctx, bx - 2.2, -5.5, 4.4, 12, 1.5);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(bx - 2.2, -5.5);
    ctx.lineTo(bx, -9.5);
    ctx.lineTo(bx + 2.2, -5.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Rare Sapphire-Cyan Hexagonal Protection Shield Pickup.
 */
export function drawStylizedShieldPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const hover = Math.sin(Date.now() * 0.0085) * 3.5 * scale;
  ctx.translate(x, y + hover);
  ctx.scale(scale, scale);

  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
  aura.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
  aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 18 - hover / scale, 18, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Shield crest silhouette
  const sg = ctx.createLinearGradient(0, -17, 0, 15);
  sg.addColorStop(0, '#e0f2fe');
  sg.addColorStop(0.35, '#0ea5e9');
  sg.addColorStop(1, '#0369a1');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(14, -11);
  ctx.lineTo(12, 3);
  ctx.quadraticCurveTo(0, 15, 0, 16);
  ctx.quadraticCurveTo(0, 15, -12, 3);
  ctx.lineTo(-14, -11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Inner protective chevron
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.lineTo(0, 4);
  ctx.lineTo(7, -6);
  ctx.stroke();

  ctx.restore();
}

/**
 * Very Rare Violet-Cyan Electric Shield Pickup with Orbiting Sparks.
 */
export function drawStylizedElectricShieldPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number = 1
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const now = Date.now();
  const hover = Math.sin(now * 0.01) * 4 * scale;
  ctx.translate(x, y + hover);
  ctx.scale(scale, scale);

  const aura = ctx.createRadialGradient(0, 0, 5, 0, 0, 34);
  aura.addColorStop(0, 'rgba(192, 132, 252, 0.78)');
  aura.addColorStop(0.55, 'rgba(124, 58, 237, 0.3)');
  aura.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(2, 6, 23, 0.54)';
  ctx.beginPath();
  ctx.ellipse(0, 18 - hover / scale, 19, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Octagonal Tesla Shield Core
  const eg = ctx.createRadialGradient(-3, -4, 2, 0, 0, 16);
  eg.addColorStop(0, '#f5f3ff');
  eg.addColorStop(0.4, '#a855f7');
  eg.addColorStop(1, '#4c1d95');
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Crisp lightning bolt
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(3, -10);
  ctx.lineTo(-5.5, 0.5);
  ctx.lineTo(0, 0.5);
  ctx.lineTo(-3, 10);
  ctx.lineTo(5.5, -0.5);
  ctx.lineTo(0, -0.5);
  ctx.closePath();
  ctx.fill();

  // Crackling orbiting arcs
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 1.6;
  const ang = now * 0.014;
  for (let i = 0; i < 3; i++) {
    const a = ang + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, 19.5, a, a + 0.7);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Compact crisp HP indicator on damaged destructible obstacles & armored mark on indestructible ones.
 */
export function drawDestructibleHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  hp: number,
  maxHp: number,
  destructible: boolean
) {
  if (scale <= 0.14) return;
  if (!destructible) {
    // Small steel armor diamond badge above indestructible hazard
    ctx.save();
    ctx.translate(x, y - 34 * scale);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (hp >= maxHp || hp <= 0) return;
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const w = 34 * scale;
  const h = Math.max(3.5, 4.8 * scale);

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(x - w / 2 - 1, y - 38 * scale - 1, w + 2, h + 2);
  ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(x - w / 2, y - 38 * scale, w * ratio, h);
  ctx.restore();
}

/**
 * Dynamic Environmental Hazards Renderer (Lasers, Moving Blockers, 3s Ground Spikes, Rotating Barriers).
 */
export function drawTrackHazard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  hazard: TrackHazard,
  runtime: {
    activeXNorm: number;
    halfWidthNorm: number;
    isDangerous: boolean;
    phase: 'IDLE' | 'WARNING' | 'ACTIVE' | 'RETRACT';
    progress: number;
  },
  roadHalfWidthPx: number
) {
  if (scale <= 0.05) return;
  ctx.save();
  ctx.imageSmoothingEnabled = true;

  const spanPx = runtime.halfWidthNorm * roadHalfWidthPx * scale;

  switch (hazard.kind) {
    case 'ground_spikes': {
      ctx.translate(x, y);
      const plateW = spanPx * 2;
      const plateH = 18 * scale;
      ctx.fillStyle = '#0f172a';
      roundPath(ctx, -plateW / 2, -plateH / 2, plateW, plateH, 3);
      ctx.fill();
      ctx.strokeStyle =
        runtime.phase === 'ACTIVE'
          ? '#ef4444'
          : runtime.phase === 'WARNING'
          ? '#f59e0b'
          : '#334155';
      ctx.lineWidth = Math.max(1.2, 2 * scale);
      ctx.stroke();

      if (runtime.phase === 'WARNING') {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.fillRect(-plateW / 2 + 2, -plateH / 2 + 2, plateW - 4, plateH - 4);
      } else if (runtime.phase === 'ACTIVE') {
        const spikeCount = 5;
        const step = plateW / spikeCount;
        for (let i = 0; i < spikeCount; i++) {
          const sx = -plateW / 2 + step * (i + 0.5);
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(sx - step * 0.34, 4 * scale);
          ctx.lineTo(sx, -22 * scale);
          ctx.lineTo(sx + step * 0.34, 4 * scale);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = Math.max(1, 1.5 * scale);
          ctx.stroke();
        }
      }
      break;
    }

    case 'moving_blocker': {
      ctx.translate(x, y);
      const bw = spanPx * 2;
      const bh = 20 * scale;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 10 * scale, bw * 0.55, 6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      roundPath(ctx, -bw / 2, -bh / 2, bw, bh, 4);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      for (let i = -bw * 0.42; i < bw * 0.36; i += Math.max(8, bw * 0.25)) {
        ctx.fillRect(i, -bh / 2 + 2, Math.max(4, bw * 0.12), bh - 4);
      }
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(1.4, 2 * scale);
      roundPath(ctx, -bw / 2, -bh / 2, bw, bh, 4);
      ctx.stroke();
      break;
    }

    case 'laser_emitter': {
      ctx.translate(x, y);
      const bw = spanPx * 2;
      const podX = hazard.side === 'right' ? bw / 2 : -bw / 2;
      ctx.fillStyle = '#1e293b';
      roundPath(ctx, podX - 8 * scale, -14 * scale, 16 * scale, 22 * scale, 3);
      ctx.fill();
      ctx.fillStyle = runtime.phase === 'ACTIVE' ? '#f43f5e' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(podX, -5 * scale, 4.5 * scale, 0, Math.PI * 2);
      ctx.fill();

      if (runtime.phase === 'WARNING') {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.setLineDash([6 * scale, 5 * scale]);
        ctx.lineWidth = Math.max(1.5, 2.2 * scale);
        ctx.beginPath();
        ctx.moveTo(-bw / 2, -4 * scale);
        ctx.lineTo(bw / 2, -4 * scale);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (runtime.phase === 'ACTIVE') {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
        ctx.lineWidth = Math.max(7, 13 * scale);
        ctx.beginPath();
        ctx.moveTo(-bw / 2, -4 * scale);
        ctx.lineTo(bw / 2, -4 * scale);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2.5, 4.5 * scale);
        ctx.beginPath();
        ctx.moveTo(-bw / 2, -4 * scale);
        ctx.lineTo(bw / 2, -4 * scale);
        ctx.stroke();
      }
      break;
    }

    case 'rotating_barrier': {
      ctx.translate(x, y);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 8 * scale, 0, Math.PI * 2);
      ctx.fill();
      const armW = Math.max(10 * scale, spanPx * 2);
      ctx.fillStyle = runtime.isDangerous ? '#ef4444' : '#64748b';
      roundPath(ctx, -armW / 2, -4.5 * scale, armW, 9 * scale, 3);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-armW * 0.35, -3 * scale, armW * 0.2, 6 * scale);
      ctx.fillRect(armW * 0.15, -3 * scale, armW * 0.2, 6 * scale);
      break;
    }
  }

  ctx.restore();
}

/**
 * Distinct Projectile Styles for All 12 Vehicle Weapons (Bullets, Lasers, Plasma, Energy, Rail, Homing Missiles, Heavy Rockets).
 */
export function drawProjectileSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  proj: Projectile
) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  switch (proj.kind) {
    case 'bullet': {
      ctx.fillStyle = proj.colorHex;
      roundPath(ctx, -2.5, -10, 5, 16, 2.5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -8, 2, 7);
      break;
    }
    case 'laser_blue':
    case 'laser_red': {
      ctx.shadowColor = proj.glowHex;
      ctx.shadowBlur = 10;
      ctx.fillStyle = proj.colorHex;
      roundPath(ctx, -3, -20, 6, 36, 3);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      roundPath(ctx, -1.2, -17, 2.4, 30, 1.2);
      ctx.fill();
      break;
    }
    case 'plasma':
    case 'energy': {
      const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, 13);
      rg.addColorStop(0, '#ffffff');
      rg.addColorStop(0.45, proj.colorHex);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rail': {
      ctx.strokeStyle = proj.glowHex;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(-3, 5);
      ctx.lineTo(3, -7);
      ctx.lineTo(0, -24);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
    }
    case 'missile':
    case 'rocket': {
      const isHeavy = proj.kind === 'rocket';
      const w = isHeavy ? 8 : 6;
      const h = isHeavy ? 24 : 20;
      // Exhaust flame
      ctx.fillStyle = proj.glowHex;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, h * 0.45);
      ctx.lineTo(0, h * 0.45 + 14);
      ctx.lineTo(w * 0.5, h * 0.45);
      ctx.closePath();
      ctx.fill();

      // Warhead fuselage
      ctx.fillStyle = '#e2e8f0';
      roundPath(ctx, -w / 2, -h / 2, w, h, 3);
      ctx.fill();
      ctx.fillStyle = proj.colorHex;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2 + 5);
      ctx.lineTo(0, -h / 2 - 5);
      ctx.lineTo(w / 2, -h / 2 + 5);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

