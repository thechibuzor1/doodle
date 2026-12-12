import type { Stroke, View } from "../types";
import { drawGrid } from "./grid";
import {
  renderPen,
  renderMarker,
  renderHighlighter,
  renderPencil,
  renderCalligraphy,
} from "./brushes";

function resolveColor(color: string, theme: "light" | "dark"): string {
  const c = color.toLowerCase();
  // 'ink' and old literal black both flip with theme.
  if (c === "ink" || c === "#000000" || c === "#000") {
    return theme === "light" ? "#000000" : "#ffffff";
  }
  return color;
}

export type DrawOptions = {
  background: string;
  grid: boolean;
  gridColor: string;
  traceImage?: CanvasImageSource | null;
  traceRect?: {
    worldX: number;
    worldY: number;
    worldW: number;
    worldH: number;
  };
  traceOpacity?: number;
  traceEditing?: boolean;
  theme?: "light" | "dark";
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

  if (options.traceEditing && options.traceRect) {
    const { worldX, worldY, worldW, worldH } = options.traceRect;
    inkCtx.save();
    inkCtx.setTransform(
      dpr * scale,
      0,
      0,
      dpr * scale,
      dpr * offsetX,
      dpr * offsetY,
    );
    inkCtx.strokeStyle = "rgba(59, 130, 246, 0.9)";
    inkCtx.lineWidth = 1.5 / scale; // constant screen width
    inkCtx.setLineDash([6 / scale, 4 / scale]);
    inkCtx.strokeRect(worldX, worldY, worldW, worldH);

    // Resize handle: 12px square at bottom-right (in screen space)
    const handleSize = 12 / scale;
    inkCtx.setLineDash([]);
    inkCtx.fillStyle = "rgba(59, 130, 246, 1)";
    inkCtx.fillRect(
      worldX + worldW - handleSize / 2,
      worldY + worldH - handleSize / 2,
      handleSize,
      handleSize,
    );
    inkCtx.restore();
  }

  if (options.traceImage && options.traceRect) {
    // HTMLImageElement needs a load check; canvas / video / bitmap is always ready.
    const isReady =
      options.traceImage instanceof HTMLImageElement
        ? options.traceImage.complete && options.traceImage.naturalWidth > 0
        : true;

    if (isReady) {
      bgCtx.save();
      bgCtx.globalAlpha = options.traceOpacity ?? 0.5;
      bgCtx.setTransform(
        dpr * scale,
        0,
        0,
        dpr * scale,
        dpr * offsetX,
        dpr * offsetY,
      );
      bgCtx.drawImage(
        options.traceImage,
        options.traceRect.worldX,
        options.traceRect.worldY,
        options.traceRect.worldW,
        options.traceRect.worldH,
      );
      bgCtx.restore();
    }
  }

  // ---- Ink ----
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

  const theme = options.theme ?? "light";

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    const strokeColor = resolveColor(stroke.color, theme);

    inkCtx.globalCompositeOperation = stroke.eraser
      ? "destination-out"
      : "source-over";
    inkCtx.strokeStyle = strokeColor;
    inkCtx.fillStyle = strokeColor;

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
