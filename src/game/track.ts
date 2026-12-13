/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BranchRouteType, BranchZone } from '../types';

export const CIRCUIT_TOTAL_DISTANCE = 25000; // 25,000 meters (25 km) Championship Circuit
export const ROAD_HALF_WIDTH_METERS = 14.2; // Wide 28.4m championship circuit for 12 cars side-by-side

// Exact Start Line & 12-Slot Starting Grid world coordinates (meters / normalized road width)
export const START_LINE_DISTANCE = 46;
export const GRID_COLS_XNORM = [-0.66, -0.22, 0.22, 0.66] as const;
export const GRID_ROWS_DIST = [36, 18, 0] as const;

export const BRANCH_OFFSET_METERS = 24.5; // Open three-way fork lateral spacing without restrictive inner curbs

export interface TrackSegment {
  start: number;
  end: number;
  /** Total heading change over this segment in degrees (positive = RIGHT turn, negative = LEFT turn, 0 = straight) */
  turnDeg: number;
  label: string;
}

/**
 * 25,000m (25 km) non-repetitive Championship Circuit with varied corners, sweepers, chicanes,
 * high-speed straights, and 3 well-spaced straight corridors reserved for 3-way open branching routes.
 */
export const TRACK_SEGMENTS: TrackSegment[] = (() => {
  const specs: Array<{ len: number; turnDeg: number; label: string }> = [
    // Sector 1 (0 - 6,600m)
    { len: 560, turnDeg: 0, label: 'Start Grand Straight' },
    { len: 135, turnDeg: 90, label: 'Turn 1 — Sharp Right 90°' },
    { len: 760, turnDeg: 0, label: 'Pine Express' },
    { len: 140, turnDeg: -90, label: 'Turn 2 — Sharp Left 90°' },
    { len: 840, turnDeg: 0, label: 'Valley Run' },
    { len: 130, turnDeg: 72, label: 'Turn 3 — Fast Right Sweep' },
    { len: 740, turnDeg: 0, label: 'Approach Straight' },
    { len: 135, turnDeg: -78, label: 'Turn 4 — Canyon Left' },
    { len: 960, turnDeg: 0, label: 'Fork 1 Approach' },
    // Branch Zone 1 lives in [4,400 .. 6,100] (1,700m open straight corridor)
    { len: 1700, turnDeg: 0, label: 'Branch Corridor I' },
    { len: 500, turnDeg: 0, label: 'Merge Exit I' },

    // Sector 2 (6,600 - 14,100m)
    { len: 130, turnDeg: 88, label: 'Turn 5 — Sharp Right 88°' },
    { len: 980, turnDeg: 0, label: 'Highland Straight' },
    { len: 120, turnDeg: -65, label: 'Turn 6 — Sweeping Left' },
    { len: 520, turnDeg: 0, label: 'Chicane Link' },
    { len: 120, turnDeg: 65, label: 'Turn 7 — Sweeping Right' },
    { len: 1080, turnDeg: 0, label: 'Overdrive Corridor' },
    { len: 145, turnDeg: -90, label: 'Turn 8 — Hairpin Left 90°' },
    { len: 1060, turnDeg: 0, label: 'Thunder Ridge Straight' },
    { len: 135, turnDeg: 84, label: 'Turn 9 — Fast Right' },
    { len: 1120, turnDeg: 0, label: 'Fork 2 Approach' },
    // Branch Zone 2 lives in [11,910 .. 13,610]
    { len: 1700, turnDeg: 0, label: 'Branch Corridor II' },
    { len: 540, turnDeg: 0, label: 'Merge Exit II' },

    // Sector 3 (14,150 - 25,080m)
    { len: 140, turnDeg: -88, label: 'Turn 10 — Apex Left 88°' },
    { len: 1180, turnDeg: 0, label: 'Turbo Canyon' },
    { len: 125, turnDeg: 76, label: 'Turn 11 — Crest Right' },
    { len: 740, turnDeg: 0, label: 'Twin Peaks Link' },
    { len: 125, turnDeg: 74, label: 'Turn 12 — Double Apex Right' },
    { len: 1260, turnDeg: 0, label: 'Mirage Express' },
    { len: 140, turnDeg: -90, label: 'Turn 13 — Sharp Left 90°' },
    { len: 1220, turnDeg: 0, label: 'Fork 3 Boulevard' },
    // Branch Zone 3 lives in [19,080 .. 20,780]
    { len: 1700, turnDeg: 0, label: 'Branch Corridor III' },
    { len: 680, turnDeg: 0, label: 'Sprint Staging' },
    { len: 135, turnDeg: 86, label: 'Turn 14 — Stadium Entry Right' },
    { len: 1080, turnDeg: 0, label: 'Grand Stadium Approach' },
    { len: 130, turnDeg: -84, label: 'Turn 15 — Final Chicane Left' },
    { len: 2180, turnDeg: 0, label: 'Finish Championship Sprint' },
  ];

  const out: TrackSegment[] = [];
  let cursor = 0;
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    out.push({
      start: cursor,
      end: cursor + s.len,
      turnDeg: s.turnDeg,
      label: s.label,
    });
    cursor += s.len;
  }
  return out;
})();

