/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { VehicleDesignId } from '../game/vehicles';
import { drawToonCarRear } from '../game/carArt';

interface VehiclePreviewProps {
  vehicleId: VehicleDesignId;
  scale?: number;
  className?: string;
  teamColorHex?: string;
  teamSecondaryHex?: string;
  teamLightHex?: string;
}

/**
 * Renders the exact in-game stylized 2.5D vehicle sprite for any of the 12 vehicles
 * at an undistorted aspect ratio, optionally overridden with Team Color paint while preserving chassis silhouette.
 */
export const VehiclePreview: React.FC<VehiclePreviewProps> = ({
  vehicleId,
  scale = 1.25,
  className = 'w-20 h-[112px]',
  teamColorHex,
  teamSecondaryHex,
  teamLightHex,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 200;
    const h = 140;
    canvas.width = w;
    canvas.height = h;

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;

    drawToonCarRear(
      ctx,
      {
        id: 'player',
        vehicleId,
        engineVibe: 0,
        isBlinking: false,
        blinkTimer: 0,
        impactTimer: 0,
        teamColorHex,
        teamSecondaryHex,
        teamLightHex,
      } as any,
      w / 2,
      h - 12,
      scale * 1.75
    );
  }, [vehicleId, scale, teamColorHex, teamSecondaryHex, teamLightHex]);

  return (
    <canvas
      ref={canvasRef}
      className={`block aspect-[200/140] object-contain ${className}`}
      style={{
        // Fades the painted ground plate/shadow into the background so the car
        // reads as floating on any surface.
        maskImage: 'radial-gradient(ellipse 68% 62% at 50% 46%, #000 66%, transparent 92%)',
        WebkitMaskImage: 'radial-gradient(ellipse 68% 62% at 50% 46%, #000 66%, transparent 92%)',
      }}
    />
  );
};

