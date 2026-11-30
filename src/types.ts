export type Point = { x: number; y: number };

export type BrushType =
  | 'pen'
  | 'pencil'
  | 'marker'
  | 'highlighter'
  | 'calligraphy';

export type Stroke = {
  points: Point[];
  color: string;
  width: number;
  eraser?: boolean;
  pressures?: number[];
  brushType?: BrushType;    // default 'pen'
  opacity?: number;         // default 1
};

export type BrushSettings = {
  color: string;
  width: number;
  pressureMode: PressureMode;
  pressureMin: number;
  brushType: BrushType;      
};

export type View = {
  scale: number;
  offsetX: number;
  offsetY: number;
};

export type PressureMode = 'off' | 'linear' | 'ease';
export type Tool = 'pen' | 'eraser';
export type Theme = 'light' | 'dark';

export type Bookmark = {
  id: string;
  name: string;
  view: View;
};

export type ReferenceImage = {
  id: string;         // IndexedDB key
  x: number;          // px from left of viewport (DOM coords, not world)
  y: number;          // px from top
  width: number;      // px
  height: number;     // px
  opacity: number;    // 0–1
};

export type TraceImage = {
  id: string;         // IndexedDB key
  worldX: number;     // top-left corner in world coords
  worldY: number;
  worldW: number;     // size in world units
  worldH: number;
  opacity: number;    // 0–1
};