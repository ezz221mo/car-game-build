/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Race highlights: while a race runs, the renderer keeps the single best-looking
 * frame (highest speed / drift / coin combo) and the results screen turns it into
 * a shareable card image.
 */

export interface Highlight {
  dataUrl: string;
  label: string;
  detail: string;
  score: number;
  capturedAt: number;
}

export interface ShareCardLine {
  label: string;
  value: string;
}

export interface ShareCardInput {
  highlight: Highlight | null;
  title: string;
  subtitle: string;
  lines: ShareCardLine[];
  accent?: string;
  badge?: string;
}

const MAX_CAPTURE_WIDTH = 720;
const MIN_GAP_MS = 1400;
const AR_FONT = "'Cairo', 'Tajawal', 'Segoe UI', system-ui, sans-serif";

let current: Highlight | null = null;
let bestScore = 0;
let lastCaptureAt = 0;

export function resetHighlight(): void {
  current = null;
  bestScore = 0;
  lastCaptureAt = 0;
}

export function getHighlight(): Highlight | null {
  return current;
}

/**
 * Called from the render loop right after a frame is drawn. Keeps only the
 * strongest moment of the race, throttled so we never stall a frame twice in a row.
 */
export function considerHighlight(
  canvas: HTMLCanvasElement,
  opts: { speed: number; slip: number; combo: number; boost: boolean }
): void {
  if (!canvas || !canvas.width || !canvas.height) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastCaptureAt < MIN_GAP_MS) return;

  const speed = Math.max(0, opts.speed || 0);
  const slip = Math.max(0, opts.slip || 0);
  const combo = Math.max(1, opts.combo || 1);

  const driftScore = slip * 240;
  const comboScore = (combo - 1) * 55;
  const boostScore = opts.boost ? 45 : 0;
  const score = speed + driftScore + comboScore + boostScore;

  if (score <= bestScore * 1.08 || score < 60) return;

  let label = `سرعة ${Math.round(speed)} كم/س`;
  let detail = 'أعلى سرعة في السباق';
  if (combo >= 3) {
    label = `كومبو ×${combo}`;
    detail = `سلسلة ${combo} عملات متتالية`;
  } else if (slip > 0.16) {
    label = 'انزلاق مثالي';
    detail = `زاوية انزلاق ${Math.round(slip * 57.3)}° بسرعة ${Math.round(speed)} كم/س`;
  } else if (opts.boost) {
    label = 'لحظة تعزيز';
    detail = `تعزيز بسرعة ${Math.round(speed)} كم/س`;
  }

  const ratio = Math.min(1, MAX_CAPTURE_WIDTH / canvas.width);
  const w = Math.max(1, Math.round(canvas.width * ratio));
  const h = Math.max(1, Math.round(canvas.height * ratio));
  let dataUrl = '';
  try {
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext('2d');
    if (!tctx) return;
    tctx.drawImage(canvas, 0, 0, w, h);
    dataUrl = tmp.toDataURL('image/jpeg', 0.72);
  } catch {
    return;
  }
  if (!dataUrl) return;

  current = { dataUrl, label, detail, score, capturedAt: Date.now() };
  bestScore = score;
  lastCaptureAt = now;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    } catch {
      resolve(null);
    }
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  if (typeof (ctx as CanvasRenderingContext2D & { roundRect?: unknown }).roundRect === 'function') {
    (ctx as CanvasRenderingContext2D & { roundRect: (a: number, b: number, c: number, d: number, e: number) => void })
      .roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }
  ctx.closePath();
}