export interface TrackCorner {
  index: number;
  start: number;
  end: number;
  length: number;
  turnDeg: number;
  turnRad: number;
  dir: 'left' | 'right';
  label: string;
}

export const TRACK_CORNERS: TrackCorner[] = TRACK_SEGMENTS.filter((s) => s.turnDeg !== 0).map(
  (s, index) => ({
    index,
    start: s.start,
    end: s.end,
    length: s.end - s.start,
    turnDeg: s.turnDeg,
    turnRad: (s.turnDeg * Math.PI) / 180,
    dir: s.turnDeg > 0 ? 'right' : 'left',
    label: s.label,
  })
);

/**
 * Find exact straight centers for our 3 branching corridors so curves never intersect a 3-way split.
 */
function buildDefaultZoneWindows(): Array<{
  splitStartDist: number;
  commitDist: number;
  mergeStartDist: number;
  mergeEndDist: number;
}> {
  const windows: Array<{
    splitStartDist: number;
    commitDist: number;
    mergeStartDist: number;
    mergeEndDist: number;
  }> = [];
  for (const seg of TRACK_SEGMENTS) {
    if (seg.label.startsWith('Branch Corridor')) {
      windows.push({
        splitStartDist: seg.start,
        commitDist: seg.start + 180,
        mergeStartDist: seg.end - 180,
        mergeEndDist: seg.end,
      });
    }
  }
  return windows;
}

const BRANCH_ZONE_WINDOWS = buildDefaultZoneWindows();

function createTrackRng(seed: number): () => number {
  let state = (seed >>> 0) || 424242;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Generates the 3 well-spaced Branching Zones across the 25 km track with randomized, hidden route-type assignments.
 * Deterministic when given a multiplayer seed so all devices share identical forks & route identities.
 */
export function generateBranchZones(seed: number = Date.now()): BranchZone[] {
  const rng = createTrackRng(seed ^ 0x9e3779b9);
  return BRANCH_ZONE_WINDOWS.map((win, idx) => {
    const routes: [BranchRouteType, BranchRouteType, BranchRouteType] = [
      'SHORTCUT',
      'BALANCED',
      'LONG',
    ];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = routes[i];
      routes[i] = routes[j];
      routes[j] = tmp;
    }
    return {
      id: idx,
      splitStartDist: win.splitStartDist,
      commitDist: win.commitDist,
      mergeStartDist: win.mergeStartDist,
      mergeEndDist: win.mergeEndDist,
      branchRoutes: routes,
    };
  });
}

export function getBranchZoneAt(distance: number, zones: BranchZone[]): BranchZone | null {
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (distance >= z.splitStartDist && distance <= z.mergeEndDist) {
      return z;
    }
  }
  return null;
}

export function getRouteWidthFactor(routeType: BranchRouteType): number {
  if (routeType === 'SHORTCUT') return 0.72;
  if (routeType === 'LONG') return 0.86;
  return 0.78;
}

export function getRouteProgressRate(routeType: BranchRouteType): number {
  // Shortcut physically covers less asphalt (~980m vs 1440m), Long takes longer (~1880m)
  if (routeType === 'SHORTCUT') return 1.46;
  if (routeType === 'LONG') return 0.77;
  return 1.0;
}

