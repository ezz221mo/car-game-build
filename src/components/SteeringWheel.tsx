/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { getVehicleById, SteeringWheelStyle, VehicleDesignId } from '../game/vehicles';

interface SteeringWheelProps {
  vehicleId?: VehicleDesignId;
  onSteerChange: (value: number) => void;
  keyboardSteerValue?: number;
  disabled?: boolean;
  compact?: boolean;
}

const MAX_WHEEL_ANGLE = 180; // ±180° = full 360° continuous lock-to-lock wheel rotation
const DEADZONE = 0.03;

function mapWheelAngleToSteer(angleDeg: number): number {
  const norm = Math.max(-1, Math.min(1, angleDeg / MAX_WHEEL_ANGLE));
  if (Math.abs(norm) <= DEADZONE) return 0;
  const u = (Math.abs(norm) - DEADZONE) / (1 - DEADZONE);
  // Smooth progressive curve: fine precision near center, strong authority near full lock
  const curved = 0.44 * u + 0.56 * Math.pow(u, 1.32);
  return Math.sign(norm) * Math.max(0, Math.min(1, curved));
}

function renderWheelVariant(
  style: SteeringWheelStyle,
  primaryHex: string,
  accentHex: string,
  numberLabel: string
) {
  const isF1OrProto =
    style === 'formula_carbon' ||
    style === 'prototype_led' ||
    style === 'hyper_butterfly' ||
    style === 'stealth_yoke';
  const isFlatBottom =
    style === 'flat_bottom' ||
    style === 'exotic_carbon' ||
    style === 'track_alcantara' ||
    style === 'gt3_display';
  const isClassicOrMuscle =
    style === 'classic_3spoke' || style === 'muscle_billet' || style === 'rally_dish';

  return (
    <svg
      viewBox="0 0 160 160"
      className="w-full h-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
    >
      <defs>
        <linearGradient id="rimDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor="#141923" />
          <stop offset="100%" stopColor="#090c12" />
        </linearGradient>
        <linearGradient id="spokeMetal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="50%" stopColor="#64748b" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="rimWood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="50%" stopColor="#78350f" />
          <stop offset="100%" stopColor="#451a03" />
        </linearGradient>
      </defs>

      {isF1OrProto ? (
        <>
          {/* Butterfly / Yoke Carbon F1/LMP Rim */}
          <path
            d={
              style === 'formula_carbon' || style === 'prototype_led'
                ? 'M 24 44 Q 14 80 24 116 L 44 124 L 54 108 L 106 108 L 116 124 L 136 116 Q 146 80 136 44 L 114 36 L 104 46 L 56 46 L 46 36 Z'
                : 'M 22 48 Q 12 80 24 118 L 48 126 L 112 126 L 136 118 Q 148 80 138 48 Q 80 22 22 48 Z'
            }
            fill="#0b0e14"
            stroke="#334155"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Left & Right Alcantara / Rubberized Thumb Grips */}
          <path
            d="M 24 48 Q 14 80 24 112"
            fill="none"
            stroke={primaryHex}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 136 48 Q 146 80 136 112"
            fill="none"
            stroke={primaryHex}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 24 48 Q 14 80 24 112"
            fill="none"
            stroke="#05080d"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray="4 4"
            opacity="0.55"
          />
          <path
            d="M 136 48 Q 146 80 136 112"
            fill="none"
            stroke="#05080d"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray="4 4"
            opacity="0.55"
          />

          {/* Central Carbon Telemetry Plate */}
          <rect
            x="44"
            y="48"
            width="72"
            height="58"
            rx="10"
            fill="#141925"
            stroke="#475569"
            strokeWidth="2"
          />
          {/* Integrated Shift Light Bar */}
          <rect x="52" y="53" width="8" height="4" rx="1" fill="#10b981" />
          <rect x="63" y="53" width="8" height="4" rx="1" fill="#10b981" />
          <rect x="74" y="53" width="8" height="4" rx="1" fill="#22d3ee" />
          <rect x="85" y="53" width="8" height="4" rx="1" fill="#22d3ee" />
          <rect x="96" y="53" width="8" height="4" rx="1" fill="#f43f5e" />

          {/* Rotary Strategy Dials & Pit Buttons */}
          <circle cx="57" cy="74" r="6" fill={accentHex} stroke="#05080d" strokeWidth="1.5" />
          <circle cx="103" cy="74" r="6" fill="#06b6d4" stroke="#05080d" strokeWidth="1.5" />
          <circle cx="60" cy="92" r="4.5" fill="#f43f5e" />
          <circle cx="100" cy="92" r="4.5" fill="#10b981" />
          <rect x="70" y="64" width="20" height="28" rx="4" fill="#0b1118" stroke={accentHex} strokeWidth="1.2" />
          <text
            x="80"
            y="82"
            textAnchor="middle"
            fill={accentHex}
            fontSize="11"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
          >
            {numberLabel}
          </text>
        </>
      ) : isFlatBottom ? (
        <>
          {/* D-Shaped Flat-Bottom GT / Supercar Wheel */}
          <path
            d="M 38 128 A 64 64 0 1 1 122 128 Z"
            fill="none"
            stroke="#05080d"
            strokeWidth="22"
            strokeLinejoin="round"
          />
          <path
            d="M 38 128 A 64 64 0 1 1 122 128 Z"
            fill="none"
            stroke="url(#rimDark)"
            strokeWidth="16"
            strokeLinejoin="round"
          />
          {/* Accent Side Grips */}
          <path
            d="M 19 56 A 64 64 0 0 0 19 102"
            fill="none"
            stroke={primaryHex}
            strokeWidth="18"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 141 56 A 64 64 0 0 1 141 102"
            fill="none"
            stroke={primaryHex}
            strokeWidth="18"
            strokeLinecap="round"
            opacity="0.85"
          />
          {/* 12-o'clock Centering Stripe */}
          <rect x="75" y="7" width="10" height="19" rx="2" fill={accentHex} stroke="#05080d" strokeWidth="1.5" />

          {/* Twin Horizontal Carbon Spokes + Bottom Split Spoke */}
          <path d="M 22 73 L 62 75 L 62 87 L 22 89 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
          <path d="M 138 73 L 98 75 L 98 87 L 138 89 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
          <path d="M 69 98 L 91 98 L 87 128 L 73 128 Z" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />

          {/* GT Telemetry Controls */}
          <circle cx="44" cy="81" r="4" fill={accentHex} />
          <circle cx="116" cy="81" r="4" fill="#06b6d4" />

          {/* Sculpted Hex Hub */}
          <rect x="57" y="58" width="46" height="44" rx="11" fill="#0b1118" stroke={primaryHex} strokeWidth="2.5" />
          <circle cx="80" cy="80" r="11" fill={primaryHex} stroke="#05080d" strokeWidth="2" />
          <text
            x="80"
            y="84"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
          >
            {numberLabel}
          </text>
        </>
      ) : (
        <>
          {/* Classic / Rally / Muscle Round Wheel */}
          <circle cx="80" cy="80" r="64" fill="none" stroke="#05080d" strokeWidth="21" />
          <circle
            cx="80"
            cy="80"
            r="64"
            fill="none"
            stroke={style === 'classic_3spoke' ? 'url(#rimWood)' : 'url(#rimDark)'}
            strokeWidth="16"
          />
          <circle cx="80" cy="80" r="70" fill="none" stroke="#64748b" strokeOpacity="0.35" strokeWidth="1.2" />

          {/* Rally / Touring 12-o'clock Band */}
          <rect
            x="74"
            y="7"
            width="12"
            height="19"
            rx="2"
            fill={style === 'rally_dish' ? '#22d3ee' : primaryHex}
            stroke="#05080d"
            strokeWidth="1.5"
          />

          {/* Machined / Brushed 3-Spoke Geometry */}
          <path
            d="M 22 72 L 62 74 L 62 88 L 22 92 Z"
            fill={isClassicOrMuscle ? 'url(#spokeMetal)' : '#334155'}
            stroke="#05080d"
            strokeWidth="1.8"
          />
          <path
            d="M 138 72 L 98 74 L 98 88 L 138 92 Z"
            fill={isClassicOrMuscle ? 'url(#spokeMetal)' : '#334155'}
            stroke="#05080d"
            strokeWidth="1.8"
          />
          <path
            d="M 70 98 L 90 98 L 88 138 L 72 138 Z"
            fill={isClassicOrMuscle ? 'url(#spokeMetal)' : '#334155'}
            stroke="#05080d"
            strokeWidth="1.8"
          />

          {/* Spoke Weight-Reduction Holes on Classic / Muscle */}
          {isClassicOrMuscle && (
            <>
              <circle cx="38" cy="82" r="3.5" fill="#0b1118" />
              <circle cx="50" cy="82" r="3" fill="#0b1118" />
              <circle cx="122" cy="82" r="3.5" fill="#0b1118" />
              <circle cx="110" cy="82" r="3" fill="#0b1118" />
              <circle cx="80" cy="118" r="3.5" fill="#0b1118" />
            </>
          )}

          {/* Center Horn Cap */}
          <circle cx="80" cy="80" r="22" fill="#0b1118" stroke={primaryHex} strokeWidth="2.5" />
          <circle cx="80" cy="80" r="14" fill={primaryHex} stroke="#05080d" strokeWidth="1.8" />
          <text
            x="80"
            y="84"
            textAnchor="middle"
            fill={accentHex}
            fontSize="10.5"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
          >
            {numberLabel}
          </text>
        </>
      )}
    </svg>
  );
}

