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

export function useCanvas(
  brush: BrushSettings,
  tool: Tool,
  theme: Theme,
  trace?: TraceImage | null,
) {
  const traceImgRef = useRef<HTMLImageElement | null>(null);
  const traceStateRef = useRef<TraceImage | null>(trace ?? null);

  const filterRef = useRef(new OneEuroPointFilter(1.0, 0.007));

  const [scale, setScaleState] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

  const strokesRef = useRef<Stroke[]>(loadStrokes());
  const redoRef = useRef<Stroke[]>([]); // NEW
  const currentStrokeRef = useRef<Stroke | null>(null);
  const viewRef = useRef<View>({ scale: 1, offsetX: 0, offsetY: 0 });

  const toolRef = useRef(tool);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);

  // Keep brush in a ref so pointer handlers never go stale and
  // never need to be recreated when the slider moves.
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

  // --- Theme ---
  const themeRef = useRef<Theme>(theme);
  const bgRef = useRef<string>(theme === "dark" ? "#0f0f0f" : "#ffffff");

  const cursorRef = useRef<HTMLDivElement>(null);
  const lastScreenPosRef = useRef<Point | null>(null);

  const penDetectedRef = useRef(false);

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

    el.style.opacity = "1";
    el.style.width = `${sizeOnScreen}px`;
    el.style.height = `${sizeOnScreen}px`;
    el.style.transform = `translate(${pos.x - sizeOnScreen / 2}px, ${pos.y - sizeOnScreen / 2}px)`;
    el.style.borderColor = isEraser
      ? themeRef.current === "dark"
        ? "#9ca3af"
        : "#6b7280"
      : brushRef.current.color;
    el.style.background = isEraser
      ? "transparent"
      : `${brushRef.current.color}22`;
    el.style.borderStyle = isEraser ? "dashed" : "solid";
  }, []);

  // --- Render (simplified — delegates to drawStrokes) ---
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const all = currentStrokeRef.current
      ? [...strokesRef.current, currentStrokeRef.current]
      : strokesRef.current;

    drawStrokes(ctx, all, dpr, viewRef.current, {
      background: bgRef.current,
      grid: true,
      gridColor: themeRef.current === "dark" ? "#3a3a3a" : "#d1d5db",
      traceImage: traceImgRef.current,
      traceRect: traceStateRef.current
        ? {
            worldX: traceStateRef.current.worldX,
            worldY: traceStateRef.current.worldY,
            worldW: traceStateRef.current.worldW,
            worldH: traceStateRef.current.worldH,
          }
        : undefined,
      traceOpacity: traceStateRef.current?.opacity ?? 0.5,
    });
  }, []);

  const clampView = useCallback((view: View): View => {
    const canvas = canvasRef.current;
    if (!canvas) return view;
    if (strokesRef.current.length === 0) return view;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;

    // Bounding box of the drawing in world coords.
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

    // Project bbox to screen space under this view.
    const { scale, offsetX, offsetY } = view;
    const left = minX * scale + offsetX;
    const top = minY * scale + offsetY;
    const right = maxX * scale + offsetX;
    const bottom = maxY * scale + offsetY;

    // We require at least MARGIN px of the bbox to be on-screen in each axis.
    const MARGIN = 60;

    let newOffsetX = offsetX;
    let newOffsetY = offsetY;

    // Horizontal clamp.
    if (right < MARGIN) {
      // bbox is entirely to the left of viewport → push it right.
      newOffsetX += MARGIN - right;
    } else if (left > cssW - MARGIN) {
      // bbox is entirely to the right → push it left.
      newOffsetX -= left - (cssW - MARGIN);
    }

    // Vertical clamp.
    if (bottom < MARGIN) {
      newOffsetY += MARGIN - bottom;
    } else if (top > cssH - MARGIN) {
      newOffsetY -= top - (cssH - MARGIN);
    }

    if (newOffsetX === offsetX && newOffsetY === offsetY) return view;
    return { scale, offsetX: newOffsetX, offsetY: newOffsetY };
  }, []);

  // Load image when id changes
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

  const jumpTo = useCallback(
    (worldX: number, worldY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.width / dpr;
      const cssH = canvas.height / dpr;
      const { scale } = viewRef.current;

      // Center the main view on the given world point.
      setView({
        scale,
        offsetX: cssW / 2 - worldX * scale,
        offsetY: cssH / 2 - worldY * scale,
      });
    },
    [setView],
  );

  // theme effect goes HERE, right after render
  useEffect(() => {
    themeRef.current = theme;
    bgRef.current = theme === "dark" ? "#0f0f0f" : "#ffffff";
    render();
  }, [theme, render]);

  // --- Setup ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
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
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [render]);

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

  const exportPNG = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const strokes = strokesRef.current;
    const dpr = window.devicePixelRatio || 1;
    const EXPORT_SCALE = 2;
    const exportDpr = dpr * EXPORT_SCALE; // effective pixel density of the output

    const off = document.createElement("canvas");
    off.width = canvas.width * EXPORT_SCALE;
    off.height = canvas.height * EXPORT_SCALE;
    const octx = off.getContext("2d");
    if (!octx) return;

    // Empty canvas: blank background at full export size.
    if (strokes.length === 0) {
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.fillStyle = bgRef.current;
      octx.fillRect(0, 0, off.width, off.height);
      download(off);
      return;
    }

    // Bounding box of all strokes, in world coords.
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
    if (!Number.isFinite(minX)) return;

    const maxStrokeWidth = strokes.reduce((m, s) => Math.max(m, s.width), 0);
    const half = maxStrokeWidth / 2;
    const PAD = 40;

    const worldW = Math.max(1, maxX - minX + PAD * 2 + half * 2);
    const worldH = Math.max(1, maxY - minY + PAD * 2 + half * 2);

    // CSS size of the EXPORT canvas (not the display canvas).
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
    });

    download(off);
  }, []);

  const zoomBy = useCallback(
    (factor: number) => {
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
    [setView],
  );

  const resetZoom = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;

    // Center on the drawing's bbox if there is one; otherwise world origin.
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
      offsetX: cssW / 2 - cx * 1,
      offsetY: cssH / 2 - cy * 1,
    });
  }, [setView]);

  const fitToDrawing = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (strokesRef.current.length === 0) {
      resetZoom();
      return;
    }

    // Bounding box of all stroke points, in world coords.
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

    const pad = 40; // world units of padding
    const worldW = Math.max(1, maxX - minX + pad * 2);
    const worldH = Math.max(1, maxY - minY + pad * 2);

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;

    const rawScale = Math.min(cssW / worldW, cssH / worldH);
    // Don't zoom IN past 100% when fitting — only zoom OUT to fit large drawings.
    const newScale = Math.min(1, MAX_SCALE, Math.max(MIN_SCALE, rawScale));

    // Center the bbox.
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setView({
      scale: newScale,
      offsetX: cssW / 2 - cx * newScale,
      offsetY: cssH / 2 - cy * newScale,
    });
  }, [resetZoom, setView]);

  const recenterOnDrawing = useCallback(() => {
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
  }, [setView]);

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

  // --- Space-to-pan on desktop ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat) {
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
        resetZoom();
      }
      if (mod && e.code === "Digit1") {
        e.preventDefault();
        fitToDrawing();
      }
      if (mod && (e.code === "Equal" || e.code === "NumpadAdd")) {
        e.preventDefault();
        zoomBy(1.25);
      }
      if (mod && (e.code === "Minus" || e.code === "NumpadSubtract")) {
        e.preventDefault();
        zoomBy(0.8);
      }
      if (mod && e.shiftKey && e.code === "KeyH") {
        e.preventDefault();
        recenterOnDrawing();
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
  }, []);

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
      // Ignore drawing when a UI overlay (brush wheel or toolbar panel) is open.
        if (uiState.wheelOpen || uiState.panelOpen) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      pointersRef.current.set(e.pointerId, screenPoint);
      e.currentTarget.setPointerCapture(e.pointerId);

      const pointerType = e.pointerType; // 'mouse' | 'touch' | 'pen'

      // Palm rejection: if a pen has been seen, ignore touch for drawing.
      if (penDetectedRef.current && pointerType === "touch") {
        return; // let it fall through to no-op; touch still pans via 2-pointer logic
      }

      if (pointerType === "pen") {
        penDetectedRef.current = true;
      }

      const wantsPan =
        e.button === 1 || // middle mouse
        spaceDownRef.current ||
        (e.pointerType === "touch" && pointersRef.current.size === 2);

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

        currentStrokeRef.current = {
          points: [world],
          color: isEraser ? "#000000" : color,
          width,
          eraser: isEraser,
          pressures: usePressure ? [initialPressure] : undefined,
          brushType: isEraser ? "pen" : brushType,
          opacity: 1,
        };
        render();
      }
    },
    [render, screenToWorld],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };

      updateCursor(screenPoint.x, screenPoint.y);

      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, screenPoint);

      // Pinch zoom + pan.
      if (pointersRef.current.size === 2 && pinchRef.current) {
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

      // Single-pointer pan.
      if (dragPanRef.current) {
        const dx = screenPoint.x - dragPanRef.current.startScreen.x;
        const dy = screenPoint.y - dragPanRef.current.startScreen.y;
        setView({
          scale: viewRef.current.scale,
          offsetX: dragPanRef.current.offsetX + dx,
          offsetY: dragPanRef.current.offsetY + dy,
        });
        return;
      }

      // Drawing.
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
    [render, screenToWorld, setView, updateCursor],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      pointersRef.current.delete(e.pointerId);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (pointersRef.current.size === 0) {
        if (currentStrokeRef.current) {
          strokesRef.current.push(currentStrokeRef.current);
          bumpVersion();
          currentStrokeRef.current = null;
          redoRef.current = [];
          persist();
        }
        pinchRef.current = null;
        dragPanRef.current = null;
      } else if (pointersRef.current.size === 1) {
        pinchRef.current = null;
      }
      render();
    },
    [persist, render, bumpVersion],
  );

  // --- Wheel zoom / pan (desktop) ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      // ctrlKey is true for trackpad pinch AND ctrl+wheel on mouse.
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
        // Plain wheel / two-finger trackpad = pan.
        e.preventDefault();
        setView({
          scale: viewRef.current.scale,
          offsetX: viewRef.current.offsetX - e.deltaX,
          offsetY: viewRef.current.offsetY - e.deltaY,
        });
      }
    };

    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [setView]);

  // --- Imperative ops ---
  const clear = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    redoRef.current = [...strokesRef.current]; // stash the whole drawing
    strokesRef.current = [];
    bumpVersion();
    currentStrokeRef.current = null;
    persist();
    render();
  }, [persist, render, bumpVersion]);

  const getCurrentView = useCallback((): View => {
    return { ...viewRef.current };
  }, []);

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
    jumpToView: (view: View) => {
      setView(view);
    },
    applyView,
  };
}
