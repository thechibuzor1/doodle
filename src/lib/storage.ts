import type { Stroke } from "../types";
import type { Bookmark } from "../types";
import type { ReferenceImage, TraceImage } from "../types";

const REF_KEY = "doodle:reference:v1";
const TRACE_KEY = "doodle:trace:v1";

const BOOKMARKS_KEY = "doodle:bookmarks:v1";

const KEY = "doodle:strokes:v1";

export function loadStrokes(): Stroke[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Stroke[]).map((s) => {
      const c = (s.color || "").toLowerCase();
      if (c === "#000000" || c === "#ffffff") return { ...s, color: "ink" };
      return s;
    });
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

export function loadBookmarks(): Bookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b): b is Bookmark =>
        b &&
        typeof b.id === "string" &&
        typeof b.name === "string" &&
        b.view &&
        typeof b.view.scale === "number" &&
        typeof b.view.offsetX === "number" &&
        typeof b.view.offsetY === "number",
    );
  } catch {
    return [];
  }
}

export function saveBookmarks(bookmarks: Bookmark[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
  } catch {
    // Quota exceeded — fail silently.
  }
}

export function loadReference(): ReferenceImage | null {
  try {
    const raw = localStorage.getItem(REF_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function saveReference(ref: ReferenceImage | null): void {
  try {
    if (ref) localStorage.setItem(REF_KEY, JSON.stringify(ref));
    else localStorage.removeItem(REF_KEY);
  } catch {
    /* empty */
  }
}

export function loadTrace(): TraceImage | null {
  try {
    const raw = localStorage.getItem(TRACE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function saveTrace(trace: TraceImage | null): void {
  try {
    if (trace) localStorage.setItem(TRACE_KEY, JSON.stringify(trace));
    else localStorage.removeItem(TRACE_KEY);
  } catch {
    /* empty */
  }
}
