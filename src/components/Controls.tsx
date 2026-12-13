/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Gauge,
  Crosshair,
  Shield,
  Zap,
} from 'lucide-react';
import { ControlMode } from '../types';
import { VehicleDesignId } from '../game/vehicles';
import { SteeringWheel } from './SteeringWheel';

type ProtectionShieldUiState = 'NOT_COLLECTED' | 'AVAILABLE' | 'ACTIVE' | 'EXPIRED';

interface ControlsProps {
  controlMode: ControlMode;
  vehicleId?: VehicleDesignId;
  raceSessionId?: number;
  currentSpeed: number;
  maxBoostedSpeed: number;
  isBoosting: boolean;
  boostLevel: number;
  ammo: number;
  maxAmmo: number;
  weaponLabel?: string;
  shieldCharges: number;
  shieldTimer: number;
  electricShieldCharges: number;
  electricShieldTimer: number;
  isFiring?: boolean;
  onAccelerateStart: () => void;
  onAccelerateEnd: () => void;
  onBrakeStart: () => void;
  onBrakeEnd: () => void;
  onSteerChange: (value: number) => void;
  onFireStart: () => void;
  onFireEnd: () => void;
  onActivateShield: () => void;
  onActivateElectricShield: () => void;
  keyboardSteerValue?: number;
  isAccelerating: boolean;
  isBraking: boolean;
  disabled?: boolean;
}

type ButtonPalette = 'blue' | 'red' | 'emerald' | 'amber' | 'cyan' | 'violet' | 'slate';

const PALETTE_CLASSES: Record<
  ButtonPalette,
  { active: string; idle: string; border: string }
> = {
  blue: {
    active: 'bg-[#0284c7] scale-95 ring-2 ring-[#38bdf8]/80 shadow-inner',
    idle: 'bg-gradient-to-b from-[#0ea5e9]/90 to-[#0369a1]/95 hover:brightness-110 active:scale-95',
    border: 'border-sky-300/35',
  },
  red: {
    active: 'bg-[#be123c] scale-95 ring-2 ring-[#fb7185]/80 shadow-inner',
    idle: 'bg-gradient-to-b from-[#f43f5e]/90 to-[#9f1239]/95 hover:brightness-110 active:scale-95',
    border: 'border-rose-300/35',
  },
  emerald: {
    active: 'bg-[#0f766e] scale-95 ring-2 ring-[#34d399]/80 shadow-inner',
    idle: 'bg-gradient-to-b from-[#10b981]/92 to-[#0f766e]/95 hover:brightness-110 active:scale-95',
    border: 'border-emerald-300/40',
  },
  amber: {
    active: 'bg-[#0e7490] scale-95 ring-2 ring-[#a5f3fc]/90 shadow-inner',
    idle: 'bg-gradient-to-b from-[#0891b2]/92 to-[#155e75]/95 hover:brightness-110 active:scale-95',
    border: 'border-amber-200/45',
  },
  cyan: {
    active: 'bg-[#0891b2] scale-95 ring-2 ring-[#67e8f9]/90 shadow-[0_0_20px_rgba(34,211,238,0.6)]',
    idle: 'bg-gradient-to-b from-[#06b6d4]/95 to-[#0e7490]/95 hover:brightness-110 active:scale-95',
    border: 'border-cyan-200/60',
  },
  violet: {
    active: 'bg-[#0891b2] scale-95 ring-2 ring-[#e879f9]/90 shadow-[0_0_22px_rgba(192,132,252,0.65)]',
    idle: 'bg-gradient-to-b from-[#0e7490]/92 to-[#581c87]/95 hover:brightness-110 active:scale-95',
    border: 'border-purple-200/50',
  },
  slate: {
    active: 'bg-[#1e293b]',
    idle: 'bg-[#0f172a]/85 text-slate-400',
    border: 'border-white/15',
  },
};

