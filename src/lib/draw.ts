import type { Stroke, View } from "../types";
import { drawGrid } from "./grid";
import {
  renderPen,
  renderMarker,
  renderHighlighter,
  renderPencil,
  renderCalligraphy,
} from "./brushes";

export type DrawOptions = {
  background: string;
  grid: boolean;
  gridColor: string;
  traceImage?: HTMLImageElement | null;
  traceRect?: { worldX: number; worldY: number; worldW: number; worldH: number };
  traceOpacity?: number;
};

export function drawStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  dpr: number,
  view: View,
  options: DrawOptions,
) {
  const { width, height } = ctx.canvas;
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

  const { scale, offsetX, offsetY } = view;

  // ---- Background ----
  bgCtx.setTransform(1, 0, 0, 1, 0, 0);
  bgCtx.fillStyle = options.background;
  bgCtx.fillRect(0, 0, width, height);
  if (options.grid) drawGrid(bgCtx, view, dpr, options.gridColor);

  if (
    options.traceImage &&
    options.traceRect &&
    options.traceImage.complete &&
    options.traceImage.naturalWidth > 0
  ) {
    bgCtx.save();
    bgCtx.globalAlpha = options.traceOpacity ?? 0.5;
    bgCtx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    bgCtx.drawImage(
      options.traceImage,
      options.traceRect.worldX,
      options.traceRect.worldY,
      options.traceRect.worldW,
      options.traceRect.worldH,
    );
    bgCtx.restore();
  }

  // ---- Ink ----
  inkCtx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
  inkCtx.lineCap = "round";
  inkCtx.lineJoin = "round";

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;

    inkCtx.globalCompositeOperation = stroke.eraser
      ? "destination-out"
      : "source-over";
    inkCtx.strokeStyle = stroke.color;
    inkCtx.fillStyle = stroke.color;

    if (stroke.eraser) {
      renderPen(inkCtx, stroke);
      continue;
    }

    switch (stroke.brushType ?? "pen") {
      case "marker":
        renderMarker(inkCtx, stroke);
        break;
      case "highlighter":
        renderHighlighter(inkCtx, stroke);
        break;
      case "pencil":
        renderPencil(inkCtx, stroke);
        break;
      case "calligraphy":
        renderCalligraphy(inkCtx, stroke);
        break;
      case "pen":
      default:
        renderPen(inkCtx, stroke);
    }
  }
  inkCtx.globalCompositeOperation = "source-over";

  // ---- Composite ----
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(bgCanvas, 0, 0);
  ctx.drawImage(inkCanvas, 0, 0);
}