/** Builds a 1080x1350 share card (portrait, good for stories and chat). */
export async function buildShareCard(input: ShareCardInput): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const accent = input.accent || '#22d3ee';
  let cv: HTMLCanvasElement;
  try {
    cv = document.createElement('canvas');
  } catch {
    return null;
  }
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#080d16';
  ctx.fillRect(0, 0, W, H);

  if (input.highlight && input.highlight.dataUrl) {
    const img = await loadImage(input.highlight.dataUrl);
    if (img && img.width && img.height) {
      const scale = Math.max(W / img.width, (H * 0.72) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      try {
        ctx.drawImage(img, (W - dw) / 2, Math.max(0, (H * 0.62 - dh) / 2), dw, dh);
      } catch {
        /* keep the plain background */
      }
    }
  }

  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(5,9,16,0.72)');
  shade.addColorStop(0.34, 'rgba(5,9,16,0.28)');
  shade.addColorStop(0.56, 'rgba(5,9,16,0.86)');
  shade.addColorStop(1, 'rgba(5,9,16,0.99)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 10);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';

  // Brand chip
  ctx.save();
  roundRect(ctx, W - 72 - 330, 60, 330, 84, 42);
  ctx.fillStyle = 'rgba(9,16,26,0.78)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(34,211,238,0.55)';
  ctx.stroke();
  ctx.fillStyle = '#e6f7ff';
  ctx.font = `800 40px ${AR_FONT}`;
  ctx.fillText('سباق الأبطال', W - 72 - 24, 80);
  ctx.restore();

  if (input.badge) {
    ctx.font = `800 30px ${AR_FONT}`;
    const badgeW = Math.min(560, ctx.measureText(input.badge).width + 64);
    ctx.save();
    roundRect(ctx, W - 72 - badgeW, 726, badgeW, 66, 33);
    ctx.fillStyle = 'rgba(34,211,238,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(34,211,238,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillText(input.badge, W - 72 - 32, 742);
    ctx.restore();
  }

  ctx.textBaseline = 'alphabetic';

  // Fit the headline inside the card: shrink first, then split over two lines.
  const maxW = W - 144;
  const titleLines: string[] = [input.title];
  let titleSize = 78;
  ctx.font = `900 ${titleSize}px ${AR_FONT}`;
  if (ctx.measureText(input.title).width > maxW) {
    titleSize = 60;
    ctx.font = `900 ${titleSize}px ${AR_FONT}`;
  }
  if (ctx.measureText(input.title).width > maxW) {
    const words = input.title.split(' ').filter(Boolean);
    let best: string[] | null = null;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = ctx.measureText(l1).width;
      const w2 = ctx.measureText(l2).width;
      if (w1 <= maxW && w2 <= maxW) {
        const diff = Math.abs(w1 - w2);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = [l1, l2];
        }
      }
    }
    if (best) {
      titleLines.length = 0;
      titleLines.push(best[0], best[1]);
      titleSize = 56;
      ctx.font = `900 ${titleSize}px ${AR_FONT}`;
    } else {
      while (titleSize > 36 && ctx.measureText(input.title).width > maxW) {
        titleSize -= 4;
        ctx.font = `900 ${titleSize}px ${AR_FONT}`;
      }
    }
  }

  const twoLines = titleLines.length > 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${titleSize}px ${AR_FONT}`;
  const titleBaseY = twoLines ? 846 : 880;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, W - 72, titleBaseY + i * (titleSize + 12));
  });

  const subtitleY = twoLines ? 966 : 936;
  ctx.fillStyle = '#9fb3c8';
  ctx.font = `700 34px ${AR_FONT}`;
  ctx.fillText(input.subtitle, W - 72, subtitleY);

  const dividerY = twoLines ? 1010 : 986;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, dividerY);
  ctx.lineTo(W - 72, dividerY);
  ctx.stroke();

  const lines = input.lines.slice(0, 4);
  const rowsY = twoLines ? 1064 : 1040;
  lines.forEach((line, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = W - 72 - col * 470;
    const y = rowsY + row * 116;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8ba0b6';
    ctx.font = `700 28px ${AR_FONT}`;
    ctx.fillText(line.label, x, y);
    ctx.fillStyle = i === 0 ? accent : '#ffffff';
    ctx.font = `900 46px ${AR_FONT}`;
    ctx.fillText(line.value, x, y + 58);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#5f7488';
  ctx.font = `700 26px ${AR_FONT}`;
  ctx.fillText('لعبة سباق الأبطال • Heroes Race', W / 2, H - 52);

  return await new Promise<Blob | null>((resolve) => {
    try {
      cv.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92);
    } catch {
      resolve(null);
    }
  });
}

export type ShareResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

export async function shareCardBlob(blob: Blob, fileName: string): Promise<ShareResult> {
  try {
    const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
    const nav = navigator as Navigator & {
      canShare?: (data: { files?: File[] }) => boolean;
      share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
    };
    if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title: 'سباق الأبطال' });
      return 'shared';
    }
  } catch (err) {
    const name = (err as { name?: string } | null)?.name;
    if (name === 'AbortError') return 'cancelled';
    // fall through to download
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
