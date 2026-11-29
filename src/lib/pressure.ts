import type { PressureMode } from '../types';

/**
 * Map raw pressure (0–1) to a width multiplier (0–1).
 * - `off`:    always 1 (constant width)
 * - `linear`: p
 * - `ease`:   smoothstep(p, 0.1, 0.9) — clamps dead zones, avoids mush
 *
 * The result is interpolated with `pressureMin` so even p=0 draws a faint
 * line rather than nothing.
 */
export function pressureToWidth(
  pressure: number,
  mode: PressureMode,
  minFrac: number
): number {
  if (mode === 'off') return 1;

  const p = Math.max(0, Math.min(1, pressure));

  let shaped: number;
  if (mode === 'linear') {
    shaped = p;
  } else {
    // smoothstep between 0.1 and 0.9
    const t = Math.max(0, Math.min(1, (p - 0.1) / 0.8));
    shaped = t * t * (3 - 2 * t);
  }

  return minFrac + (1 - minFrac) * shaped;
}