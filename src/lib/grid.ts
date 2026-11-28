import type { View } from '../types';

const BASE_SPACING = 20;

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  view: View,
  dpr: number,
  dotColor: string
) {
  const { scale, offsetX, offsetY } = view;

  // Snap spacing so on-screen dot distance stays ~20px at every zoom.
  const k = Math.round(-Math.log2(scale));
  const spacing = BASE_SPACING * Math.pow(2, k);

  const cssW = ctx.canvas.width / dpr;
  const cssH = ctx.canvas.height / dpr;

  const worldLeft = -offsetX / scale - spacing;
  const worldTop = -offsetY / scale - spacing;
  const worldRight = (cssW - offsetX) / scale + spacing;
  const worldBottom = (cssH - offsetY) / scale + spacing;

  const startX = Math.floor(worldLeft / spacing);
  const endX = Math.ceil(worldRight / spacing);
  const startY = Math.floor(worldTop / spacing);
  const endY = Math.ceil(worldBottom / spacing);

  ctx.setTransform(
    dpr * scale, 0,
    0, dpr * scale,
    dpr * offsetX, dpr * offsetY
  );
  ctx.fillStyle = dotColor;

  const dotRadiusWorld = 1.2 / scale;

  for (let gx = startX; gx <= endX; gx++) {
    for (let gy = startY; gy <= endY; gy++) {
      ctx.beginPath();
      ctx.arc(gx * spacing, gy * spacing, dotRadiusWorld, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}