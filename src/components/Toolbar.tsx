import type { BrushSettings, Tool, Theme } from '../types';


type Props = {
    brush: BrushSettings;
    tool: Tool;
    theme: Theme
    onThemeChange: (t: Theme) => void
    onBrushChange: (b: BrushSettings) => void;
    onToolChange: (t: Tool) => void;
    onClear: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onExport: () => void;
    scale: number;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetZoom: () => void;
    onFit: () => void;
};

export default function Toolbar({
    brush,
    tool,
    theme,
    onThemeChange,
    onBrushChange,
    onToolChange,
    onClear,
    onUndo,
    onExport,
    onRedo,
    scale,
    onZoomIn,
    onZoomOut,
    onResetZoom,
    onFit

}: Props) {
    return (
        <div className="fixed bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-white/95 px-3 py-2.5 shadow-lg ring-1 ring-black/10 backdrop-blur">
            <button
                onClick={() => onToolChange('pen')}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${tool === 'pen'
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:bg-neutral-100'
                    }`}
            >
                Pen
            </button>
            <button
                onClick={() => onToolChange('eraser')}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${tool === 'eraser'
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:bg-neutral-100'
                    }`}
            >
                Eraser
            </button>

            <div className="h-6 w-px bg-neutral-200" />

            <input
                type="color"
                value={brush.color}
                onChange={(e) => onBrushChange({ ...brush, color: e.target.value })}
                className="h-9 w-9 cursor-pointer rounded-md border-0 bg-transparent p-0"
                title="Color"
            />
            <div className="flex items-center gap-2">
                <input
                    type="range"
                    min={1}
                    max={40}
                    value={brush.width}
                    onChange={(e) => onBrushChange({ ...brush, width: Number(e.target.value) })}
                    className="w-24 cursor-pointer"
                    title="Brush size"
                />
                <span className="w-10 text-sm text-neutral-600">{brush.width}px</span>
            </div>

            <div className="h-6 w-px bg-neutral-200" />

            <button
                onClick={onUndo}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
                Undo
            </button>
            <button
                onClick={onRedo}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
                Redo
            </button>
            <button
                onClick={onExport}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
                Export
            </button>
            <button
                onClick={onClear}
                className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-600"
            >
                Clear
            </button>

            <div className="h-6 w-px bg-neutral-200" />
            <button
                onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                title="Toggle theme"
            >
                {theme === 'light' ? '🌙' : '☀️'}
            </button>

            <div className="h-6 w-px bg-neutral-200" />
            <div className="flex items-center gap-1">
                <button
                    onClick={onZoomOut}
                    className="rounded-md px-2 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                    title="Zoom out (Ctrl −)"
                >
                    −
                </button>
                <button
                    onClick={onResetZoom}
                    className="min-w-13 rounded-md px-2 py-1.5 text-sm font-medium text-neutral-700 tabular-nums hover:bg-neutral-100"
                    title="Reset to 100% (Ctrl 0)"
                >
                    {Math.round(scale * 100)}%
                </button>
                <button
                    onClick={onZoomIn}
                    className="rounded-md px-2 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                    title="Zoom in (Ctrl +)"
                >
                    +
                </button>
                <button
                    onClick={onFit}
                    className="rounded-md px-2 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
                    title="Fit drawing (Ctrl 1)"
                >
                    Fit
                </button>
            </div>
        </div>
    );
}