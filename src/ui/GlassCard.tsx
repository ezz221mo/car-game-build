/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { HR_EASE } from './motion';

export interface GlassCardProps {
  children: React.ReactNode;
  /** Elevation: 1 = flat tile, 2 = floating card, 3 = hero panel with glow. */
  depth?: 1 | 2 | 3;
  /** Accent colour for the top hairline and hover glow. */
  accent?: string;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  /** Adds press feedback; on by default when onClick is provided. */
  interactive?: boolean;
  selected?: boolean;
  disabled?: boolean;
}

const DEPTH_STYLES: Record<1 | 2 | 3, React.CSSProperties> = {
  1: {
    background: 'linear-gradient(160deg, rgba(19,26,36,0.72) 0%, rgba(11,16,24,0.86) 100%)',
    boxShadow: '0 1px 0 rgba(255,255,255,0.05) inset, 0 8px 20px -16px rgba(0,0,0,0.9)',
  },
  2: {
    background: 'linear-gradient(160deg, rgba(23,32,45,0.78) 0%, rgba(11,16,24,0.92) 100%)',
    boxShadow:
      '0 1px 0 rgba(255,255,255,0.07) inset, 0 18px 34px -22px rgba(0,0,0,0.95), 0 2px 6px -2px rgba(0,0,0,0.6)',
  },
  3: {
    background: 'linear-gradient(160deg, rgba(26,37,52,0.86) 0%, rgba(9,14,22,0.96) 100%)',
    boxShadow:
      '0 1px 0 rgba(255,255,255,0.09) inset, 0 30px 60px -30px rgba(0,0,0,1), 0 4px 10px -4px rgba(0,0,0,0.7)',
  },
};

/**
 * Layered glass card: blurred backdrop, hairline border, optional accent
 * hairline, and a light press/hover response. Used by every redesigned screen.
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  depth = 2,
  accent = '#22d3ee',
  className = '',
  style,
  onClick,
  interactive,
  selected = false,
  disabled = false,
}) => {
  const [pressed, setPressed] = React.useState(false);
  const isInteractive = interactive ?? Boolean(onClick);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border backdrop-blur-xl ${className}`}
      onClick={disabled ? undefined : onClick}
      onPointerDown={isInteractive && !disabled ? () => setPressed(true) : undefined}
      onPointerUp={isInteractive && !disabled ? () => setPressed(false) : undefined}
      onPointerLeave={isInteractive && !disabled ? () => setPressed(false) : undefined}
      style={{
        ...DEPTH_STYLES[depth],
        borderColor: selected ? accent : 'rgba(255,255,255,0.10)',
        transform: pressed ? 'scale(0.985)' : 'scale(1)',
        transition: `transform 220ms ${HR_EASE}, border-color 220ms ${HR_EASE}, box-shadow 260ms ${HR_EASE}`,
        boxShadow: selected
          ? `${DEPTH_STYLES[depth].boxShadow}, 0 0 0 1px ${accent}55, 0 18px 40px -26px ${accent}aa`
          : DEPTH_STYLES[depth].boxShadow,
        cursor: isInteractive && !disabled ? 'pointer' : undefined,
        opacity: disabled ? 0.5 : 1,
        ...style,
      }}
    >
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px"
        style={{
          background: `linear-gradient(90deg, transparent, ${accent}${selected ? 'cc' : '55'}, transparent)`,
        }}
      />
      {children}
    </div>
  );
};

export interface StatChipProps {
  label: string;
  value: string;
  accent?: string;
  icon?: React.ReactNode;
  ltr?: boolean;
}

export const StatChip: React.FC<StatChipProps> = ({ label, value, accent = '#22d3ee', icon, ltr }) => (
  <GlassCard depth={1} accent={accent} className="px-2.5 py-1.5">
    <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-slate-300/80">
      {icon}
      <span>{label}</span>
    </div>
    <div
      dir={ltr ? 'ltr' : 'rtl'}
      className="mt-0.5 text-center font-telemetry text-[13px] font-black tabular-nums"
      style={{ color: accent }}
    >
      {value}
    </div>
  </GlassCard>
);
