import type { Car } from '../types';
import { getVehicleById } from './vehicles';

const INK = '#12062e';

function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

function poly(ctx: CanvasRenderingContext2D, pts: number[][], r = 0) {
  ctx.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k1 = Math.min(r, d1 / 2) / d1, k2 = Math.min(r, d2 / 2) / d2;
    const a = [p1[0] + (p0[0] - p1[0]) * k1, p1[1] + (p0[1] - p1[1]) * k1];
    const b = [p1[0] + (p2[0] - p1[0]) * k2, p1[1] + (p2[1] - p1[1]) * k2];
    if (i === 0) ctx.moveTo(a[0], a[1]); else ctx.lineTo(a[0], a[1]);
    ctx.quadraticCurveTo(p1[0], p1[1], b[0], b[1]);
  }
  ctx.closePath();
}

function inked(ctx: CanvasRenderingContext2D, pts: number[][], fill: string | CanvasGradient, r = 4, lw = 3.5) {
  poly(ctx, pts, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function vgrad(ctx: CanvasRenderingContext2D, y0: number, y1: number, a: string, b: string) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

/**
 * "Toon Racer" rear view: thick ink outline, flat cel-shaded panels, glowing light bars.
 * Origin = ground contact, bottom centre. Car grows upward (negative y).
 */
export function drawToonCarRear(
  ctx: CanvasRenderingContext2D,
  car: Car,
  x: number,
  y: number,
  scale: number
) {
  if (car.isBlinking && Math.floor(car.blinkTimer * 12) % 2 === 0) return;
  if (scale <= 0.04) return;
  const base = getVehicleById(car.vehicleId);
  const spec = car.teamColorHex
    ? { ...base, primaryHex: car.teamColorHex, secondaryHex: car.teamSecondaryHex || base.secondaryHex, lightHex: car.teamLightHex || base.lightHex }
    : base;
  const arch = spec.bodyArchetype;
  const open = arch === 'formula_open';
  const proto = arch === 'apex_proto';
  const low = arch === 'hyper_wedge' || arch === 'stealth_blade' || arch === 'exotic_mid' || proto;
  const wide = arch === 'gt3_widebody' || arch === 'muscle_aero' || arch === 'gt_endurance';
  const tall = arch === 'sport_hatch' || arch === 'street_coupe';

  const P = spec.primaryHex, S = spec.secondaryHex, L = spec.lightHex, A = spec.accentHex || '#ffd23f';
  const W = 88 * spec.bodyWidthFactor * (wide ? 1.06 : 1);
  const hw = W / 2;
  const bodyH = low ? 24 : 30;
  const cabH = open ? 0 : low ? 14 : tall ? 24 : 19;

  ctx.save();
  const shake = car.impactTimer > 0 ? Math.sin(car.impactTimer * 65) * 4 * scale : 0;
  ctx.translate(x + shake, y + car.engineVibe * scale);
  ctx.scale(scale, scale);

  // hard contact shadow
  ctx.fillStyle = 'rgba(10,2,30,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 1, hw + 8, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // neon underglow
  if (scale > 0.14) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ug = ctx.createRadialGradient(0, 0, 4, 0, 0, hw + 30);
    ug.addColorStop(0, L + '88');
    ug.addColorStop(1, P + '00');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.ellipse(0, 2, hw + 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // wheels
  const tw = open ? 20 : wide ? 19 : 16, th = open ? 30 : 26;
  const wheel = (cx: number) => {
    inked(ctx, [[cx - tw / 2, -th], [cx + tw / 2, -th], [cx + tw / 2, 0], [cx - tw / 2, 0]], '#1c1233', 4, 3.5);
    ctx.fillStyle = '#3b2a63';
    ctx.fillRect(cx - tw / 2 + 3, -th + 4, 3, th - 8);
    ctx.fillStyle = A;
    ctx.fillRect(cx - 2, -th + 8, 4, th - 16);
  };
  const wx = hw - tw / 2 + (open ? 6 : 1);
  wheel(-wx);
  wheel(wx);

  if (open) {
    // formula: narrow tub, big rear wing
    inked(ctx, [[-17, -8], [17, -8], [13, -44], [-13, -44]], vgrad(ctx, -44, -8, shade(P, 0.25), P), 5);
    inked(ctx, [[-28, -14], [28, -14], [24, -26], [-24, -26]], vgrad(ctx, -26, -14, shade(S, 0.2), S), 4);
    inked(ctx, [[-6, -44], [6, -44], [5, -58], [-5, -58]], '#1c1233', 3);
    ctx.fillStyle = A;
    ctx.fillRect(-4, -54, 8, 6);
    // wing
    inked(ctx, [[-hw - 4, -74], [hw + 4, -74], [hw + 4, -62], [-hw - 4, -62]], vgrad(ctx, -74, -62, A, shade(A, -0.25)), 3);
    ctx.fillStyle = INK;
    ctx.fillRect(-3, -62, 6, 20);
    ctx.fillStyle = L;
    ctx.shadowColor = L; ctx.shadowBlur = 10;
    ctx.fillRect(-9, -22, 18, 5);
    ctx.shadowBlur = 0;
    ctx.restore();
    return;
  }

  // lower body (bumper + diffuser)
  const bh = bodyH;
  inked(
    ctx,
    [[-hw, -8], [hw, -8], [hw - 2, -bh - 6], [hw - 10, -bh - 12], [-hw + 10, -bh - 12], [-hw + 2, -bh - 6]],
    vgrad(ctx, -bh - 12, -8, shade(P, 0.28), P),
    7
  );
  // darker lower skirt
  ctx.save();
  poly(ctx, [[-hw, -8], [hw, -8], [hw - 1, -bh * 0.38], [-hw + 1, -bh * 0.38]], 3);
  ctx.clip();
  ctx.fillStyle = shade(P, -0.38);
  ctx.fillRect(-hw, -bh * 0.5, W, bh);
  ctx.restore();
  poly(ctx, [[-hw, -8], [hw, -8], [hw - 2, -bh - 6], [hw - 10, -bh - 12], [-hw + 10, -bh - 12], [-hw + 2, -bh - 6]], 7);
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();

  // diffuser
  inked(ctx, [[-hw * 0.6, -8], [hw * 0.6, -8], [hw * 0.5, -2], [-hw * 0.5, -2]], '#1c1233', 3, 3);
  ctx.fillStyle = '#4b3a7a';
  for (let i = -2; i <= 2; i++) ctx.fillRect(i * 9 - 1, -7, 2, 5);

  // exhausts
  ctx.fillStyle = '#e5e7ff';
  const ex = spec.exhaustStyle === 'quad' ? [-26, -16, 16, 26] : spec.exhaustStyle === 'central' ? [0] : [-20, 20];
  ex.forEach((e) => {
    ctx.beginPath(); ctx.arc(e, -11, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.arc(e, -11, 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e5e7ff';
  });

  // racing stripe
  ctx.fillStyle = A;
  ctx.fillRect(-4, -bh - 12, 8, bh - 4);
  ctx.fillStyle = INK;
  ctx.fillRect(-5, -bh - 12, 1.2, bh - 4);
  ctx.fillRect(3.8, -bh - 12, 1.2, bh - 4);

  // tail light bars (glow)
  const ly = -bh + 2;
  ctx.save();
  ctx.shadowColor = L; ctx.shadowBlur = 14;
  ctx.fillStyle = L;
  const lw = hw * 0.42;
  inked(ctx, [[-hw + 5, ly - 7], [-hw + 5 + lw, ly - 7], [-hw + 5 + lw - 3, ly + 2], [-hw + 7, ly + 2]], L, 3, 2.5);
  inked(ctx, [[hw - 5, ly - 7], [hw - 5 - lw, ly - 7], [hw - 5 - lw + 3, ly + 2], [hw - 7, ly + 2]], L, 3, 2.5);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(-hw + 9, ly - 5, lw - 10, 1.8);
  ctx.fillRect(hw - 9 - (lw - 10), ly - 5, lw - 10, 1.8);

  // cabin / canopy
  const cy0 = -bh - 12;
  const cw = hw * (low ? 0.72 : 0.62);
  inked(ctx, [[-cw, cy0], [cw, cy0], [cw - 9, cy0 - cabH], [-cw + 9, cy0 - cabH]], vgrad(ctx, cy0 - cabH, cy0, shade(S, 0.1), shade(S, -0.15)), 5);
  // glass
  poly(ctx, [[-cw + 5, cy0 - 3], [cw - 5, cy0 - 3], [cw - 11, cy0 - cabH + 3], [-cw + 11, cy0 - cabH + 3]], 3);
  ctx.fillStyle = vgrad(ctx, cy0 - cabH, cy0, '#7fe9ff', '#2a2f8f');
  ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  poly(ctx, [[-cw + 8, cy0 - 4], [-cw + 20, cy0 - 4], [-cw + 20 + 6, cy0 - cabH + 4], [-cw + 14, cy0 - cabH + 4]], 1);
  ctx.fill();

  // spoiler
  if (!low || wide || proto) {
    const sy = cy0 - cabH - 4;
    const sw = hw * (wide ? 1.04 : 0.9);
    ctx.fillStyle = INK;
    ctx.fillRect(-sw * 0.62, sy, 5, 11);
    ctx.fillRect(sw * 0.62 - 5, sy, 5, 11);
    inked(ctx, [[-sw, sy - 9], [sw, sy - 9], [sw - 3, sy + 2], [-sw + 3, sy + 2]], vgrad(ctx, sy - 9, sy + 2, shade(A, 0.1), shade(A, -0.2)), 3, 3);
    ctx.fillStyle = INK;
    ctx.fillRect(-sw, sy - 11, 4, 12);
    ctx.fillRect(sw - 4, sy - 11, 4, 12);
  }
  if (proto) {
    inked(ctx, [[-3, cy0 - cabH + 2], [3, cy0 - cabH + 2], [1, cy0 - cabH - 22], [-1, cy0 - cabH - 22]], vgrad(ctx, cy0 - cabH - 22, cy0 - cabH, P, shade(P, -0.3)), 1.5, 3);
  }

  // top glint on body
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(-hw + 12, -bh - 9, W - 24, 2.4);

  ctx.restore();
}

/** Toon top-down car (nose up). Same footprint as the legacy sprite: half width ~19, half length ~39. */
export function drawToonCarTopDown(
  ctx: CanvasRenderingContext2D,
  car: any,
  x: number,
  y: number,
  scale = 1,
  isBraking = false
) {
  if (car.isBlinking && Math.floor(car.blinkTimer * 12) % 2 === 0) return;
  const base = getVehicleById(car.vehicleId);
  const spec = car.teamColorHex
    ? { ...base, primaryHex: car.teamColorHex, secondaryHex: car.teamSecondaryHex || base.secondaryHex, lightHex: car.teamLightHex || base.lightHex }
    : base;
  const arch = spec.bodyArchetype;
  const open = arch === 'formula_open';
  const P = spec.primaryHex, S = spec.secondaryHex, L = spec.lightHex, A = spec.accentHex || '#ffd23f';
  const hw = 19 * spec.bodyWidthFactor;
  const hl = 39 * spec.bodyLengthFactor;

  ctx.save();
  const shakeX = car.impactTimer > 0 ? Math.sin(car.impactTimer * 65) * 3 : 0;
  ctx.translate(x + shakeX, y + (car.engineVibe || 0));
  ctx.scale(scale, scale);
  const yaw = (car.headingOffset || 0) * 0.65 + (car.leanAngle || 0) * 0.1;
  if (yaw) ctx.rotate(yaw);

  // hard shadow
  ctx.fillStyle = 'rgba(18,6,46,0.45)';
  ctx.beginPath(); ctx.ellipse(2, 4, hw + 6, hl + 3, 0, 0, Math.PI * 2); ctx.fill();

  // boost flame
  if ((car.boostTimer || 0) > 0) {
    const fl = 14 + Math.sin((car.boostTimer || 0) * 60) * 4 + (car.boostLevel || 1) * 4;
    ctx.fillStyle = '#ff8a3d';
    poly(ctx, [[-hw * 0.5, hl - 2], [hw * 0.5, hl - 2], [0, hl + fl]], 2); ctx.fill();
    ctx.fillStyle = '#ffe58a';
    poly(ctx, [[-hw * 0.25, hl - 2], [hw * 0.25, hl - 2], [0, hl + fl * 0.6]], 2); ctx.fill();
  }

  // wheels
  const wy = [-hl * 0.58, hl * 0.6];
  wy.forEach((yy) => {
    [-1, 1].forEach((sd) => {
      const ww = open ? 9 : 7;
      inked(ctx, [[sd * (hw + 1) - ww / 2, yy - 8], [sd * (hw + 1) + ww / 2, yy - 8], [sd * (hw + 1) + ww / 2, yy + 8], [sd * (hw + 1) - ww / 2, yy + 8]], '#1c1233', 2, 2.5);
    });
  });

  if (open) {
    inked(ctx, [[-hw * 0.38, -hl], [hw * 0.38, -hl], [hw * 0.46, hl * 0.7], [-hw * 0.46, hl * 0.7]], vgrad(ctx, -hl, hl, shade(P, 0.25), P), 4, 3);
    inked(ctx, [[-hw * 1.05, -hl], [hw * 1.05, -hl], [hw * 1.05, -hl + 7], [-hw * 1.05, -hl + 7]], A, 2, 3);
    inked(ctx, [[-hw * 1.0, hl * 0.82], [hw * 1.0, hl * 0.82], [hw * 1.0, hl], [-hw * 1.0, hl]], A, 2, 3);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 2, 5, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }

  // body
  inked(
    ctx,
    [[-hw * 0.78, -hl], [hw * 0.78, -hl], [hw, -hl * 0.55], [hw, hl * 0.7], [hw * 0.82, hl], [-hw * 0.82, hl], [-hw, hl * 0.7], [-hw, -hl * 0.55]],
    vgrad(ctx, -hl, hl, shade(P, 0.3), P),
    9,
    3.5
  );
  // hood highlight + stripe
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  poly(ctx, [[-hw * 0.5, -hl + 6], [hw * 0.5, -hl + 6], [hw * 0.62, -hl * 0.35], [-hw * 0.62, -hl * 0.35]], 4); ctx.fill();
  ctx.fillStyle = A; ctx.fillRect(-2.5, -hl + 2, 5, hl * 2 - 4);
  ctx.fillStyle = INK; ctx.fillRect(-3.4, -hl + 2, 1, hl * 2 - 4); ctx.fillRect(2.4, -hl + 2, 1, hl * 2 - 4);
  // cabin + glass
  inked(ctx, [[-hw * 0.7, -hl * 0.3], [hw * 0.7, -hl * 0.3], [hw * 0.66, hl * 0.42], [-hw * 0.66, hl * 0.42]], vgrad(ctx, -hl * 0.3, hl * 0.42, shade(S, 0.1), shade(S, -0.2)), 6, 3);
  poly(ctx, [[-hw * 0.56, -hl * 0.24], [hw * 0.56, -hl * 0.24], [hw * 0.5, -hl * 0.06], [-hw * 0.5, -hl * 0.06]], 3);
  ctx.fillStyle = '#7fe9ff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  poly(ctx, [[-hw * 0.5, hl * 0.26], [hw * 0.5, hl * 0.26], [hw * 0.55, hl * 0.38], [-hw * 0.55, hl * 0.38]], 3);
  ctx.fillStyle = '#2a2f8f'; ctx.fill(); ctx.stroke();
  // rear wing
  inked(ctx, [[-hw * 0.95, hl - 9], [hw * 0.95, hl - 9], [hw * 0.95, hl - 1], [-hw * 0.95, hl - 1]], A, 2, 3);
  // headlights + tail lights
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(-hw * 0.72, -hl + 1, hw * 0.4, 3.5); ctx.fillRect(hw * 0.32, -hl + 1, hw * 0.4, 3.5);
  ctx.save();
  ctx.shadowColor = isBraking ? '#ff2e2e' : L; ctx.shadowBlur = isBraking ? 14 : 8;
  ctx.fillStyle = isBraking ? '#ff3b3b' : L;
  ctx.fillRect(-hw * 0.82, hl - 4, hw * 0.55, 3.5); ctx.fillRect(hw * 0.27, hl - 4, hw * 0.55, 3.5);
  ctx.restore();

  ctx.restore();
}
