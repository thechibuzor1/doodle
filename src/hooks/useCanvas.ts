import { useCallback, useEffect, useRef, useState } from "react";
import type {
  BrushSettings,
  Point,
  Stroke,
  View,
  Tool,
  Theme,
  TraceImage,
} from "../types";
import { drawStrokes } from "../lib/draw";
import { loadStrokes, saveStrokes } from "../lib/storage";
import { OneEuroPointFilter } from "../lib/smoothing";
import { pressureToWidth } from "../lib/pressure";
import { getImage } from "../lib/images";
import { uiState } from "../lib/uiState";

const MIN_SCALE = 0.1;
const MAX_SCALE = 16;

type PinchState = {
  distance: number;
  scale: number;
  midpoint: Point;
  offsetX: number;
  offsetY: number;
};

type DragPanState = {
  startScreen: Point;
  offsetX: number;
  offsetY: number;
};

export type CanvasOptions = {
  readOnly?: boolean;
  /** When all four are set, pan/zoom are disabled and the view is locked to fit this world rect. */
  drawRegionX?: number;
  drawRegionY?: number;
  drawRegionW?: number;
  drawRegionH?: number;
};

export function useCanvas(
  brush: BrushSettings,
  tool: Tool,
  theme: Theme,
  trace?: TraceImage | null,
  traceEditing: boolean = false,
  onTraceChange?: (next: TraceImage) => void,
  options?: CanvasOptions,
) {
  const traceImgRef = useRef<HTMLImageElement | null>(null);
  const traceStateRef = useRef<TraceImage | null>(trace ?? null);

  const filterRef = useRef(new OneEuroPointFilter(1.0, 0.007));

  const [scale, setScaleState] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

  const strokesRef = useRef<Stroke[]>(loadStrokes());
  const redoRef = useRef<Stroke[]>([]);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const viewRef = useRef<View>({ scale: 1, offsetX: 0, offsetY: 0 });

  const toolRef = useRef(tool);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);

  const traceEditingRef = useRef(traceEditing);
  useEffect(() => {
    traceEditingRef.current = traceEditing;
  }, [traceEditing]);

  const traceOnChangeRef = useRef(onTraceChange);
  useEffect(() => {
    traceOnChangeRef.current = onTraceChange;
  }, [onTraceChange]);

  const traceDragRef = useRef<
    | { mode: "move"; startScreen: Point; startTrace: TraceImage }
    | { mode: "resize"; startScreen: Point; startTrace: TraceImage }
    | null
  >(null);

  const brushRef = useRef(brush);
  useEffect(() => {
    brushRef.current = brush;
  }, [brush]);

  const pointersRef = useRef<Map<number, Point>>(new Map());
  const pinchRef = useRef<PinchState | null>(null);
  const dragPanRef = useRef<DragPanState | null>(null);
  const spaceDownRef = useRef(false);

  const [version, setVersion] = useState(0);
  const bumpVersion = useCallback(() => setVersion((v) => v + 1), []);

  const themeRef = useRef<Theme>(theme);
  const bgRef = useRef<string>(theme === "dark" ? "#0f0f0f" : "#ffffff");

  const cursorRef = useRef<HTMLDivElement>(null);
  const lastScreenPosRef = useRef<Point | null>(null);

  const penDetectedRef = useRef(false);

  // Whether the view is locked to a fixed draw region.
  const locked =
    options?.drawRegionX !== undefined &&
    options?.drawRegionY !== undefined &&
    options?.drawRegionW !== undefined &&
    options?.drawRegionH !== undefined;

  const hideCursor = () => {
    if (cursorRef.current) cursorRef.current.style.opacity = "0";
  };

  const updateCursor = useCallback((screenX?: number, screenY?: number) => {
    if (screenX !== undefined && screenY !== undefined) {
      lastScreenPosRef.current = { x: screenX, y: screenY };
    }
    const pos = lastScreenPosRef.current;
    if (!pos) return;

    const el = cursorRef.current;
    if (!el) return;

    const { scale } = viewRef.current;
    const { width } = brushRef.current;
    const isEraser = toolRef.current === "eraser";
    const sizeOnScreen = Math.max(4, width * scale);

    const inkColor =
      brushRef.current.color === "ink"
        ? themeRef.current === "dark"
          ? "#ffffff"
          : "#000000"
        : brushRef.current.color;

    el.style.opacity = "1";
    el.style.width = `${sizeOnScreen}px`;
    el.style.height = `${sizeOnScreen}px`;
    el.style.transform = `translate(${pos.x - sizeOnScreen / 2}px, ${pos.y - sizeOnScreen / 2}px)`;
    el.style.borderColor = isEraser
      ? themeRef.current === "dark"
        ? "#9ca3af"
        : "#6b7280"
      : inkColor;
    el.style.background = isEraser ? "transparent" : `${inkColor}22`;
    el.style.borderStyle = isEraser ? "dashed" : "solid";
  }, []);

  // --- Render ---
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const all = currentStrokeRef.current
      ? [...strokesRef.current, currentStrokeRef.current]
      : strokesRef.current;

    const drawImage = traceImgRef.current;

    drawStrokes(ctx, all, dpr, viewRef.current, {
      background: bgRef.current,
      grid: true,
      theme: themeRef.current,
      gridColor: themeRef.current === "dark" ? "#3a3a3a" : "#d1d5db",
      traceImage: drawImage,
      traceRect: traceStateRef.current
        ? {
            worldX: traceStateRef.current.worldX,
            worldY: traceStateRef.current.worldY,
            worldW: traceStateRef.current.worldW,
            worldH: traceStateRef.current.worldH,
          }
        : undefined,
      traceOpacity: traceStateRef.current?.opacity ?? 0.5,
      traceEditing: traceEditingRef.current,
    });
  }, []);

  const clampView = useCallback((view: View): View => {
    const canvas = canvasRef.current;
    if (!canvas) return view;
    if (strokesRef.current.length === 0) return view;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const stroke of strokesRef.current) {
      for (const p of stroke.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (!Number.isFinite(minX)) return view;

    const { scale, offsetX, offsetY } = view;
    const left = minX * scale + offsetX;
    const top = minY * scale + offsetY;
    const right = maxX * scale + offsetX;
    const bottom = maxY * scale + offsetY;

    const MARGIN = 60;

    let newOffsetX = offsetX;
    let newOffsetY = offsetY;

    if (right < MARGIN) {
      newOffsetX += MARGIN - right;
    } else if (left > cssW - MARGIN) {
      newOffsetX -= left - (cssW - MARGIN);
    }

    if (bottom < MARGIN) {
      newOffsetY += MARGIN - bottom;
    } else if (top > cssH - MARGIN) {
      newOffsetY -= top - (cssH - MARGIN);
    }

    if (newOffsetX === offsetX && newOffsetY === offsetY) return view;
    return { scale, offsetX: newOffsetX, offsetY: newOffsetY };
  }, []);

  // Load trace image when id changes
  useEffect(() => {
    if (!trace) {
      traceImgRef.current = null;
      traceStateRef.current = null;
      render();
      return;
    }
    let cancelled = false;
    (async () => {
      const blob = await getImage(trace.id);
      if (!blob || cancelled) return;
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        traceImgRef.current = img;
        URL.revokeObjectURL(url);
        render();
      };
      img.src = url;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trace?.id, render]);

  // Update position/size/opacity on every trace change
  useEffect(() => {
    traceStateRef.current = trace ?? null;
    render();
  }, [trace, render]);

  const setView = useCallback(
    (next: View) => {
      const clamped = clampView(next);
      viewRef.current = clamped;
      setScaleState(clamped.scale);
      render();
      updateCursor?.();
      bumpVersion();
    },
    [clampView, render, updateCursor, bumpVersion],
  );

  const readOnlyRef = useRef(!!options?.readOnly);
  useEffect(() => {
    readOnlyRef.current = !!options?.readOnly;
  }, [options?.readOnly]);

  // If drawRegion is set, lock the view to fit it. Re-fit on resize and stroke updates.
  useEffect(() => {
    if (!locked) return;

    const fit = () => {
      const canvas = canvasRef.current;
      if (!canvas || canvas.width === 0 || canvas.height === 0) return;

      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.width / dpr;
      const cssH = canvas.height / dpr;

      const padX = cssW < 640 ? 16 : 36;
      const padTop = 76;
      const padBottom = options?.readOnly ? 84 : 28;
      const availW = Math.max(120, cssW - padX * 2);
      const availH = Math.max(120, cssH - padTop - padBottom);

      const regX = options!.drawRegionX!;
      const regY = options!.drawRegionY!;
      const regW = options!.drawRegionW!;
      const regH = options!.drawRegionH!;

      let minX = regX;
      let minY = regY;
      let maxX = regX + regW;
      let maxY = regY + regH;

      // For read-only guesser views, frame around active strokes once drawn
      // while keeping at least half the draw region for context.
      if (options?.readOnly && strokesRef.current.length > 0) {
        let sMinX = Infinity,
          sMinY = Infinity,
          sMaxX = -Infinity,
          sMaxY = -Infinity;
        for (const stroke of strokesRef.current) {
          for (const p of stroke.points) {
            if (p.x < sMinX) sMinX = p.x;
            if (p.y < sMinY) sMinY = p.y;
            if (p.x > sMaxX) sMaxX = p.x;
            if (p.y > sMaxY) sMaxY = p.y;
          }
        }
        if (Number.isFinite(sMinX)) {
          const margin = 120;
          const boxW = Math.max(regW * 0.5, sMaxX - sMinX + margin * 2);
          const boxH = Math.max(regH * 0.5, sMaxY - sMinY + margin * 2);
          const cx = (sMinX + sMaxX) / 2;
          const cy = (sMinY + sMaxY) / 2;
          minX = cx - boxW / 2;
          minY = cy - boxH / 2;
          maxX = cx + boxW / 2;
          maxY = cy + boxH / 2;
        }
      }

      const w = Math.max(1, maxX - minX);
      const h = Math.max(1, maxY - minY);
      const fitScale = Math.min(availW / w, availH / h);
      const offsetX = padX + availW / 2 - ((minX + maxX) / 2) * fitScale;
      const offsetY = padTop + availH / 2 - ((minY + maxY) / 2) * fitScale;

      viewRef.current = { scale: fitScale, offsetX, offsetY };
      setScaleState(fitScale);
      render();
    };

    fit();

    let raf = 0;
    const retry = () => {
      const canvas = canvasRef.current;
      if (!canvas || canvas.width === 0) {
        raf = requestAnimationFrame(retry);
        return;
      }
      fit();
    };
    retry();

    const canvasEl = canvasRef.current;
    const ro =
      typeof ResizeObserver !== "undefined" && canvasEl
        ? new ResizeObserver(() => fit())
        : null;
    if (ro && canvasEl) ro.observe(canvasEl);

    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    locked,
    options?.drawRegionX,
    options?.drawRegionY,
    options?.drawRegionW,
    options?.drawRegionH,
    version,
    render,
  ]);

  const jumpTo = useCallback(
    (worldX: number, worldY: number) => {
      if (locked) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.width / dpr;
      const cssH = canvas.height / dpr;
      const { scale } = viewRef.current;

      setView({
        scale,
        offsetX: cssW / 2 - worldX * scale,
        offsetY: cssH / 2 - worldY * scale,
      });
    },
    [setView, locked],
  );

  // Theme effect
  useEffect(() => {
    themeRef.current = theme;
    bgRef.current = theme === "dark" ? "#0f0f0f" : "#ffffff";
    render();
  }, [theme, render]);

  const persist = useCallback(() => {
    saveStrokes(strokesRef.current);
  }, []);

  const undo = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    const last = strokesRef.current.pop();
    bumpVersion();
    if (last) redoRef.current.push(last);
    persist();
    render();
  }, [persist, render, bumpVersion]);

  const redo = useCallback(() => {
    if (redoRef.current.length === 0) return;
    const next = redoRef.current.pop();
    if (next) strokesRef.current.push(next);
    bumpVersion();
    persist();
    render();
  }, [persist, render, bumpVersion]);

  function download(canvas: HTMLCanvasElement) {
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `doodle-${Date.now()}.png`;
    a.click();
  }

  const resetPointerState = useCallback(() => {
    pointersRef.current.clear();
    pinchRef.current = null;
    dragPanRef.current = null;
    currentStrokeRef.current = null;
    traceDragRef.current = null;
  }, []);

  // Setup
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let resizeHandler: (() => void) | null = null;
    let activeCanvas: HTMLCanvasElement | null = null;

    const setup = () => {
      if (cancelled) return;

      const canvas = canvasRef.current;
      if (!canvas) {
        raf = requestAnimationFrame(setup);
        return;
      }

      if (activeCanvas === canvas && ctxRef.current) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      activeCanvas = canvas;
      ctxRef.current = ctx;

      const resize = () => {
        const dpr = window.devicePixelRatio || 1;
        const cssW = window.innerWidth;
        const cssH = window.innerHeight;
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
        render();
      };

      resize();
      resizeHandler = resize;
      window.addEventListener("resize", resize);
    };

    setup();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (resizeHandler) {
        window.removeEventListener("resize", resizeHandler);
      }
      ctxRef.current = null;
      resetPointerState();
    };
  }, [render, resetPointerState]);

  const exportPNG = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const trace = traceStateRef.current;
    const includeTrace = !!trace && trace.opacity >= 0.9;
    const drawImage = traceImgRef.current;

    const strokes = strokesRef.current;
    const dpr = window.devicePixelRatio || 1;
    const EXPORT_SCALE = 2;
    const exportDpr = dpr * EXPORT_SCALE;

    const off = document.createElement("canvas");
    off.width = canvas.width * EXPORT_SCALE;
    off.height = canvas.height * EXPORT_SCALE;
    const octx = off.getContext("2d");
    if (!octx) return;

    if (strokes.length === 0 && !(includeTrace && trace)) {
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.fillStyle = bgRef.current;
      octx.fillRect(0, 0, off.width, off.height);
      download(off);
      return;
    }

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;

    for (const stroke of strokes) {
      for (const p of stroke.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }

    if (includeTrace && trace) {
      minX = Math.min(minX, trace.worldX);
      minY = Math.min(minY, trace.worldY);
      maxX = Math.max(maxX, trace.worldX + trace.worldW);
      maxY = Math.max(maxY, trace.worldY + trace.worldH);
    }

    if (!Number.isFinite(minX)) return;

    const maxStrokeWidth = strokes.reduce((m, s) => Math.max(m, s.width), 0);
    const half = maxStrokeWidth / 2;
    const PAD = 40;

    const worldW = Math.max(1, maxX - minX + PAD * 2 + half * 2);
    const worldH = Math.max(1, maxY - minY + PAD * 2 + half * 2);

    const exportCssW = off.width / exportDpr;
    const exportCssH = off.height / exportDpr;

    const fitScale = Math.min(exportCssW / worldW, exportCssH / worldH);

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const exportView: View = {
      scale: fitScale,
      offsetX: exportCssW / 2 - cx * fitScale,
      offsetY: exportCssH / 2 - cy * fitScale,
    };

    drawStrokes(octx, strokes, exportDpr, exportView, {
      background: bgRef.current,
      grid: false,
      gridColor: "",
      theme: themeRef.current,
      traceImage: includeTrace ? drawImage : undefined,
      traceRect:
        includeTrace && trace
          ? {
              worldX: trace.worldX,
              worldY: trace.worldY,
              worldW: trace.worldW,
              worldH: trace.worldH,
            }
          : undefined,
      traceOpacity: includeTrace ? trace.opacity : undefined,
    });

    download(off);
  }, []);

  const zoomBy = useCallback(
    (factor: number) => {
      if (locked) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const cssW = canvas.width / (window.devicePixelRatio || 1);
      const cssH = canvas.height / (window.devicePixelRatio || 1);
      const sx = cssW / 2;
      const sy = cssH / 2;

      const { scale, offsetX, offsetY } = viewRef.current;
      const anchorWorld = {
        x: (sx - offsetX) / scale,
        y: (sy - offsetY) / scale,
      };
      const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * factor));

      setView({
        scale: newScale,
        offsetX: sx - anchorWorld.x * newScale,
        offsetY: sy - anchorWorld.y * newScale,
      });
    },
    [setView, locked],
  );

  const resetZoom = useCallback(() => {
    if (locked) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;

    let cx = 0,
      cy = 0;
    if (strokesRef.current.length > 0) {
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      for (const stroke of strokesRef.current) {
        for (const p of stroke.points) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
      if (Number.isFinite(minX)) {
        cx = (minX + maxX) / 2;
        cy = (minY + maxY) / 2;
      }
    }

    setView({
      scale: 1,
      offsetX: cssW / 2 - cx,
      offsetY: cssH / 2 - cy,
    });
  }, [setView, locked]);

  const fitToDrawing = useCallback(() => {
    if (locked) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (strokesRef.current.length === 0) {
      resetZoom();
      return;
    }

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const stroke of strokesRef.current) {
      for (const p of stroke.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (!Number.isFinite(minX)) return;

    const pad = 40;
    const worldW = Math.max(1, maxX - minX + pad * 2);
    const worldH = Math.max(1, maxY - minY + pad * 2);

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;

    const rawScale = Math.min(cssW / worldW, cssH / worldH);
    const newScale = Math.min(1, MAX_SCALE, Math.max(MIN_SCALE, rawScale));

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setView({
      scale: newScale,
      offsetX: cssW / 2 - cx * newScale,
      offsetY: cssH / 2 - cy * newScale,
    });
  }, [resetZoom, setView, locked]);

  const recenterOnDrawing = useCallback(() => {
    if (locked) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;

    if (strokesRef.current.length === 0) {
      setView({
        scale: viewRef.current.scale,
        offsetX: cssW / 2,
        offsetY: cssH / 2,
      });
      return;
    }

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const stroke of strokesRef.current) {
      for (const p of stroke.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (!Number.isFinite(minX)) return;

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const { scale } = viewRef.current;
    setView({
      scale,
      offsetX: cssW / 2 - cx * scale,
      offsetY: cssH / 2 - cy * scale,
    });
  }, [setView, locked]);

  const applyView = useCallback(
    (next: View) => {
      viewRef.current = next;
      setScaleState(next.scale);
      render();
      updateCursor();
      bumpVersion();
    },
    [render, updateCursor, bumpVersion],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat && !locked) {
        spaceDownRef.current = true;
        if (canvasRef.current) canvasRef.current.style.cursor = "grab";
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.code === "KeyZ" && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if (mod && (e.code === "KeyY" || (e.code === "KeyZ" && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
      if (mod && e.code === "Digit0") {
        e.preventDefault();
        if (!locked) resetZoom();
        return;
      }
      if (mod && e.code === "Digit1") {
        e.preventDefault();
        if (!locked) fitToDrawing();
        return;
      }
      if (mod && (e.code === "Equal" || e.code === "NumpadAdd")) {
        e.preventDefault();
        if (!locked) zoomBy(1.25);
        return;
      }
      if (mod && (e.code === "Minus" || e.code === "NumpadSubtract")) {
        e.preventDefault();
        if (!locked) zoomBy(0.8);
        return;
      }
      if (mod && e.shiftKey && e.code === "KeyH") {
        e.preventDefault();
        if (!locked) recenterOnDrawing();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spaceDownRef.current = false;
        if (canvasRef.current) canvasRef.current.style.cursor = "crosshair";
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  useEffect(() => {
    updateCursor();
  }, [brush, theme, updateCursor]);

  const screenToWorld = useCallback((sx: number, sy: number): Point => {
    const { scale, offsetX, offsetY } = viewRef.current;
    return { x: (sx - offsetX) / scale, y: (sy - offsetY) / scale };
  }, []);

  // --- Pointer handlers ---
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (readOnlyRef.current) return;
      if (uiState.wheelOpen || uiState.panelOpen) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      pointersRef.current.set(e.pointerId, screenPoint);
      e.currentTarget.setPointerCapture(e.pointerId);

      const pointerType = e.pointerType;

      if (penDetectedRef.current && pointerType === "touch") {
        return;
      }
      if (pointerType === "pen") {
        penDetectedRef.current = true;
      }

      // Trace editing
      if (traceEditingRef.current && traceStateRef.current) {
        const trace = traceStateRef.current;
        const world = screenToWorld(screenPoint.x, screenPoint.y);

        const handleRadiusWorld = 16 / viewRef.current.scale;
        const handleCx = trace.worldX + trace.worldW;
        const handleCy = trace.worldY + trace.worldH;
        const distToHandle = Math.hypot(world.x - handleCx, world.y - handleCy);

        if (distToHandle < handleRadiusWorld) {
          traceDragRef.current = {
            mode: "resize",
            startScreen: screenPoint,
            startTrace: { ...trace },
          };
        } else if (
          world.x >= trace.worldX &&
          world.x <= trace.worldX + trace.worldW &&
          world.y >= trace.worldY &&
          world.y <= trace.worldY + trace.worldH
        ) {
          traceDragRef.current = {
            mode: "move",
            startScreen: screenPoint,
            startTrace: { ...trace },
          };
        }
        render();
        return;
      }

      const wantsPan =
        !locked &&
        (e.button === 1 ||
          spaceDownRef.current ||
          (e.pointerType === "touch" && pointersRef.current.size === 2));

      if (wantsPan) {
        currentStrokeRef.current = null;

        if (pointersRef.current.size === 2) {
          const [a, b] = [...pointersRef.current.values()];
          pinchRef.current = {
            distance: Math.hypot(b.x - a.x, b.y - a.y),
            scale: viewRef.current.scale,
            midpoint: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
            offsetX: viewRef.current.offsetX,
            offsetY: viewRef.current.offsetY,
          };
        } else {
          dragPanRef.current = {
            startScreen: screenPoint,
            offsetX: viewRef.current.offsetX,
            offsetY: viewRef.current.offsetY,
          };
        }
        return;
      }

      if (pointersRef.current.size === 1) {
        const world = screenToWorld(screenPoint.x, screenPoint.y);
        const { color, width, pressureMode, pressureMin, brushType } =
          brushRef.current;
        const isEraser = toolRef.current === "eraser";

        filterRef.current.reset();

        const usePressure = pointerType === "pen" && pressureMode !== "off";
        const initialPressure = usePressure
          ? pressureToWidth(e.pressure, pressureMode, pressureMin)
          : 1;

        const rawColor = isEraser ? "#000000" : color;
        const strokeColor =
          rawColor === "#000000" || rawColor === "#ffffff" ? "ink" : rawColor;

        currentStrokeRef.current = {
          points: [world],
          color: strokeColor,
          width,
          eraser: isEraser,
          pressures: usePressure ? [initialPressure] : undefined,
          brushType: isEraser ? "pen" : brushType,
          opacity: 1,
        };
        render();
      }
    },
    [render, screenToWorld, locked],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };

      updateCursor(screenPoint.x, screenPoint.y);

      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, screenPoint);

      if (traceDragRef.current) {
        const drag = traceDragRef.current;
        const dxScreen = screenPoint.x - drag.startScreen.x;
        const dyScreen = screenPoint.y - drag.startScreen.y;
        const { scale } = viewRef.current;
        const dx = dxScreen / scale;
        const dy = dyScreen / scale;

        if (drag.mode === "move") {
          traceOnChangeRef.current?.({
            ...drag.startTrace,
            worldX: drag.startTrace.worldX + dx,
            worldY: drag.startTrace.worldY + dy,
          });
        } else {
          const newW = Math.max(20, drag.startTrace.worldW + dx);
          const aspect = drag.startTrace.worldW / drag.startTrace.worldH;
          const newH = newW / aspect;
          traceOnChangeRef.current?.({
            ...drag.startTrace,
            worldW: newW,
            worldH: newH,
          });
        }
        return;
      }

      if (pointersRef.current.size === 2 && pinchRef.current && !locked) {
        const [a, b] = [...pointersRef.current.values()];
        const distance = Math.hypot(b.x - a.x, b.y - a.y);
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const start = pinchRef.current;

        const rawScale = start.scale * (distance / start.distance);
        const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, rawScale));

        const anchorWorld = {
          x: (start.midpoint.x - start.offsetX) / start.scale,
          y: (start.midpoint.y - start.offsetY) / start.scale,
        };
        setView({
          scale: newScale,
          offsetX: midpoint.x - anchorWorld.x * newScale,
          offsetY: midpoint.y - anchorWorld.y * newScale,
        });
        return;
      }

      if (dragPanRef.current && !locked) {
        const dx = screenPoint.x - dragPanRef.current.startScreen.x;
        const dy = screenPoint.y - dragPanRef.current.startScreen.y;
        setView({
          scale: viewRef.current.scale,
          offsetX: dragPanRef.current.offsetX + dx,
          offsetY: dragPanRef.current.offsetY + dy,
        });
        return;
      }

      if (pointersRef.current.size === 1 && currentStrokeRef.current) {
        const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
        const events = coalesced.length > 0 ? coalesced : [e.nativeEvent];

        const pts = currentStrokeRef.current.points;
        const prs = currentStrokeRef.current.pressures;
        const hasPressure = prs !== undefined;
        const { pressureMode, pressureMin } = brushRef.current;

        let added = false;

        for (const ev of events) {
          const world = screenToWorld(
            ev.clientX - rect.left,
            ev.clientY - rect.top,
          );
          const smoothed = filterRef.current.filter(world, ev.timeStamp);

          const prev = pts[pts.length - 1];
          const dx = smoothed.x - prev.x;
          const dy = smoothed.y - prev.y;
          if (dx * dx + dy * dy >= 1.5 * 1.5) {
            pts.push(smoothed);
            if (hasPressure && prs) {
              prs.push(pressureToWidth(ev.pressure, pressureMode, pressureMin));
            }
            added = true;
          }
        }

        if (added) render();
      }
    },
    [render, screenToWorld, setView, updateCursor, locked],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      pointersRef.current.delete(e.pointerId);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (traceDragRef.current) {
        traceDragRef.current = null;
        render();
        return;
      }

      if (pointersRef.current.size === 0) {
        if (currentStrokeRef.current) {
          strokesRef.current.push(currentStrokeRef.current);
          console.log("[stroke pushed]", {
            total: strokesRef.current.length,
            at: Date.now(),
          });
          bumpVersion();
          currentStrokeRef.current = null;
          redoRef.current = [];
          persist();
        }
        pinchRef.current = null;
        dragPanRef.current = null;
      }
      render();
    },
    [persist, render, bumpVersion],
  );

  // Wheel
  useEffect(() => {
    if (locked) return;
    let cancelled = false;
    let raf = 0;
    let attachedCanvas: HTMLCanvasElement | null = null;

    const onWheel = (e: WheelEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const { scale, offsetX, offsetY } = viewRef.current;
        const anchorWorld = {
          x: (sx - offsetX) / scale,
          y: (sy - offsetY) / scale,
        };
        const factor = Math.exp(-e.deltaY * 0.01);
        const newScale = Math.min(
          MAX_SCALE,
          Math.max(MIN_SCALE, scale * factor),
        );
        setView({
          scale: newScale,
          offsetX: sx - anchorWorld.x * newScale,
          offsetY: sy - anchorWorld.y * newScale,
        });
      } else {
        e.preventDefault();
        setView({
          scale: viewRef.current.scale,
          offsetX: viewRef.current.offsetX - e.deltaX,
          offsetY: viewRef.current.offsetY - e.deltaY,
        });
      }
    };

    const attach = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) {
        raf = requestAnimationFrame(attach);
        return;
      }
      if (attachedCanvas !== canvas) {
        attachedCanvas?.removeEventListener("wheel", onWheel);
        canvas.addEventListener("wheel", onWheel, { passive: false });
        attachedCanvas = canvas;
      }
    };

    attach();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      attachedCanvas?.removeEventListener("wheel", onWheel);
    };
  }, [setView, version, locked]);

  const clear = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    console.log("[clear]", {
      from: strokesRef.current.length,
      at: Date.now(),
      caller: new Error().stack?.split("\n").slice(1, 4).join(" | "),
    });
    redoRef.current = [...strokesRef.current];
    strokesRef.current = [];
    bumpVersion();
    currentStrokeRef.current = null;
    resetPointerState();
    persist();
    render();
  }, [persist, render, bumpVersion, resetPointerState]);

  const getCurrentView = useCallback((): View => {
    return { ...viewRef.current };
  }, []);

  const setStrokes = useCallback(
    (next: Stroke[], options?: { persist?: boolean }) => {
      console.log("[setStrokes]", {
        from: strokesRef.current.length,
        to: next.length,
        at: Date.now(),
        caller: new Error().stack?.split("\n").slice(1, 4).join(" | "),
      });
      strokesRef.current = next;
      redoRef.current = [];
      currentStrokeRef.current = null;
      if (options?.persist) {
        saveStrokes(strokesRef.current);
      }
      bumpVersion();
      render();
    },
    [bumpVersion, render],
  );

  return {
    canvasRef,
    cursorRef,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    clear,
    undo,
    redo,
    exportPNG,
    scale,
    zoomBy,
    resetZoom,
    fitToDrawing,
    recenterOnDrawing,
    hideCursor,
    updateCursor,
    version,
    strokesRef,
    viewRef,
    setView,
    bgRef,
    jumpTo,
    getCurrentView,
    jumpToView: (view: View) => setView(view),
    applyView,
    locked,
    getStrokes: () => strokesRef.current,
    setStrokes,
    redraw: render,
  };
}
