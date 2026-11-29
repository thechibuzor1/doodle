import type { Stroke, View } from '../types';
import { drawGrid } from './grid';

export type DrawOptions = {
  background: string;
  grid: boolean;
  gridColor: string;
};

export function drawStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  dpr: number,
  view: View,
  options: DrawOptions
) {
  const { width, height } = ctx.canvas;

  // ---- Layer 1: background + grid ----
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = width;
  bgCanvas.height = height;
  const bgCtx = bgCanvas.getContext('2d');
  if (!bgCtx) return;

  bgCtx.setTransform(1, 0, 0, 1, 0, 0);
  bgCtx.fillStyle = options.background;
  bgCtx.fillRect(0, 0, width, height);

  if (options.grid) {
    drawGrid(bgCtx, view, dpr, options.gridColor);
  }

  // ---- Layer 2: strokes (eraser uses destination-out HERE ONLY) ----
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = width;
  inkCanvas.height = height;
  const inkCtx = inkCanvas.getContext('2d');
  if (!inkCtx) return;

  const { scale, offsetX, offsetY } = view;
  inkCtx.setTransform(
    dpr * scale, 0,
    0, dpr * scale,
    dpr * offsetX, dpr * offsetY
  );
  inkCtx.lineCap = 'round';
  inkCtx.lineJoin = 'round';

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;

    inkCtx.globalCompositeOperation = stroke.eraser
      ? 'destination-out'
      : 'source-over';
    inkCtx.strokeStyle = stroke.color;
    inkCtx.fillStyle = stroke.color;
    inkCtx.lineWidth = stroke.width;

    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      inkCtx.beginPath();
      inkCtx.arc(p.x, p.y, stroke.width / 2, 0, Math.PI * 2);
      inkCtx.fill();
      continue;
    }

    inkCtx.beginPath();
    inkCtx.moveTo(stroke.points[0].x, stroke.points[0].y);

    if (stroke.points.length === 2) {
      inkCtx.lineTo(stroke.points[1].x, stroke.points[1].y);
    } else {
      for (let i = 1; i < stroke.points.length - 1; i++) {
        const p = stroke.points[i];
        const next = stroke.points[i + 1];
        const mid = { x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 };
        inkCtx.quadraticCurveTo(p.x, p.y, mid.x, mid.y);
      }
      const last = stroke.points[stroke.points.length - 1];
      inkCtx.lineTo(last.x, last.y);
    }
    inkCtx.stroke();
  }
  inkCtx.globalCompositeOperation = 'source-over';

  // ---- Layer 3: composite ----
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(bgCanvas, 0, 0);
  ctx.drawImage(inkCanvas, 0, 0);
}