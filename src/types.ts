export type Point = { x: number; y: number };

export type Stroke = {
  points: Point[];
  color: string;
  width: number;
  eraser?: boolean;
};

export type View = {
  scale: number;
  offsetX: number;
  offsetY: number;
};

export type BrushSettings = {
  color: string;
  width: number;
};

export type Tool = 'pen' | 'eraser';

export type Theme = 'light' | 'dark';