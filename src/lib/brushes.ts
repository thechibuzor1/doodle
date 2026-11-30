import type { Point, Stroke } from '../types';

type Ctx = CanvasRenderingContext2D;

function smoothPath(ctx: Ctx, points: Point[]) {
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

function polylinePath(ctx: Ctx, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
}

// ---- PEN ----
export function renderPen(ctx: Ctx, stroke: Stroke) {
  const hasPressure =
    stroke.pressures && stroke.pressures.length === stroke.points.length;

  if (hasPressure) {
    const p = stroke.pressures!;
    for (let i = 0; i < stroke.points.length - 1; i++) {
      const a = stroke.points[i];
      const b = stroke.points[i + 1];
      ctx.lineWidth = Math.max(0.1, stroke.width * ((p[i] + p[i + 1]) / 2));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    return;
  }

  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.lineWidth = stroke.width;
  smoothPath(ctx, stroke.points);
  ctx.stroke();
}

// ---- MARKER ----
// Same path as pen, but wider + soft opacity, and uses a squared cap.
export function renderMarker(ctx: Ctx, stroke: Stroke) {
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * (stroke.opacity ?? 0.75);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = stroke.width * 1.6;
  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, (stroke.width * 1.6) / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    smoothPath(ctx, stroke.points);
    ctx.stroke();
  }
  ctx.globalAlpha = prevAlpha;
}

// ---- HIGHLIGHTER ----
// Wide, low-opacity, multiply blend. Uses polyline (no smoothing) so the
// stroke edges look flat like a real chisel marker.
export function renderHighlighter(ctx: Ctx, stroke: Stroke) {
  const prevAlpha = ctx.globalAlpha;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalAlpha = prevAlpha * (stroke.opacity ?? 0.35);
  ctx.globalCompositeOperation = 'multiply';
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.lineWidth = stroke.width * 3;

  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, (stroke.width * 3) / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    polylinePath(ctx, stroke.points);
    ctx.stroke();
  }

  ctx.globalAlpha = prevAlpha;
  ctx.globalCompositeOperation = prevOp;
}

// ---- PENCIL ----
// Dotted rendering along the path with per-dot jitter, plus a light
// continuous underlay so the stroke isn't too sparse.
export function renderPencil(ctx: Ctx, stroke: Stroke) {
  const spacing = Math.max(1.5, stroke.width * 0.35);
  const dotR = Math.max(0.6, stroke.width * 0.22);
  const prevAlpha = ctx.globalAlpha;
  const opacity = stroke.opacity ?? 0.9;

  // Walk the polyline, dropping dots every `spacing` pixels.
  const pts = stroke.points;
  if (pts.length === 1) {
    ctx.globalAlpha = prevAlpha * opacity;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = prevAlpha;
    return;
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / spacing));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = a.x + dx * t + (Math.random() - 0.5) * 0.8;
      const y = a.y + dy * t + (Math.random() - 0.5) * 0.8;
      ctx.globalAlpha = prevAlpha * opacity * (0.55 + Math.random() * 0.45);
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = prevAlpha;
}

// ---- CALLIGRAPHY ----
// Width depends on angle between segment and a fixed nib angle (45°).
export function renderCalligraphy(ctx: Ctx, stroke: Stroke) {
  const nibAngle = Math.PI / 4;
  const pts = stroke.points;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const relative = Math.abs(Math.sin(angle - nibAngle));
    const w = Math.max(0.5, stroke.width * (0.15 + 0.85 * relative));
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}