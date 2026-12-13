/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Reveal, ScreenTransition, useParallax } from './motion';

export interface ScreenShellProps {
  screenKey: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** Vertical rhythm for the content column. */
  contentClassName?: string;
  accent?: string;
}

/**
 * The frame every redesigned screen shares: parallax backdrop, floating header,
 * staggered content, and a docked footer for the primary action.
 */
export const ScreenShell: React.FC<ScreenShellProps> = ({
  screenKey,
  eyebrow,
  title,
  subtitle,
  onBack,
  right,
  footer,
  children,
  contentClassName = '',
  accent = '#22d3ee',
}) => {
  const parallax = useParallax(18);

  return (
    <div
      dir="rtl"
      className="relative flex h-full w-full flex-col overflow-hidden"
      onPointerMove={parallax.onPointerMove}
      onPointerLeave={parallax.onPointerLeave}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 hr-bg-stage" />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 right-[-10%] h-[42vh] w-[42vh] rounded-full opacity-40 blur-3xl"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${accent}55, transparent 65%)`,
          transform: `translate3d(${parallax.offset.x}px, ${parallax.offset.y}px, 0)`,
          transition: 'transform 600ms cubic-bezier(0.22,1,0.36,1)',
        }}
      />

      <ScreenTransition screenKey={screenKey} className="relative z-10 flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-start gap-2 px-3 pt-2.5 pb-1.5 sm:px-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="hr-icon-btn mt-0.5 shrink-0"
              aria-label="رجوع"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
          <Reveal index={0} y={12} className="min-w-0 flex-1">
            {eyebrow && (
              <span className="block text-[10px] font-black tracking-[0.22em]" style={{ color: accent }}>
                {eyebrow}
              </span>
            )}
            <h1 className="truncate text-[clamp(1rem,2.9dvh,1.45rem)] font-black leading-tight text-white">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 truncate text-[clamp(0.62rem,1.8dvh,0.8rem)] text-slate-300/85">{subtitle}</p>
            )}
          </Reveal>
          {right && <Reveal index={1} y={10} className="shrink-0">{right}</Reveal>}
        </header>

        <div className={`min-h-0 flex-1 overflow-y-auto px-3 pb-2 sm:px-4 ${contentClassName}`}>{children}</div>

        {footer && (
          <Reveal index={9} y={14} delay={80} className="relative z-10 shrink-0 px-3 pb-2.5 pt-1 sm:px-4">
            {footer}
          </Reveal>
        )}
      </ScreenTransition>
    </div>
  );
};
