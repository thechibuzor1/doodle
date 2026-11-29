export type Point = { x: number; y: number };

export type Stroke = {
  points: Point[];
  color: string;
  width: number;
  eraser?: boolean;
  /** Per-point pressure, 0–1. Parallel to `points`. Absent for mouse strokes. */
  pressures?: number[];
};

export type View = {
  scale: number;
  offsetX: number;
  offsetY: number;
};

export type PressureMode = 'off' | 'linear' | 'ease';

export type BrushSettings = {
  color: string;
  width: number;
  pressureMode: PressureMode;
  pressureMin: number; // 0–1: width floor as a fraction of brush.width
};

export type Tool = 'pen' | 'eraser';
export type Theme = 'light' | 'dark';