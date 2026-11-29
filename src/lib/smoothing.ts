export type Point = { x: number; y: number };

/**
 * 1€ filter (One Euro filter) for 2D points.
 * https://cristal.univ-lille.fr/~casiez/1euro/
 *
 * - minCutoff: lower = smoother at rest, but laggier. Typical: 1.0
 * - beta:      higher = more responsive at speed. Typical: 0.007
 * - dCutoff:   derivative cutoff. Leave at 1.0.
 */
export class OneEuroPointFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;

  private xPrev: Point | null = null;
  private dxPrev: Point = { x: 0, y: 0 };
  private tPrev = 0;

  constructor(minCutoff = 1.0, beta = 0.007, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(point: Point, t: number): Point {
    if (this.xPrev === null) {
      this.xPrev = { ...point };
      this.tPrev = t;
      return { ...point };
    }
    const dt = Math.max(1e-3, (t - this.tPrev) / 1000); // seconds
    this.tPrev = t;

    // Filtered derivative of the input.
    const aD = this.alpha(this.dCutoff, dt);
    const dxRaw = { x: (point.x - this.xPrev.x) / dt, y: (point.y - this.xPrev.y) / dt };
    this.dxPrev = {
      x: aD * dxRaw.x + (1 - aD) * this.dxPrev.x,
      y: aD * dxRaw.y + (1 - aD) * this.dxPrev.y,
    };
    const speed = Math.hypot(this.dxPrev.x, this.dxPrev.y);

    // Adaptive cutoff: faster → higher cutoff → less smoothing.
    const cutoff = this.minCutoff + this.beta * speed;
    const a = this.alpha(cutoff, dt);

    const filtered: Point = {
      x: a * point.x + (1 - a) * this.xPrev.x,
      y: a * point.y + (1 - a) * this.xPrev.y,
    };
    this.xPrev = filtered;
    return filtered;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = { x: 0, y: 0 };
    this.tPrev = 0;
  }
}