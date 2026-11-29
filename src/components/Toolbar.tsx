import { useState } from 'react';
import type { BrushSettings, Tool, Theme } from '../types';
import { ChevronIcon, DownloadIcon, EraserIcon, FitIcon, PenIcon, RedoIcon, TrashIcon, UndoIcon, ZoomInIcon, ZoomOutIcon } from './icons';
import { useTheme } from '../lib/themeContext';


function useTokens() {
    const theme = useTheme();
    const dark = theme === 'dark';

    return {
        theme,
        dark,
        // Surfaces
        railBg: dark ? 'bg-neutral-900 border-neutral-800' : 'bg-stone-50 border-stone-200',
        panelBg: dark ? 'bg-neutral-900 border-neutral-800' : 'bg-stone-50 border-stone-200',
        divider: dark ? 'bg-neutral-800' : 'bg-stone-200',

        // Text
        textPrimary: dark ? 'text-neutral-100' : 'text-stone-900',
        textMuted: dark ? 'text-neutral-400' : 'text-stone-500',
        textFaint: dark ? 'text-neutral-500' : 'text-stone-400',

        // Buttons
        btnIdle: dark
            ? 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100'
            : 'text-stone-500 hover:bg-stone-200 hover:text-stone-900',
        btnActive: dark ? 'bg-neutral-800 text-white' : 'bg-stone-900 text-white',

        // Panel buttons
        panelBtnIdle: dark
            ? 'text-neutral-300 hover:bg-neutral-800'
            : 'text-stone-700 hover:bg-stone-200',
        panelBtnDanger: dark
            ? 'text-red-400 hover:bg-red-500/10'
            : 'text-red-600 hover:bg-red-50',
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
};

export default function Toolbar(props: Props) {
    const [open, setOpen] = useState(false);
    const t = useTokens();
    const {
        brush, tool, theme, scale,
        onBrushChange, onToolChange, onThemeChange,
        onClear, onUndo, onRedo, onExport,
        onZoomIn, onZoomOut, onResetZoom, onFit,
    } = props;

    const btnBase =
        'flex h-10 w-10 items-center justify-center rounded-lg transition-colors';

    const PRESETS = [
        { label: 'Thin', width: 2 },
        { label: 'Medium', width: 6 },
        { label: 'Thick', width: 14 },
        { label: 'Extra', width: 28 },
    ];

    return (
        <>
            {/* ---- RAIL (independent, always centered) ---- */}
            <div className="fixed left-4 top-1/2 z-10 -translate-y-1/2">
                <div className={`flex flex-col items-center gap-1 rounded-2xl border p-2 shadow-sm ${t.railBg}`}>
                    <button
                        onClick={() => onToolChange('pen')}
                        className={`${btnBase} ${tool === 'pen' ? t.btnActive : t.btnIdle}`}
                        title="Pen"
                    >
                        <PenIcon />
                    </button>
                    <button
                        onClick={() => onToolChange('eraser')}
                        className={`${btnBase} ${tool === 'eraser' ? t.btnActive : t.btnIdle}`}
                        title="Eraser"
                    >
                        <EraserIcon />
                    </button>

                    <div className={`my-1 h-px w-6 ${t.divider}`} />

                    <label className={`${btnBase} relative cursor-pointer ${t.btnIdle}`} title="Color">
                        <span
                            className="h-5 w-5 rounded-full border border-black/10 shadow-inner"
                            style={{ backgroundColor: brush.color }}
                        />
                        <input
                            type="color"
                            value={brush.color}
                            onChange={(e) => onBrushChange({ ...brush, color: e.target.value })}
                            className="absolute inset-0 cursor-pointer opacity-0"
                        />
                    </label>

                    <div className={`my-1 h-px w-6 ${t.divider}`} />

                    <button
                        onClick={() => setOpen(o => !o)}
                        className={`${btnBase} ${open ? t.btnActive : t.btnIdle}`}
                        title={open ? 'Close panel' : 'Open panel'}
                    >
                        <ChevronIcon open={open} />
                    </button>
                </div>
            </div>

            {/* ---- EXPANDED PANEL ---- */}
            <div
                className={`fixed left-19 top-1/2 z-10 w-64 -translate-y-1/2 rounded-2xl border p-4 shadow-sm transition-all duration-200 ease-out ${t.panelBg} ${open
                    ? 'pointer-events-auto translate-x-0 opacity-100'
                    : 'pointer-events-none -translate-x-2 opacity-0'
                    }`}
            >
                <Section label="Brush">
                    <div className="mb-2 flex items-center gap-2">
                        <span className={`text-xs font-medium ${t.textMuted}`}>Size</span>
                        <span className={`ml-auto text-xs tabular-nums ${t.textMuted}`}>
                            {brush.width}px
                        </span>
                    </div>
                    <input
                        type="range"
                        min={1}
                        max={40}
                        value={brush.width}
                        onChange={(e) => onBrushChange({ ...brush, width: Number(e.target.value) })}
                        className={`w-full ${t.dark ? 'accent-neutral-200' : 'accent-stone-900'}`}
                    />

                    <div className="mt-3">
                        <div className={`mb-2 text-[10px] font-semibold uppercase tracking-wider ${t.textFaint}`}>
                            Presets
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                            {PRESETS.map((p) => {
                                const active = brush.width === p.width;
                                return (
                                    <button
                                        key={p.label}
                                        onClick={() => onBrushChange({ ...brush, width: p.width })}
                                        title={p.label}
                                        className={`flex h-10 items-center justify-center rounded-lg transition-colors ${active ? t.btnActive : t.panelBtnIdle
                                            }`}
                                    >
                                        <span
                                            className="rounded-full"
                                            style={{
                                                width: Math.min(p.width, 20),
                                                height: Math.min(p.width, 20),
                                                backgroundColor: active ? '#ffffff' : 'currentColor',
                                            }}
                                        />
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="mt-3">
                        <div className={`mb-2 text-[10px] font-semibold uppercase tracking-wider ${t.textFaint}`}>
                            Pressure
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                            {(['off', 'linear', 'ease'] as const).map((mode) => {
                                const active = brush.pressureMode === mode;
                                return (
                                    <button
                                        key={mode}
                                        onClick={() => onBrushChange({ ...brush, pressureMode: mode })}
                                        className={`flex h-8 items-center justify-center rounded-lg text-xs font-medium capitalize transition-colors ${active ? t.btnActive : t.panelBtnIdle
                                            }`}
                                    >
                                        {mode}
                                    </button>
                                );
                            })}
                        </div>
                        {brush.pressureMode !== 'off' && (
                            <div className="mt-2 flex items-center gap-2">
                                <span className={`text-xs ${t.textMuted}`}>Min width</span>
                                <input
                                    type="range"
                                    min={5}
                                    max={100}
                                    step={5}
                                    value={Math.round(brush.pressureMin * 100)}
                                    onChange={(e) =>
                                        onBrushChange({ ...brush, pressureMin: Number(e.target.value) / 100 })
                                    }
                                    className={`ml-auto w-24 ${t.dark ? 'accent-neutral-200' : 'accent-stone-900'}`}
                                />
                                <span className={`w-10 text-xs tabular-nums ${t.textMuted}`}>
                                    {Math.round(brush.pressureMin * 100)}%
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                        <span className={`text-xs font-medium ${t.textMuted}`}>Preview</span>
                        <div
                            className={`ml-auto flex h-10 w-10 items-center justify-center rounded-lg border ${t.dark ? 'border-neutral-700' : 'border-black/10'
                                }`}
                            style={{ backgroundColor: t.dark ? '#0f0f0f' : '#ffffff' }}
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

                <Section label="History">
                    <div className="grid grid-cols-2 gap-1">
                        <PanelButton onClick={onUndo} title="Undo (Ctrl Z)">
                            <UndoIcon /> <span>Undo</span>
                        </PanelButton>
                        <PanelButton onClick={onRedo} title="Redo (Ctrl Shift Z)">
                            <RedoIcon /> <span>Redo</span>
                        </PanelButton>
                    </div>
                </Section>

                <Section label="View">
                    <div className="mb-2 flex items-center gap-2">
                        <span className={`text-xs ${t.textMuted}`}>Zoom</span>
                        <span className={`ml-auto text-xs tabular-nums ${t.textMuted}`}>{Math.round(scale * 100)}%</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                        <PanelButton onClick={onZoomOut} title="Zoom out">
                            <ZoomOutIcon />
                        </PanelButton>
                        <PanelButton onClick={onZoomIn} title="Zoom in">
                            <ZoomInIcon />
                        </PanelButton>
                        <PanelButton onClick={onResetZoom} title="100%">
                            <span className="text-xs">1:1</span>
                        </PanelButton>
                        <PanelButton onClick={onFit} title="Fit drawing">
                            <FitIcon />
                        </PanelButton>
                    </div>
                </Section>

                <Section label="File">
                    <div className="grid grid-cols-2 gap-1">
                        <PanelButton onClick={onExport} title="Export PNG">
                            <DownloadIcon /> <span>Save</span>
                        </PanelButton>
                        <PanelButton onClick={onClear} title="Clear canvas" danger>
                            <TrashIcon /> <span>Clear</span>
                        </PanelButton>
                    </div>
                </Section>

                <Section label="Appearance" last>
                    <div className="flex items-center gap-2">
                        <span className={`text-xs ${t.textMuted}`}>Theme</span>
                        <button
                            onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
                            className={`ml-auto rounded-md px-2 py-1 text-xs font-medium transition-colors ${t.textPrimary} ${t.dark ? 'hover:bg-white/10' : 'hover:bg-black/5'}`}
                        >
                            {theme === 'light' ? 'Light → Dark' : 'Dark → Light'}
                        </button>
                    </div>
                </Section>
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
            <div className={`mb-2 text-[10px] font-semibold uppercase tracking-wider ${t.textFaint}`}>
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
    const base = 'flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors';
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