export const Controls: React.FC<ControlsProps> = ({
  controlMode,
  vehicleId = 'race_41',
  raceSessionId = 0,
  currentSpeed,
  maxBoostedSpeed,
  isBoosting,
  boostLevel,
  ammo,
  maxAmmo,
  weaponLabel = 'سلاح',
  shieldCharges,
  shieldTimer,
  electricShieldCharges,
  electricShieldTimer,
  isFiring = false,
  onAccelerateStart,
  onAccelerateEnd,
  onBrakeStart,
  onBrakeEnd,
  onSteerChange,
  onFireStart,
  onFireEnd,
  onActivateShield,
  onActivateElectricShield,
  keyboardSteerValue = 0,
  isAccelerating,
  isBraking,
  disabled = false,
}) => {
  const hadShieldRef = useRef<boolean>(false);
  const lastShieldTriggerMsRef = useRef<number>(0);
  const lastElectricTriggerMsRef = useRef<number>(0);

  useEffect(() => {
    hadShieldRef.current = false;
  }, [raceSessionId]);

  if (shieldCharges > 0 || shieldTimer > 0) {
    hadShieldRef.current = true;
  }

  const protectionShieldState: ProtectionShieldUiState =
    shieldTimer > 0
      ? 'ACTIVE'
      : shieldCharges > 0
      ? 'AVAILABLE'
      : hadShieldRef.current
      ? 'EXPIRED'
      : 'NOT_COLLECTED';

  const handleContextMenu = (e: React.MouseEvent) => e.preventDefault();

  const capturePointer = (e: React.PointerEvent<HTMLButtonElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture fallback
    }
  };

  const releasePointer = (e: React.PointerEvent<HTMLButtonElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const triggerProtectionShield = () => {
    if (disabled || protectionShieldState !== 'AVAILABLE') return;
    const now = performance.now();
    if (now - lastShieldTriggerMsRef.current < 160) return;
    lastShieldTriggerMsRef.current = now;
    onActivateShield();
  };

  const triggerElectricShield = () => {
    if (disabled || electricShieldCharges <= 0 || electricShieldTimer > 0) return;
    const now = performance.now();
    if (now - lastElectricTriggerMsRef.current < 160) return;
    lastElectricTriggerMsRef.current = now;
    onActivateElectricShield();
  };

  const buttonClass = (active: boolean, palette: ButtonPalette, extra: string = '') => {
    const p = PALETTE_CLASSES[palette];
    return `relative rounded-2xl flex flex-col items-center justify-center font-bold shadow-[0_8px_22px_rgba(0,0,0,0.45)] backdrop-blur-sm transition-all duration-75 select-none touch-none border text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
      p.border
    } ${active ? p.active : p.idle} ${extra}`;
  };

  const hasElectricShieldBtn = electricShieldCharges > 0 || electricShieldTimer > 0;
  const noAmmo = ammo <= 0;

  const shieldPalette: ButtonPalette =
    protectionShieldState === 'AVAILABLE' || protectionShieldState === 'ACTIVE'
      ? 'cyan'
      : 'slate';
  const shieldCanTap = !disabled && protectionShieldState === 'AVAILABLE';

  const renderCombatButtons = (compact: boolean) => (
    <div className="flex flex-col items-end gap-2.5 sm:gap-3">
      {/* Shield Row: Dedicated Protection Shield (4 explicit states) + Electric Shield */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={!shieldCanTap && protectionShieldState !== 'ACTIVE'}
          aria-disabled={!shieldCanTap}
          data-shield-state={protectionShieldState}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerProtectionShield();
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerProtectionShield();
          }}
          className={buttonClass(
            protectionShieldState === 'ACTIVE',
            shieldPalette,
            `${
              compact
                ? 'min-w-[50px] min-h-[48px] px-2 py-1'
                : 'min-w-[56px] min-h-[50px] px-2.5 py-1'
            } ${
              protectionShieldState === 'AVAILABLE'
                ? 'ring-2 ring-cyan-300/80 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                : protectionShieldState === 'ACTIVE'
                ? 'opacity-100 cursor-default'
                : 'opacity-55'
            }`
          )}
          aria-label="الدرع الواقي"
          title="تفعيل الدرع الواقي (E)"
        >
          <Shield
            className={`w-4 h-4 ${
              protectionShieldState === 'ACTIVE'
                ? 'animate-pulse text-white'
                : protectionShieldState === 'AVAILABLE'
                ? 'text-cyan-100'
                : 'text-slate-400'
            }`}
          />
          <span className="font-arabic text-[9px] leading-none mt-0.5">
            {protectionShieldState === 'ACTIVE'
              ? `${Math.ceil(shieldTimer)}ث`
              : protectionShieldState === 'AVAILABLE'
              ? `درع ×${shieldCharges}`
              : protectionShieldState === 'EXPIRED'
              ? 'منتهي'
              : 'غير متاح'}
          </span>
        </button>

        {hasElectricShieldBtn && (
          <button
            type="button"
            disabled={
              disabled ||
              (electricShieldCharges <= 0 && electricShieldTimer <= 0) ||
              electricShieldTimer > 0
            }
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              triggerElectricShield();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              triggerElectricShield();
            }}
            className={buttonClass(
              electricShieldTimer > 0,
              'violet',
              compact
                ? 'min-w-[48px] min-h-[48px] px-2 py-1'
                : 'min-w-[54px] min-h-[50px] px-2.5 py-1'
            )}
            aria-label="تفعيل الدرع الكهربائي"
            title="تفعيل الدرع الكهربائي (Q)"
          >
            <Zap
              className={`w-4 h-4 ${electricShieldTimer > 0 ? 'animate-pulse fill-current' : ''}`}
            />
            <span className="font-telemetry text-[10px] leading-none mt-0.5">
              {electricShieldTimer > 0
                ? `${Math.ceil(electricShieldTimer)}s`
                : `×${electricShieldCharges}`}
            </span>
          </button>
        )}
      </div>

      {/* Weapon Fire + Ammo Badge */}
      <button
        type="button"
        disabled={disabled || noAmmo}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled && !noAmmo) {
            capturePointer(e);
            onFireStart();
          }
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          e.stopPropagation();
          releasePointer(e);
          onFireEnd();
        }}
        onPointerCancel={(e) => {
          e.preventDefault();
          onFireEnd();
        }}
        onLostPointerCapture={() => onFireEnd()}
        className={buttonClass(
          isFiring,
          noAmmo ? 'red' : 'amber',
          compact
            ? 'min-w-[58px] min-h-[54px] px-2.5 py-1.5'
            : 'min-w-[64px] min-h-[58px] px-3 py-1.5'
        )}
        aria-label={`إطلاق ${weaponLabel}`}
        title={`إطلاق (${weaponLabel})`}
      >
        <Crosshair className="w-5 h-5" />
        <span className="text-[10px] font-arabic leading-none mt-0.5">إطلاق</span>
        <span
          dir="ltr"
          className={`font-telemetry text-[10px] font-extrabold leading-none mt-0.5 px-1.5 py-0.5 rounded bg-black/45 ${
            noAmmo ? 'text-rose-300' : 'text-amber-200'
          }`}
        >
          {ammo}/{maxAmmo}
        </span>
      </button>
    </div>
  );

  // --- STANDARD MODE (DRIVER PERSPECTIVE): Standardized Steering Wheel + Brake LEFT, Combat & Gas RIGHT ---
  return (
    <div
      dir="ltr"
      className="absolute bottom-0 inset-x-0 px-safe pb-safe flex items-end justify-between gap-6 pointer-events-none select-none z-20"
      onContextMenu={handleContextMenu}
    >
      <div className="pointer-events-auto flex items-end gap-4">
        <SteeringWheel
          vehicleId={vehicleId}
          onSteerChange={onSteerChange}
          keyboardSteerValue={keyboardSteerValue}
          disabled={disabled}
        />

        <button
          type="button"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!disabled) {
              capturePointer(e);
              onBrakeStart();
            }
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            e.stopPropagation();
            releasePointer(e);
            onBrakeEnd();
          }}
          onPointerCancel={(e) => {
            e.preventDefault();
            onBrakeEnd();
          }}
          onLostPointerCapture={() => onBrakeEnd()}
          className={buttonClass(
            isBraking,
            'red',
            'w-[clamp(56px,9dvw,72px)] h-[clamp(62px,17dvh,88px)] min-w-[56px] min-h-[54px] mb-1'
          )}
          aria-label="فرامل"
        >
          <ArrowDown className="w-5 h-5" />
          <span className="text-[11px] font-arabic">فرامل</span>
        </button>
      </div>

      <div className="pointer-events-auto flex items-end gap-4 sm:gap-5">
        {renderCombatButtons(false)}

        <button
          type="button"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!disabled) {
              capturePointer(e);
              onAccelerateStart();
            }
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            e.stopPropagation();
            releasePointer(e);
            onAccelerateEnd();
          }}
          onPointerCancel={(e) => {
            e.preventDefault();
            onAccelerateEnd();
          }}
          onLostPointerCapture={() => onAccelerateEnd()}
          className={buttonClass(
            isAccelerating,
            'emerald',
            'w-[var(--ctrl-pedal-w)] h-[var(--ctrl-pedal-h)] min-w-[68px] min-h-[96px]'
          )}
          aria-label="بنزين"
        >
          <ArrowUp className="w-[clamp(28px,8dvh,42px)] h-[clamp(28px,8dvh,42px)]" />
          <span className="text-[clamp(0.85rem,3.6dvh,1.1rem)] font-arabic">بنزين</span>
        </button>
      </div>
    </div>
  );
};