export function getBranchGeometryAt(
  distance: number,
  branchIdx: number,
  zone: BranchZone
): { centerOffsetM: number; halfWidthM: number; widthNorm: number } {
  const baseSide = branchIdx === 0 ? -1 : branchIdx === 2 ? 1 : 0;
  const targetOffset = baseSide * BRANCH_OFFSET_METERS;
  const routeType = zone.branchRoutes[branchIdx] || 'BALANCED';
  const branchWidthFactor = getRouteWidthFactor(routeType);

  let blend = 1;
  if (distance < zone.commitDist) {
    const t = Math.max(0, Math.min(1, (distance - zone.splitStartDist) / Math.max(1, zone.commitDist - zone.splitStartDist)));
    blend = t * t * (3 - 2 * t);
  } else if (distance > zone.mergeStartDist) {
    const t = Math.max(0, Math.min(1, (zone.mergeEndDist - distance) / Math.max(1, zone.mergeEndDist - zone.mergeStartDist)));
    blend = t * t * (3 - 2 * t);
  }

  const widthFactor = 1 + (branchWidthFactor - 1) * blend;
  return {
    centerOffsetM: targetOffset * blend,
    halfWidthM: ROAD_HALF_WIDTH_METERS * widthFactor,
    widthNorm: widthFactor,
  };
}

/**
 * Extra road extension / run-off width on the right-hand side of sharp right-angle turns.
 */
export function getRightExtensionNormAt(distance: number): number {
  const d = Math.max(0, Math.min(CIRCUIT_TOTAL_DISTANCE, distance));
  let maxExt = 0;
  for (let i = 0; i < TRACK_CORNERS.length; i++) {
    const c = TRACK_CORNERS[i];
    if (c.dir !== 'right' || c.turnDeg < 75) continue;
    const taper = 28;
    const winStart = c.start - taper;
    const winEnd = c.end + taper;
    if (d < winStart || d > winEnd) continue;

    let blend = 1;
    if (d < c.start) {
      blend = (d - winStart) / taper;
    } else if (d > c.end) {
      blend = (winEnd - d) / taper;
    }
    const smooth = blend * blend * (3 - 2 * blend);
    const peakExt = c.turnDeg >= 88 ? 0.22 : 0.16;
    if (smooth * peakExt > maxExt) {
      maxExt = smooth * peakExt;
    }
  }
  return maxExt;
}

export interface TrackSample {
  distance: number;
  x: number; // world X in meters
  y: number; // world Y in meters
  heading: number; // cumulative heading in radians
  turnRate: number; // radians per meter (>0 right, <0 left)
  inCorner: boolean;
  turnDeg: number;
}

const SAMPLE_STEP_METERS = 4;
const MAX_SAMPLE_DIST = TRACK_SEGMENTS[TRACK_SEGMENTS.length - 1]?.end || 25200;
const TRACK_SAMPLES: TrackSample[] = [];

// Binary search segment lookup for 25 km efficiency
function getRawSegmentAt(d: number): TrackSegment {
  let lo = 0;
  let hi = TRACK_SEGMENTS.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = TRACK_SEGMENTS[mid];
    if (d < s.start) hi = mid - 1;
    else if (d >= s.end) lo = mid + 1;
    else return s;
  }
  return TRACK_SEGMENTS[TRACK_SEGMENTS.length - 1];
}

function getTurnRateAt(d: number): { turnRate: number; inCorner: boolean; turnDeg: number } {
  const seg = getRawSegmentAt(d);
  if (seg.turnDeg === 0) {
    return { turnRate: 0, inCorner: false, turnDeg: 0 };
  }
  const len = Math.max(1, seg.end - seg.start);
  const u = (d - seg.start) / len;
  const totalRad = (seg.turnDeg * Math.PI) / 180;
  const weight = (Math.PI / 2) * Math.sin(Math.PI * u);
  return {
    turnRate: (totalRad / len) * weight,
    inCorner: true,
    turnDeg: seg.turnDeg,
  };
}

// Precompute 2D world centerline polyline once at module load (~12,600 lightweight tuples)
(() => {
  let x = 0;
  let y = 0;
  let heading = 0;
  const count = Math.ceil(MAX_SAMPLE_DIST / SAMPLE_STEP_METERS) + 1;

  for (let i = 0; i < count; i++) {
    const d = i * SAMPLE_STEP_METERS;
    const { turnRate, inCorner, turnDeg } = getTurnRateAt(d);
    TRACK_SAMPLES.push({
      distance: d,
      x,
      y,
      heading,
      turnRate,
      inCorner,
      turnDeg,
    });

    const midInfo = getTurnRateAt(d + SAMPLE_STEP_METERS * 0.5);
    const midHeading = heading + midInfo.turnRate * (SAMPLE_STEP_METERS * 0.5);
    x += Math.sin(midHeading) * SAMPLE_STEP_METERS;
    y += Math.cos(midHeading) * SAMPLE_STEP_METERS;
    heading += midInfo.turnRate * SAMPLE_STEP_METERS;
  }
})();