export const SteeringWheel: React.FC<SteeringWheelProps> = ({
  vehicleId = 'race_41',
  onSteerChange,
  keyboardSteerValue = 0,
  disabled = false,
  compact = false,
}) => {
  const [displayAngle, setDisplayAngle] = useState<number>(0);
  const [steerDir, setSteerDir] = useState<number>(0);
  const [isDraggingUi, setIsDraggingUi] = useState<boolean>(false);

  const isDraggingRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const targetAngleDegRef = useRef<number>(0);
  const currentAngleDegRef = useRef<number>(0);
  const currentSteerRef = useRef<number>(0);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const onSteerChangeRef = useRef(onSteerChange);
  onSteerChangeRef.current = onSteerChange;

  const spec = getVehicleById(vehicleId);

  const clamp = (val: number, min: number, max: number) =>
    Math.max(min, Math.min(max, val));

  const applyIncrementalDrag = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect();
    const prev = lastPointerRef.current;
    lastPointerRef.current = { x: clientX, y: clientY };
    if (!rect || rect.width <= 0 || !prev) return;

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const wheelRadius = Math.max(44, rect.width * 0.45);

    const pdx = prev.x - cx;
    const pdy = prev.y - cy;
    const ndx = clientX - cx;
    const ndy = clientY - cy;

    const prevDist = Math.hypot(pdx, pdy);
    const nextDist = Math.hypot(ndx, ndy);

    let deltaDeg = 0;
    if (prevDist >= 16 && nextDist >= 16) {
      // Smooth continuous angular rotation around the wheel hub (supports full clockwise/counterclockwise sweeps)
      const a1 = Math.atan2(pdy, pdx);
      const a2 = Math.atan2(ndy, ndx);
      let dRad = a2 - a1;
      if (dRad > Math.PI) dRad -= Math.PI * 2;
      if (dRad < -Math.PI) dRad += Math.PI * 2;
      deltaDeg = (dRad * 180) / Math.PI;
    } else {
      // Hub fallback: natural horizontal drag translates cleanly to clockwise/counterclockwise turn
      const moveX = clientX - prev.x;
      deltaDeg = (moveX / wheelRadius) * 108;
    }

    // Reject impossible single-frame jumps while keeping rapid flicks fluid
    deltaDeg = clamp(deltaDeg * 1.15, -48, 48);
    targetAngleDegRef.current = clamp(
      targetAngleDegRef.current + deltaDeg,
      -MAX_WHEEL_ANGLE,
      MAX_WHEEL_ANGLE
    );
  };

  const releaseWheel = useCallback(() => {
    activePointerIdRef.current = null;
    lastPointerRef.current = null;
    isDraggingRef.current = false;
    setIsDraggingUi(false);
    targetAngleDegRef.current = 0;
  }, []);

  useEffect(() => {
    if (!isDraggingRef.current) {
      targetAngleDegRef.current = clamp(keyboardSteerValue, -1, 1) * MAX_WHEEL_ANGLE;
    }
  }, [keyboardSteerValue, isDraggingUi]);

  useEffect(() => {
    if (disabled) {
      releaseWheel();
      currentAngleDegRef.current = 0;
      currentSteerRef.current = 0;
      setDisplayAngle(0);
      setSteerDir(0);
      onSteerChangeRef.current(0);
    }
  }, [disabled, releaseWheel]);

  useEffect(() => {
    const handleBlur = () => releaseWheel();
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [releaseWheel]);

  useEffect(() => {
    let rafId: number;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const targetDeg = targetAngleDegRef.current;
      const curDeg = currentAngleDegRef.current;
      const stiffness = isDraggingRef.current ? 30 : 10.5;
      const alpha = Math.min(1, stiffness * dt);
      let nextDeg = curDeg + (targetDeg - curDeg) * alpha;

      if (targetDeg === 0 && (Math.abs(nextDeg) < 0.7 || Math.sign(nextDeg) !== Math.sign(curDeg))) {
        nextDeg = 0;
      }

      if (Math.abs(nextDeg - curDeg) > 0.08 || nextDeg !== curDeg) {
        currentAngleDegRef.current = nextDeg;
        const steerOut = mapWheelAngleToSteer(nextDeg);
        currentSteerRef.current = steerOut;
        setDisplayAngle(nextDeg);
        setSteerDir(steerOut);
        onSteerChangeRef.current(steerOut);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || activePointerIdRef.current !== null) return;

    activePointerIdRef.current = e.pointerId;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    isDraggingRef.current = true;
    setIsDraggingUi(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore fallback
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerIdRef.current || disabled) return;
    e.preventDefault();
    e.stopPropagation();
    applyIncrementalDrag(e.clientX, e.clientY);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    releaseWheel();
  };

  return (
    <div className="flex flex-col items-center select-none pointer-events-auto">
      {!compact && (
        <div className="flex items-center gap-2 mb-1 px-2.5 py-0.5 bg-[#220d52]/90 border border-white/10 text-[10px] font-arabic font-bold text-slate-300 rounded-lg">
          <span className={steerDir < -0.06 ? 'text-[#22d3ee]' : 'text-slate-500'}>◀ يسار</span>
          <span className="text-slate-600">|</span>
          <span className="font-telemetry text-[9px] text-slate-400">
            {Math.round(displayAngle)}°
          </span>
          <span className="text-slate-600">|</span>
          <span className={steerDir > 0.06 ? 'text-[#22d3ee]' : 'text-slate-500'}>يمين ▶</span>
        </div>
      )}

      <div
        ref={wheelRef}
        role="slider"
        aria-label="عجلة القيادة"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={Math.round(steerDir * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onLostPointerCapture={releaseWheel}
        style={{ touchAction: 'none' }}
        className={`relative ${
          compact
            ? 'w-[var(--ctrl-wheel-compact)] h-[var(--ctrl-wheel-compact)]'
            : 'w-[var(--ctrl-wheel-size)] h-[var(--ctrl-wheel-size)]'
        } flex items-center justify-center cursor-grab active:cursor-grabbing ${
          disabled ? 'opacity-50 pointer-events-none' : ''
        }`}
      >
        <div
          className={`absolute inset-0.5 rounded-full border transition-colors ${
            isDraggingUi
              ? 'border-[#22d3ee]/80 bg-[#131a24]/55 shadow-[0_0_22px_rgba(255,210,63,0.24)]'
              : 'border-white/12 bg-[#131a24]/28'
          }`}
        />

        <div
          style={{ transform: `rotate(${displayAngle}deg)` }}
          className="w-full h-full flex items-center justify-center will-change-transform"
        >
          {renderWheelVariant(
            spec.steeringWheelStyle,
            spec.primaryHex,
            spec.accentHex,
            spec.number
          )}
        </div>
      </div>
    </div>
  );
};

