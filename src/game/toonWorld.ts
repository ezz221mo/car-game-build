import type { BiomeObstacleType, SceneryKind } from '../types';

const INK = '#12062e';

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, hi?: string) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  if (hi) { ctx.beginPath(); ctx.ellipse(x - rx * 0.3, y - ry * 0.35, rx * 0.45, ry * 0.32, -0.4, 0, Math.PI * 2); ctx.fillStyle = hi; ctx.fill(); }
}
function tri(ctx: CanvasRenderingContext2D, pts: number[][], fill: string) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach((p) => ctx.lineTo(p[0], p[1])); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
}
function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, r = 3) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
}
function shadow(ctx: CanvasRenderingContext2D, rx: number) {
  ctx.fillStyle = 'rgba(18,6,46,0.4)'; ctx.beginPath(); ctx.ellipse(0, 17, rx, 6, 0, 0, Math.PI * 2); ctx.fill();
}

function house(ctx: CanvasRenderingContext2D, wall: string, roof: string, snow = false) {
  rect(ctx, -26, -14, 52, 32, wall, 4);
  tri(ctx, [[-33, -12], [0, -42], [33, -12]], roof);
  if (snow) { tri(ctx, [[-23, -20], [0, -38], [23, -20], [14, -17], [0, -27], [-14, -17]], '#ffffff'); }
  rect(ctx, -6, 2, 12, 16, '#5a2d82', 3);
  rect(ctx, -22, -6, 11, 11, '#7fe9ff', 2);
  rect(ctx, 11, -6, 11, 11, '#7fe9ff', 2);
  rect(ctx, 14, -50, 8, 16, '#c0396b', 2);
}

export function drawToonScenery(ctx: CanvasRenderingContext2D, x: number, y: number, kind: SceneryKind, scale = 1, variant = 0) {
  if (scale <= 0.05) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * 0.7, scale * 0.7);
  shadow(ctx, 26);
  switch (kind) {
    case 'forest_pine': {
      rect(ctx, -4, 6, 8, 12, '#8a4b2a', 2);
      tri(ctx, [[-26, 8], [0, -14], [26, 8]], '#1fa65a');
      tri(ctx, [[-21, -8], [0, -32], [21, -8]], '#28c46b');
      tri(ctx, [[-15, -26], [0, -50], [15, -26]], '#4be08a');
      break;
    }
    case 'forest_oak': {
      rect(ctx, -5, -2, 10, 20, '#8a4b2a', 2);
      blob(ctx, -14, -12, 17, 15, '#1fa65a');
      blob(ctx, 14, -12, 17, 15, '#1fa65a');
      blob(ctx, 0, -28, 21, 18, '#34d273', '#7bf0a8');
      break;
    }
    case 'forest_bush': {
      if (variant % 2 === 0) house(ctx, '#ffe3a3', '#e8365d');
      else { blob(ctx, -10, 8, 15, 11, '#1fa65a'); blob(ctx, 10, 8, 15, 11, '#28c46b', '#7bf0a8'); }
      break;
    }
    case 'ice_pine': {
      rect(ctx, -4, 6, 8, 12, '#6b4a8a', 2);
      tri(ctx, [[-26, 8], [0, -14], [26, 8]], '#3aa6e8');
      tri(ctx, [[-21, -8], [0, -32], [21, -8]], '#5cc4ff');
      tri(ctx, [[-15, -26], [0, -50], [15, -26]], '#ffffff');
      break;
    }
    case 'ice_crystal': {
      tri(ctx, [[-22, 18], [-12, -26], [0, 18]], '#7fe9ff');
      tri(ctx, [[-4, 18], [10, -44], [24, 18]], '#b9f4ff');
      tri(ctx, [[10, 18], [22, -10], [32, 18]], '#5cc4ff');
      break;
    }
    case 'ice_mound': {
      // igloo
      ctx.beginPath(); ctx.arc(0, 18, 30, Math.PI, 0); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 18, 12, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#3a2a7a'; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a8c8ff'; ctx.lineWidth = 2.5;
      [-18, 0, 18].forEach((d) => { ctx.beginPath(); ctx.moveTo(d * 1.1, 4 - Math.abs(d) * 0.3); ctx.lineTo(d * 1.5, 14); ctx.stroke(); });
      break;
    }
    case 'desert_cactus': {
      rect(ctx, -8, -34, 16, 52, '#2fbf6a', 8);
      rect(ctx, -26, -20, 12, 26, '#2fbf6a', 6);
      rect(ctx, -26, -4, 22, 10, '#2fbf6a', 5);
      rect(ctx, 14, -28, 12, 26, '#2fbf6a', 6);
      rect(ctx, 4, -8, 22, 10, '#2fbf6a', 5);
      ctx.fillStyle = '#ff5fa8'; ctx.beginPath(); ctx.arc(0, -36, 5, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
      break;
    }
    case 'desert_dune': {
      // adobe hut
      rect(ctx, -26, -10, 52, 28, '#ffb67a', 4);
      rect(ctx, -30, -18, 60, 10, '#ff7a5c', 3);
      rect(ctx, -6, 2, 12, 16, '#5a2d82', 5);
      rect(ctx, 12, -4, 10, 9, '#4b1590', 2);
      rect(ctx, -22, -4, 10, 9, '#4b1590', 2);
      break;
    }
    case 'desert_rock': {
      tri(ctx, [[-30, 18], [-18, -12], [-2, -22], [12, -8], [30, 18]], '#b5389e');
      tri(ctx, [[-2, -22], [12, -8], [4, 18], [-8, 6]], '#8a2b82');
      break;
    }
  }
  ctx.restore();
}

export function drawToonObstacle(ctx: CanvasRenderingContext2D, x: number, y: number, type: BiomeObstacleType, variant = 0, scale = 1) {
  if (scale <= 0.04) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // hazard ring so obstacles read instantly on the road
  ctx.fillStyle = 'rgba(255,46,147,0.5)'; ctx.beginPath(); ctx.ellipse(0, 16, 32, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  if (type === 'tree') {
    rect(ctx, -9, -4, 18, 22, '#8a4b2a', 3);
    ctx.fillStyle = '#e8365d'; for (let i = 0; i < 3; i++) ctx.fillRect(-9, 0 + i * 7, 18, 3.5);
    blob(ctx, 0, -26, 28, 24, '#28c46b', '#7bf0a8');
    blob(ctx, -16, -10, 14, 12, '#1fa65a');
    blob(ctx, 16, -10, 14, 12, '#1fa65a');
  } else if (type === 'snowman') {
    blob(ctx, 0, 4, 22, 17, '#ffffff', '#e6f4ff');
    blob(ctx, 0, -20, 16, 14, '#ffffff', '#e6f4ff');
    rect(ctx, -11, -40, 22, 10, '#ff2e93', 3);
    tri(ctx, [[0, -22], [14, -19], [0, -17]], '#ff8a3d');
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-5, -25, 2.2, 0, 7); ctx.arc(5, -25, 2.2, 0, 7); ctx.fill();
    rect(ctx, -22, -8, 44, 5, '#35e0ff', 2);
  } else {
    // sand hazard: striped barrel stack
    rect(ctx, -22, -14, 44, 32, '#ff8a3d', 5);
    ctx.fillStyle = '#fff4d6'; ctx.fillRect(-22, -6, 44, 7); ctx.fillRect(-22, 8, 44, 5);
    rect(ctx, -16, -30, 32, 18, '#ffb347', 5);
    ctx.fillStyle = '#fff4d6'; ctx.fillRect(-16, -22, 32, 5);
  }
  ctx.restore();
}
