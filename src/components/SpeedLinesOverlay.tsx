import React from 'react';
import { SpeedBlurKind } from '../game/speedBlur';

interface SpeedLinesOverlayProps {
  intensity: number;
  kind: SpeedBlurKind;
}

interface RadialNeedle {
  angleDeg: number;
  innerR: number;
  outerR: number;
  width: number;
  delaySec: number;
  durationSec: number;
  colorIndex: number;
}

// Precomputed 32 tapered anime/arcade motion lines strictly around the outer viewport rim
// so the central runner, road lanes, and obstacles remain 100% unobstructed.
const RADIAL_NEEDLES: RadialNeedle[] = Array.from({ length: 32 }, (_, idx) => {
  const baseAngle = (idx / 32) * 360;
  // Subtle organic angular jitter while maintaining full 360-degree radial framing
  const jitter = ((idx * 37) % 7) - 3;
  const angleDeg = baseAngle + jitter * 0.7;
  // Keep vertical center-top/bottom slightly wider open so HUD & runner stay crystal sharp
  const rad = (angleDeg * Math.PI) / 180;
  const verticalBias = Math.abs(Math.sin(rad));
  const innerR = 34 + verticalBias * 10 + (idx % 3) * 4.5;
  const outerR = 78 + (idx % 2) * 8;
  const width = idx % 4 === 0 ? 1.55 : idx % 2 === 0 ? 1.05 : 0.72;
  const durationSec = 0.26 + (idx % 5) * 0.045;
  const delaySec = -((idx * 0.07) % durationSec);
  return {
    angleDeg,
    innerR,
    outerR,
    width,
    delaySec,
    durationSec,
    colorIndex: idx % 3,
  };
});

const PALETTE_BY_KIND: Record<Exclude<SpeedBlurKind, 'none'>, [string, string, string]> = {
  kadak: ['#fff7ed', '#fde047', '#fb923c'],
  turbo: ['#ffffff', '#fde047', '#f97316'],
  tea_rush: ['#fffbeb', '#fcd34d', '#f59e0b'],
};

export const SpeedLinesOverlay: React.FC<SpeedLinesOverlayProps> = ({ intensity, kind }) => {
  if (intensity <= 0.015 || kind === 'none') {
    return null;
  }

  const clamped = Math.max(0, Math.min(1, intensity));
  const palette = PALETTE_BY_KIND[kind];
  const blurPx = (clamped * 3.0).toFixed(2);
  const glowTint =
    kind === 'tea_rush'
      ? `rgba(245, 158, 11, ${(clamped * 0.22).toFixed(3)})`
      : `rgba(251, 146, 60, ${(clamped * 0.28).toFixed(3)})`;

  return (
    <div
      aria-hidden="true"
      data-speed-blur-active="true"
      data-speed-blur-kind={kind}
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {/* Peripheral radial speed-blur layer: blurs passing buildings at edges while keeping center 100% sharp */}
      <div
        className="absolute inset-0"
        style={{
          backdropFilter: `blur(${blurPx}px)`,
          WebkitBackdropFilter: `blur(${blurPx}px)`,
          maskImage:
            'radial-gradient(ellipse 58% 54% at 50% 47%, transparent 56%, rgba(0,0,0,0.85) 86%, black 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 58% 54% at 50% 47%, transparent 56%, rgba(0,0,0,0.85) 86%, black 100%)',
        }}
      />

      {/* Warm saffron/chai acceleration vignette strictly around outer rim */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 62% 58% at 50% 48%, transparent 58%, ${glowTint} 100%)`,
        }}
      />

      {/* Crisp radial arcade motion lines streaming outward from the vanishing point */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        style={{ opacity: Math.min(0.92, clamped * 0.94) }}
      >
        <g transform="translate(50 45)">
          {RADIAL_NEEDLES.map((needle, idx) => {
            const fill = palette[needle.colorIndex];
            const tipHalf = needle.width * 0.5;
            // Tapered triangular needle pointing inward toward the vanishing point, thick toward screen edge
            const points = `${needle.innerR},0 ${needle.outerR},${-tipHalf} ${needle.outerR},${tipHalf}`;
            return (
              <g key={idx} transform={`rotate(${needle.angleDeg.toFixed(1)})`}>
                <polygon
                  points={points}
                  fill={fill}
                  className="speed-line-streak"
                  style={{
                    animationDuration: `${needle.durationSec.toFixed(3)}s`,
                    animationDelay: `${needle.delaySec.toFixed(3)}s`,
                  }}
                />
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
