import type { Point, Stroke, View } from "../types";
import { drawGrid } from "./grid";

export type DrawOptions = {
  background: string;
  grid: boolean;
  gridColor: string;
};

function drawSmoothPath(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  if (points.length === 2) {
    ctx.lineTo(points[1].x, points[1].y);
    return;
  }
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const next = points[i + 1];
    const mid = { x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 };
    ctx.quadraticCurveTo(p.x, p.y, mid.x, mid.y);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
}

function drawPressurePath(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  pressures: number[],
  baseWidth: number,
) {
  // Each segment i→i+1 gets width = average of the two endpoint pressures.
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const w = baseWidth * ((pressures[i] + pressures[i + 1]) / 2);

    ctx.lineWidth = Math.max(0.1, w);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/**
 * Renders the whole scene (background + grid + strokes) into `ctx`.
 *
 * Uses a two-layer approach internally:
 *   - Layer 1 (bg):   background fill + grid. Never erased.
 *   - Layer 2 (ink):  strokes. Eraser uses destination-out here only.
 *   - Composite:      draw bg, then ink on top.
 *
 * This makes erasing reveal background+grid (not transparency, not white).
 */
export function drawStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  dpr: number,
  view: View,
  options: DrawOptions,
) {
  const { width, height } = ctx.canvas;

  // Create two reusable offscreen canvases. Cheap to allocate once per frame
  // at these sizes; much simpler than caching and invalidating.
  const bgCanvas = document.createElement("canvas");
  bgCanvas.width = width;
  bgCanvas.height = height;
  const bgCtx = bgCanvas.getContext("2d");
  if (!bgCtx) return;

  const inkCanvas = document.createElement("canvas");
  inkCanvas.width = width;
  inkCanvas.height = height;
  const inkCtx = inkCanvas.getContext("2d");
  if (!inkCtx) return;

  // ---- 1. Background layer ----
  bgCtx.setTransform(1, 0, 0, 1, 0, 0);
  bgCtx.fillStyle = options.background;
  bgCtx.fillRect(0, 0, width, height);

  if (options.grid) {
    drawGrid(bgCtx, view, dpr, options.gridColor);
  }

  // ---- 2. Ink layer ----
  const { scale, offsetX, offsetY } = view;
  inkCtx.setTransform(
    dpr * scale,
    0,
    0,
    dpr * scale,
    dpr * offsetX,
    dpr * offsetY,
  );
  inkCtx.lineCap = "round";
  inkCtx.lineJoin = "round";

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;

    inkCtx.globalCompositeOperation = stroke.eraser
      ? "destination-out"
      : "source-over";
    inkCtx.strokeStyle = stroke.color;
    inkCtx.fillStyle = stroke.color;
    inkCtx.lineCap = "round";
    inkCtx.lineJoin = "round";

    // Single-point stroke: dot.
    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      inkCtx.lineWidth = stroke.width;
      inkCtx.beginPath();
      inkCtx.arc(p.x, p.y, stroke.width / 2, 0, Math.PI * 2);
      inkCtx.fill();
      continue;
    }

    const pressures = stroke.pressures;

    if (!pressures || pressures.length !== stroke.points.length) {
      // No pressure data — uniform width, use existing smooth path.
      inkCtx.lineWidth = stroke.width;
      drawSmoothPath(inkCtx, stroke.points);
      inkCtx.stroke();
    } else {
      // Pressure varies per point → draw each segment individually with its width.
      drawPressurePath(inkCtx, stroke.points, pressures, stroke.width);
    }
  }
  inkCtx.globalCompositeOperation = "source-over";

  // ---- 3. Composite ----
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(bgCanvas, 0, 0);
  ctx.drawImage(inkCanvas, 0, 0);
}
