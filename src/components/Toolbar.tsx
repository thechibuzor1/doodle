import { useEffect, useRef, useState } from 'react';
import type { BrushSettings, Tool, Theme, Bookmark, TraceImage, BrushType } from '../types';
import { ChevronIcon, CloseIcon, DownloadIcon, EraserIcon, FitIcon, PenIcon, RedoIcon, TrashIcon, UndoIcon, ZoomInIcon, ZoomOutIcon, ImageIcon, PencilIcon, MarkerIcon, HighlighterIcon, CalligraphyIcon } from './icons';
import { useTheme } from '../lib/themeContext';
import BrushWheel from './BrushWheel';
import { uiState } from '../lib/uiState';
import { sfx } from '../lib/sound';

function useTokens() {
    const theme = useTheme();
    const dark = theme === 'dark';

    const inkBorder = dark ? 'border-neutral-700' : 'border-stone-900';
    const hardShadow = dark
        ? 'shadow-[4px_4px_0px_#000000]'
        : 'shadow-[4px_4px_0px_#1c1917]';
    const hardShadowSm = dark
        ? 'shadow-[2px_2px_0px_#000000]'
        : 'shadow-[2px_2px_0px_#1c1917]';

    return {
        theme,
        dark,
        inkBorder,
        hardShadow,
        hardShadowSm,
        // Surfaces
        railBg: dark
            ? 'bg-neutral-900 border-neutral-700 text-neutral-200'
            : 'bg-[#FFFDF7] border-stone-900 text-stone-900',
        panelBg: dark
            ? 'bg-neutral-900 border-neutral-700 text-neutral-100'
            : 'bg-[#FFFDF7] border-stone-900 text-stone-900',

        btnIdle: dark
            ? 'text-neutral-200 hover:bg-neutral-800 hover:text-amber-300'
            : 'text-stone-900 hover:bg-amber-100 hover:text-stone-950',
        btnActive: dark
            ? `bg-amber-400 text-stone-950 border-2 border-neutral-700 ${hardShadowSm}`
            : `bg-amber-300 text-stone-950 border-2 border-stone-900 ${hardShadowSm}`,
        divider: dark ? 'bg-neutral-700' : 'bg-stone-900/20',

        // Text
        textPrimary: dark ? 'text-neutral-100' : 'text-stone-900',
        textMuted: dark ? 'text-neutral-400' : 'text-stone-600',
        textFaint: dark ? 'text-neutral-400' : 'text-stone-500',

        // Panel buttons
        panelBtnIdle: dark
            ? 'bg-neutral-950/60 text-neutral-200 border border-neutral-800 hover:border-neutral-600 hover:bg-neutral-800'
            : 'bg-white text-stone-800 border border-stone-900/25 hover:border-stone-900 hover:bg-amber-100',
        panelBtnDanger: dark
            ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:bg-rose-500/20'
            : 'bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100',
    };
}


type Props = {
    brush: BrushSettings;
    tool: Tool;
    theme: Theme;
    scale: number;
    onBrushChange: (b: BrushSettings) => void;
    onToolChange: (t: Tool) => void;
    onThemeChange: (t: Theme) => void;
    onClear: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onExport: () => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onResetZoom: () => void;
    onFit: () => void;
    bookmarks: Bookmark[];
    onSaveBookmark: () => void;
    onJumpToBookmark: (bookmark: Bookmark) => void;
    onDeleteBookmark: (id: string) => void;
    trace: TraceImage | null;
    onTraceChange: (t: TraceImage) => void;
    onTraceRemove: () => void;
    hasReference: boolean;
    onAddReference: () => void;
    onAddTrace: () => void;
    brushType: BrushType;
    onBrushTypeChange: (t: BrushType) => void;
    traceEditing: boolean;
    onTraceEditingChange: (v: boolean) => void;
    onAddColoringPage: () => void;
    mode?: 'full' | 'draw';
};