export function getTrackSampleAt(distance: number): TrackSample {
  const clamped = Math.max(0, Math.min(MAX_SAMPLE_DIST, distance));
  const exactIdx = clamped / SAMPLE_STEP_METERS;
  const i0 = Math.min(TRACK_SAMPLES.length - 2, Math.floor(exactIdx));
  const t = exactIdx - i0;
  const a = TRACK_SAMPLES[i0];
  const b = TRACK_SAMPLES[i0 + 1];

  const { turnRate, inCorner, turnDeg } = getTurnRateAt(clamped);

  return {
    distance: clamped,
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    heading: a.heading + (b.heading - a.heading) * t,
    turnRate,
    inCorner,
    turnDeg,
  };
}

export function getWorldPointAt(
  distance: number,
  xNorm: number
): { x: number; y: number; heading: number } {
  const s = getTrackSampleAt(distance);
  const nx = Math.cos(s.heading);
  const ny = -Math.sin(s.heading);
  const latM = xNorm * ROAD_HALF_WIDTH_METERS;
  return {
    x: s.x + nx * latM,
    y: s.y + ny * latM,
    heading: s.heading,
  };
}

/**
 * Branch-aware world coordinate mapping so cars/objects inside a branch align 1:1 with that branch's asphalt.
 */
export function getBranchWorldPointAt(
  distance: number,
  xNorm: number,
  branchIndex: number | null | undefined,
  branchZones: BranchZone[]
): { x: number; y: number; heading: number; halfWidthM: number; centerOffsetM: number } {
  const s = getTrackSampleAt(distance);
  const nx = Math.cos(s.heading);
  const ny = -Math.sin(s.heading);

  if (branchIndex !== null && branchIndex !== undefined) {
    const zone = getBranchZoneAt(distance, branchZones);
    if (zone) {
      const geom = getBranchGeometryAt(distance, branchIndex, zone);
      const latM = geom.centerOffsetM + xNorm * geom.halfWidthM;
      return {
        x: s.x + nx * latM,
        y: s.y + ny * latM,
        heading: s.heading,
        halfWidthM: geom.halfWidthM,
        centerOffsetM: geom.centerOffsetM,
      };
    }
  }

  const latM = xNorm * ROAD_HALF_WIDTH_METERS;
  return {
    x: s.x + nx * latM,
    y: s.y + ny * latM,
    heading: s.heading,
    halfWidthM: ROAD_HALF_WIDTH_METERS,
    centerOffsetM: 0,
  };
}

export interface CornerWarning {
  corner: TrackCorner;
  distToStart: number;
  inCorner: boolean;
  dir: 'left' | 'right';
  turnDeg: number;
}

export function getUpcomingCornerWarning(
  distance: number,
  lookAheadMeters: number = 165
): CornerWarning | null {
  for (let i = 0; i < TRACK_CORNERS.length; i++) {
    const c = TRACK_CORNERS[i];
    if (distance >= c.start && distance <= c.end) {
      return {
        corner: c,
        distToStart: 0,
        inCorner: true,
        dir: c.dir,
        turnDeg: Math.abs(c.turnDeg),
      };
    }
    const distToStart = c.start - distance;
    if (distToStart > 0 && distToStart <= lookAheadMeters) {
      return {
        corner: c,
        distToStart,
        inCorner: false,
        dir: c.dir,
        turnDeg: Math.abs(c.turnDeg),
      };
    }
  }
  return null;
}

export function getTrackCurvature(distance: number): number {
  const { turnRate } = getTurnRateAt(Math.max(0, Math.min(CIRCUIT_TOTAL_DISTANCE, distance)));
  return Math.max(-1.25, Math.min(1.25, turnRate * 26));
}

export function getProjectedCurveOffset(playerDist: number, relDist: number): number {
  if (relDist <= 0.5) return 0;
  const origin = getTrackSampleAt(playerDist);
  const target = getTrackSampleAt(playerDist + relDist);
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  return dx * Math.cos(origin.heading) - dy * Math.sin(origin.heading);
}
