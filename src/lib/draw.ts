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
  const { scale, offsetX, offsetY } = view;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = options.background;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  if (options.grid) {
    drawGrid(ctx, view, dpr, options.gridColor);
  }

  ctx.setTransform(
    dpr * scale, 0,
    0, dpr * scale,
    dpr * offsetX, dpr * offsetY
  );

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;

    ctx.globalCompositeOperation = stroke.eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.width;

    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      ctx.beginPath();
      ctx.arc(p.x, p.y, stroke.width / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

    if (stroke.points.length === 2) {
      ctx.lineTo(stroke.points[1].x, stroke.points[1].y);
    } else {
      for (let i = 1; i < stroke.points.length - 1; i++) {
        const p = stroke.points[i];
        const next = stroke.points[i + 1];
        const mid = { x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 };
        ctx.quadraticCurveTo(p.x, p.y, mid.x, mid.y);
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'source-over';
}