export default function Toolbar(props: Props) {
    const [open, setOpen] = useState(false);
    const t = useTokens();
    const {
        brush, tool, theme, scale,
        onBrushChange, onToolChange, onThemeChange,
        onClear, onUndo, onRedo, onExport,
        onZoomIn, onZoomOut, onResetZoom, onFit,
        bookmarks, onSaveBookmark, onJumpToBookmark, onDeleteBookmark,
        trace, onTraceChange, onTraceRemove,
        hasReference, onAddReference, onAddTrace,
        onBrushTypeChange, onTraceEditingChange, traceEditing, mode
    } = props;

    const showFull = (mode ?? 'full') === 'full';

    const BRUSH_ICONS: Record<BrushType, React.FC> = {
        pen: PenIcon,
        pencil: PencilIcon,
        marker: MarkerIcon,
        highlighter: HighlighterIcon,
        calligraphy: CalligraphyIcon,
    };
    const ActiveBrushIcon = BRUSH_ICONS[brush.brushType] ?? PenIcon;

    const btnBase =
        'flex h-10 w-10 items-center justify-center rounded-xl transition-all active:scale-95';

    const PRESETS = [
        { label: 'Thin', width: 2 },
        { label: 'Medium', width: 6 },
        { label: 'Thick', width: 14 },
        { label: 'Extra', width: 28 },
    ];

    const penBtnRef = useRef<HTMLButtonElement>(null);
    const [wheelOpen, setWheelOpen] = useState(false);
    const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

    const hoverTimeoutRef = useRef<number | null>(null);

    const openWheel = () => {
        if (hoverTimeoutRef.current !== null) {
            clearTimeout(hoverTimeoutRef.current);
            hoverTimeoutRef.current = null;
        }
        if (penBtnRef.current) setAnchorRect(penBtnRef.current.getBoundingClientRect());
        setWheelOpen(true);
    };

    const closeWheel = () => {
        if (hoverTimeoutRef.current !== null) clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
        setWheelOpen(false);
    };

    const panelRef = useRef<HTMLDivElement>(null);
    const chevronBtnRef = useRef<HTMLButtonElement>(null);

    // Sync overlay state to the shared module that useCanvas reads.
    useEffect(() => {
        uiState.wheelOpen = wheelOpen;
    }, [wheelOpen]);

    useEffect(() => {
        uiState.panelOpen = open;
    }, [open]);

    // Close expanded panel on outside click.
    useEffect(() => {
        if (!open) return;

        const onDown = (e: PointerEvent) => {
            if (panelRef.current?.contains(e.target as Node)) return;
            if (chevronBtnRef.current?.contains(e.target as Node)) return;
            setOpen(false);
        };

        window.addEventListener('pointerdown', onDown);
        return () => window.removeEventListener('pointerdown', onDown);
    }, [open]);

    useEffect(() => {
        return () => {
            uiState.wheelOpen = false;
            uiState.panelOpen = false;
        };
    }, []);

    const handleUndo = () => {
        sfx.skip();
        onUndo();
    };

    const handleRedo = () => {
        sfx.pop();
        onRedo();
    };

    const handleClear = () => {
        sfx.skip();
        onClear();
    };

    return (
        <>
            {/* ---- RAIL (independent, always centered) ---- */}
            <div className="fixed left-4 top-1/2 z-10 -translate-y-1/2">
                <div className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2 ${t.railBg} ${t.hardShadow}`}>
                    <button
                        ref={penBtnRef}
                        onPointerDown={(e) => {
                            e.stopPropagation();   // prevent wheel's outside-click from firing
                            if (wheelOpen) {
                                closeWheel();
                            } else {
                                if (tool !== 'pen') onToolChange('pen');
                                openWheel();
                            }
                        }}
                        className={`${btnBase} ${wheelOpen || tool === 'pen' ? t.btnActive : t.btnIdle}`}
                        title={wheelOpen ? 'Close brush picker' : brush.brushType.charAt(0).toUpperCase() + brush.brushType.slice(1)}
                    >
                        {wheelOpen ? <CloseIcon size={16} /> : <ActiveBrushIcon />}
                    </button>
                    <button
                        onClick={() => onToolChange('eraser')}
                        className={`${btnBase} ${tool === 'eraser' ? t.btnActive : t.btnIdle}`}
                        title="Eraser"
                    >
                        <EraserIcon />
                    </button>

                    <div className={`my-0.5 h-0.5 w-6 rounded-full ${t.divider}`} />

                    <label
                        className={`${btnBase} relative cursor-pointer border-2 ${t.inkBorder} ${t.btnIdle}`}
                        title="Color"
                    >
                        <span
                            className="h-5 w-5 rounded-full border-2 border-stone-900/40 shadow-inner"
                            style={{ backgroundColor: brush.color }}
                        />
                        <input
                            type="color"
                            value={brush.color}
                            onChange={(e) => onBrushChange({ ...brush, color: e.target.value })}
                            className="absolute inset-0 cursor-pointer opacity-0"
                        />
                    </label>

                    <div className={`my-0.5 h-0.5 w-6 rounded-full ${t.divider}`} />

                    <button
                        ref={chevronBtnRef}
                        onClick={() => setOpen(o => !o)}
                        className={`${btnBase} ${open ? t.btnActive : t.btnIdle}`}
                        title={open ? 'Close panel' : 'Open panel'}
                    >
                        <ChevronIcon open={open} />
                    </button>
                </div>
            </div>
            <BrushWheel
                open={wheelOpen}
                current={brush.brushType}
                anchorRect={anchorRect}
                onSelect={(type) => {
                    onBrushTypeChange(type);
                    closeWheel();
                }}
                onClose={closeWheel}
            />

            {/* ---- EXPANDED PANEL ---- */}
            <div
                ref={panelRef}
                className={`fixed left-20 top-1/2 z-10 w-110 max-w-[calc(100vw-6.5rem)] -translate-y-1/2 rounded-3xl border-2 p-4 transition-all duration-200 ease-out ${t.panelBg} ${t.hardShadow} ${open ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none -translate-x-2 opacity-0'}`}
                style={{ maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }}
            >
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-8 gap-y-0">
                    <div>
                        <Section label="Brush">
                            <div className="mb-2 flex items-center gap-2">
                                <span className={`text-xs font-bold ${t.textMuted}`}>Size</span>
                                <span className={`ml-auto rounded-md border px-1.5 py-0.5 text-[11px] font-black tabular-nums ${t.inkBorder} ${t.dark ? 'bg-neutral-800 text-amber-300' : 'bg-amber-200 text-stone-950'}`}>
                                    {brush.width}px
                                </span>
                            </div>
                            <input
                                type="range"
                                min={1}
                                max={40}
                                value={brush.width}
                                onChange={(e) => onBrushChange({ ...brush, width: Number(e.target.value) })}
                                className={`w-full cursor-pointer ${t.dark ? 'accent-amber-400' : 'accent-stone-900'}`}
                            />

                            <div className="mt-3">
                                <div className={`mb-2 text-[10px] font-black uppercase tracking-wider ${t.textFaint}`}>
                                    Presets
                                </div>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {PRESETS.map((p) => {
                                        const active = brush.width === p.width;
                                        return (
                                            <button
                                                key={p.label}
                                                onClick={() => onBrushChange({ ...brush, width: p.width })}
                                                title={p.label}
                                                className={`flex h-10 items-center justify-center rounded-xl text-xs font-bold transition-all active:scale-95 ${active
                                                    ? t.dark
                                                        ? 'bg-amber-400 text-stone-950 border-2 border-neutral-700'
                                                        : 'bg-stone-900 text-amber-300 border-2 border-stone-900'
                                                    : t.panelBtnIdle
                                                    }`}
                                            >
                                                <span
                                                    className="rounded-full"
                                                    style={{
                                                        width: Math.min(p.width, 20),
                                                        height: Math.min(p.width, 20),
                                                        backgroundColor: active
                                                            ? t.dark
                                                                ? '#0a0a0a'
                                                                : '#fcd34d'
                                                            : 'currentColor',
                                                    }}
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="mt-3">
                                <div className={`mb-2 text-[10px] font-black uppercase tracking-wider ${t.textFaint}`}>
                                    Pressure
                                </div>
                                <div className="grid grid-cols-3 gap-1.5">
                                    {(['off', 'linear', 'ease'] as const).map((mode) => {
                                        const active = brush.pressureMode === mode;
                                        return (
                                            <button
                                                key={mode}
                                                onClick={() => onBrushChange({ ...brush, pressureMode: mode })}
                                                className={`flex h-8 items-center justify-center rounded-xl text-xs font-bold capitalize transition-all active:scale-95 ${active
                                                    ? t.dark
                                                        ? 'bg-amber-400 text-stone-950 border-2 border-neutral-700'
                                                        : 'bg-stone-900 text-amber-300 border-2 border-stone-900'
                                                    : t.panelBtnIdle
                                                    }`}
                                            >
                                                {mode}
                                            </button>
                                        );
                                    })}
                                </div>
                                {brush.pressureMode !== 'off' && (
                                    <div className="mt-2 flex items-center gap-2">
                                        <span className={`text-xs font-medium ${t.textMuted}`}>Min width</span>
                                        <input
                                            type="range"
                                            min={5}
                                            max={100}
                                            step={5}
                                            value={Math.round(brush.pressureMin * 100)}
                                            onChange={(e) =>
                                                onBrushChange({ ...brush, pressureMin: Number(e.target.value) / 100 })
                                            }
                                            className={`ml-auto w-24 cursor-pointer ${t.dark ? 'accent-amber-400' : 'accent-stone-900'}`}
                                        />
                                        <span className={`w-10 text-xs font-bold tabular-nums ${t.textMuted}`}>
                                            {Math.round(brush.pressureMin * 100)}%
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="mt-3 flex items-center gap-2">
                                <span className={`text-xs font-bold ${t.textMuted}`}>Preview</span>
                                <div
                                    className={`ml-auto flex h-10 w-10 items-center justify-center rounded-xl border-2 ${t.inkBorder}`}
                                    style={{ backgroundColor: t.dark ? '#0a0a0a' : '#FFFDF7' }}
                                >
                                    <div
                                        className="rounded-full transition-all duration-150"
                                        style={{
                                            width: brush.width,
                                            height: brush.width,
                                            backgroundColor:
                                                tool === 'eraser' ? (t.dark ? '#6b6b6b' : '#d4d4d4') : brush.color,
                                            opacity: tool === 'eraser' ? 0.8 : 1,
                                        }}
                                    />
                                </div>
                            </div>
                        </Section>

                        <Section label="Brush Type">
                            <div className="grid grid-cols-1 gap-1.5">
                                {(['pen', 'pencil', 'marker', 'highlighter', 'calligraphy'] as const).map((b) => {
                                    const Icon = BRUSH_ICONS[b];
                                    const active = brush.brushType === b;
                                    return (
                                        <button
                                            key={b}
                                            onClick={() => onBrushTypeChange(b)}
                                            className={`flex h-9 items-center gap-2 rounded-xl px-2.5 text-xs font-bold capitalize transition-all active:scale-95 ${active
                                                ? t.dark
                                                    ? 'bg-amber-400 text-stone-950 border-2 border-neutral-700'
                                                    : 'bg-stone-900 text-amber-300 border-2 border-stone-900'
                                                : t.panelBtnIdle
                                                }`}
                                        >
                                            <Icon />
                                            <span>{b}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </Section>
                    </div>

                    <div>
                        <Section label="History">
                            <div className="grid grid-cols-2 gap-1.5">
                                <PanelButton onClick={handleUndo} title="Undo (Ctrl Z)">
                                    <UndoIcon /> <span>Undo</span>
                                </PanelButton>
                                <PanelButton onClick={handleRedo} title="Redo (Ctrl Shift Z)">
                                    <RedoIcon /> <span>Redo</span>
                                </PanelButton>
                            </div>
                        </Section>
                        {showFull && (
                            <Section label="View">
                                <div className="mb-2 flex items-center gap-2">
                                    <span className={`text-xs font-bold ${t.textMuted}`}>Zoom</span>
                                    <span className={`ml-auto rounded-md border px-1.5 py-0.5 text-[11px] font-black tabular-nums ${t.inkBorder} ${t.dark ? 'bg-neutral-800 text-sky-300' : 'bg-sky-200 text-stone-950'}`}>
                                        {Math.round(scale * 100)}%
                                    </span>
                                </div>
                                <div className="grid grid-cols-4 gap-1.5">
                                    <PanelButton onClick={onZoomOut} title="Zoom out">
                                        <ZoomOutIcon />
                                    </PanelButton>
                                    <PanelButton onClick={onZoomIn} title="Zoom in">
                                        <ZoomInIcon />
                                    </PanelButton>
                                    <PanelButton onClick={onResetZoom} title="100%">
                                        <span className="text-xs font-black">1:1</span>
                                    </PanelButton>
                                    <PanelButton onClick={onFit} title="Fit drawing">
                                        <FitIcon />
                                    </PanelButton>
                                </div>
                            </Section>
                        )}

                        {trace && showFull && (
                            <Section label="Trace">
                                <div className="mb-2 flex items-center gap-2">
                                    <span className={`text-xs font-bold ${t.textMuted}`}>Opacity</span>
                                    <span className={`ml-auto text-xs font-bold tabular-nums ${t.textMuted}`}>
                                        {Math.round(trace.opacity * 100)}%
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={Math.round(trace.opacity * 100)}
                                    onChange={(e) => onTraceChange({ ...trace, opacity: Number(e.target.value) / 100 })}
                                    className={`w-full cursor-pointer ${t.dark ? 'accent-amber-400' : 'accent-stone-900'}`}
                                />

                                <button
                                    onClick={() => onTraceEditingChange(!traceEditing)}
                                    className={`mt-2 w-full rounded-xl px-2 py-1.5 text-xs font-bold transition-all active:scale-95 ${traceEditing
                                        ? t.dark
                                            ? 'bg-amber-400 text-stone-950 border-2 border-neutral-700'
                                            : 'bg-stone-900 text-amber-300 border-2 border-stone-900'
                                        : t.panelBtnIdle
                                        }`}
                                    title="Move or resize the trace image"
                                >
                                    {traceEditing ? '✓ Editing position' : 'Move / Resize'}
                                </button>

                                <button
                                    onClick={onTraceRemove}
                                    className={`mt-2 w-full rounded-xl px-2 py-1.5 text-xs font-bold transition-colors ${t.panelBtnDanger}`}
                                >
                                    Remove trace
                                </button>
                            </Section>
                        )}

                        {showFull && (
                            <Section label="Appearance" last>
                                <div className="flex items-center gap-2">
                                    <span className={`text-xs font-bold ${t.textMuted}`}>Theme</span>
                                    <button
                                        onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
                                        className={`ml-auto rounded-xl border-2 px-2.5 py-1 text-xs font-black transition-all active:scale-95 ${t.inkBorder} ${t.dark
                                            ? 'bg-neutral-800 text-amber-300 hover:bg-neutral-700'
                                            : 'bg-amber-200 text-stone-950 hover:bg-amber-300'
                                            }`}
                                    >
                                        {theme === 'light' ? 'Light → Dark' : 'Dark → Light'}
                                    </button>
                                </div>
                            </Section>
                        )}
                    </div>

                    {/* Full-width sections below the two columns */}
                    <div className="col-span-2">
                        <Section label="Views">
                            <button
                                onClick={onSaveBookmark}
                                className={`mb-2 w-full rounded-xl border-2 px-2 py-1.5 text-xs font-black transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${t.inkBorder} ${t.hardShadowSm} ${t.dark
                                    ? 'bg-neutral-800 text-amber-300 hover:bg-neutral-700'
                                    : 'bg-amber-200 text-stone-950 hover:bg-amber-300'
                                    }`}
                                title="Save current view (Ctrl+Shift+S)"
                            >
                                + Save current view
                            </button>

                            {bookmarks.length === 0 ? (
                                <div className={`text-xs italic ${t.textFaint}`}>
                                    No saved views
                                </div>
                            ) : (
                                <ul className="space-y-1">
                                    {bookmarks.map((b, i) => (
                                        <li key={b.id} className="group flex items-center gap-1">
                                            <button
                                                onClick={() => onJumpToBookmark(b)}
                                                className={`flex-1 truncate rounded-xl px-2.5 py-1 text-left text-xs font-semibold transition-colors ${t.dark
                                                    ? 'text-neutral-200 hover:bg-neutral-800'
                                                    : 'text-stone-800 hover:bg-amber-100'
                                                    }`}
                                                title={`Jump to "${b.name}" (Ctrl+Shift+${i + 1})`}
                                            >
                                                <span className={`font-black ${t.textFaint}`}>{i + 1}.</span> {b.name}
                                            </button>
                                            <button
                                                onClick={() => onDeleteBookmark(b.id)}
                                                className={`rounded-lg p-1 opacity-0 transition-opacity group-hover:opacity-100 ${t.dark
                                                    ? 'text-neutral-400 hover:bg-neutral-800 hover:text-rose-400'
                                                    : 'text-stone-500 hover:bg-rose-100 hover:text-rose-600'
                                                    }`}
                                                title="Delete bookmark"
                                                aria-label={`Delete bookmark ${b.name}`}
                                            >
                                                <CloseIcon size={12} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Section>
                    </div>

                    <div className="col-span-2">
                        <Section label="File" last>
                            <div className="grid grid-cols-2 gap-1.5">
                                <PanelButton onClick={onExport} title="Export PNG">
                                    <DownloadIcon /> <span>Save</span>
                                </PanelButton>
                                <PanelButton onClick={handleClear} title="Clear canvas" danger>
                                    <TrashIcon /> <span>Clear</span>
                                </PanelButton>
                            </div>

                            <div className="mt-2 grid grid-cols-2 gap-1.5">
                                <PanelButton onClick={onAddReference} title={hasReference ? 'Replace reference' : 'Add reference'}>
                                    <ImageIcon /> <span>{hasReference ? 'Replace' : 'Reference'}</span>
                                </PanelButton>
                                <PanelButton onClick={onAddTrace} title="Add trace image">
                                    <ImageIcon /> <span>Trace</span>
                                </PanelButton>
                            </div>
                        </Section>
                    </div>
                </div>
            </div>
        </>
    );
}

function Section({
    label, children, last,
}: { label: string; children: React.ReactNode; last?: boolean }) {
    const t = useTokens();
    return (
        <div className={last ? '' : 'mb-4'}>
            <div className={`mb-2 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${t.dark ? 'bg-neutral-800 text-neutral-300' : 'bg-stone-200/80 text-stone-700'
                }`}>
                {label}
            </div>
            {children}
        </div>
    );
}

function PanelButton({
    children, onClick, title, danger,
}: { children: React.ReactNode; onClick: () => void; title: string; danger?: boolean }) {
    const t = useTokens();
    const base = 'flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition-all active:scale-95';
    return (
        <button
            onClick={onClick}
            title={title}
            className={`${base} ${danger ? t.panelBtnDanger : t.panelBtnIdle}`}
        >
            {children}
        </button>
    );
}