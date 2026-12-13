/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';

/** Shared motion language: soft spring-ish easing used across every screen. */
export const HR_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const HR_EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

export interface RevealProps {
  children: React.ReactNode;
  /** Position in a staggered group; each step adds ~55ms. */
  index?: number;
  /** Base delay in ms before the group starts. */
  delay?: number;
  /** Vertical travel in px. */
  y?: number;
  /** Scale start value. */
  scale?: number;
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
  /** Skip animation entirely (reduced motion, low-end devices). */
  disabled?: boolean;
}

/**
 * Fade + rise + slight scale-in on mount. Stagger a list by passing its index.
 */
export const Reveal: React.FC<RevealProps> = ({
  children,
  index = 0,
  delay = 0,
  y = 18,
  scale = 0.985,
  duration = 520,
  className = '',
  style,
  disabled = false,
}) => {
  const [shown, setShown] = useState(disabled);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (disabled) {
      setShown(true);
      return;
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [disabled]);

  const wait = delay + index * 55;

  return (
    <div
      className={className}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? 'translate3d(0,0,0) scale(1)' : `translate3d(0,${y}px,0) scale(${scale})`,
        filter: shown ? 'blur(0px)' : 'blur(6px)',
        transition: `opacity ${duration}ms ${HR_EASE} ${wait}ms, transform ${duration}ms ${HR_EASE} ${wait}ms, filter ${duration}ms ${HR_EASE} ${wait}ms`,
        willChange: shown ? undefined : 'opacity, transform, filter',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export interface ScreenTransitionProps {
  /** Change this when navigating; the wrapper replays its entrance. */
  screenKey: string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
}

/**
 * Enter animation for a whole screen: quick fade, small scale, and a soft lift.
 * Exit is intentionally instant (screens swap under a crossfade backdrop) so the
 * app never feels laggy when tapping fast.
 */
export const ScreenTransition: React.FC<ScreenTransitionProps> = ({
  screenKey,
  children,
  className = '',
  style,
  disabled = false,
}) => {
  const [shown, setShown] = useState(disabled);

  useEffect(() => {
    if (disabled) {
      setShown(true);
      return;
    }
    setShown(false);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, [screenKey, disabled]);

  return (
    <div
      className={className}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? 'translate3d(0,0,0) scale(1)' : 'translate3d(0,10px,0) scale(0.995)',
        transition: `opacity 320ms ${HR_EASE_OUT}, transform 420ms ${HR_EASE}`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Tracks pointer position over an element and returns a parallax offset. */
export const useParallax = (strength = 12) => {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setOffset({ x: -px * strength, y: -py * strength });
  };

  const onPointerLeave = () => setOffset({ x: 0, y: 0 });

  return { offset, onPointerMove, onPointerLeave };
};
