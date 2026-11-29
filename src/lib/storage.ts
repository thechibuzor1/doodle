import type { Stroke } from "../types";

const KEY = "doodle:strokes:v1";

export function loadStrokes(): Stroke[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.map((s: Stroke) => ({
      ...s,
      pressures:
        Array.isArray(s.pressures) && s.pressures.length === s.points.length
          ? s.pressures
          : undefined,
    }));
    
  } catch {
    return [];
  }
}

export function saveStrokes(strokes: Stroke[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(strokes));
  } catch {
    // Quota exceeded or private mode — fail silently.
  }
}
