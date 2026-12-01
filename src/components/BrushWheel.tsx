import { useEffect, useRef } from 'react';
import type { BrushType } from '../types';
import {
    PenIcon,
    PencilIcon,
    MarkerIcon,
    HighlighterIcon,
    CalligraphyIcon,
} from './icons';
import { useTheme } from '../lib/themeContext';

type Props = {
    open: boolean;
    current: BrushType;
    onSelect: (b: BrushType) => void;
    onClose: () => void;
    anchorRect: DOMRect | null;
};

const BRUSHES: { type: BrushType; label: string; Icon: React.FC }[] = [
    { type: 'pen', label: 'Pen', Icon: PenIcon },
    { type: 'pencil', label: 'Pencil', Icon: PencilIcon },
    { type: 'marker', label: 'Marker', Icon: MarkerIcon },
    { type: 'highlighter', label: 'Highlighter', Icon: HighlighterIcon },
    { type: 'calligraphy', label: 'Calligraphy', Icon: CalligraphyIcon },
];

const RADIUS = 84;
const NODE_SIZE = 40;

export default function BrushWheel({ open, current, onSelect, onClose, anchorRect }: Props) {
    const theme = useTheme();
    const dark = theme === 'dark';
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
                onClose();
            }
        };
        window.addEventListener('pointerdown', onDown);
        return () => window.removeEventListener('pointerdown', onDown);
    }, [open, onClose]);

    if (!open || !anchorRect) return null;

    const cx = anchorRect.right + 12;
    const cy = anchorRect.top + anchorRect.height / 2;

    const count = BRUSHES.length;
    const startAngle = -Math.PI * 0.44;
    const endAngle = Math.PI * 0.44;

    return (
        <div ref={rootRef} className="fixed inset-0 z-20 pointer-events-none">
            {BRUSHES.map((b, i) => {
                const angle = startAngle + ((endAngle - startAngle) * i) / (count - 1);
                const x = cx + Math.cos(angle) * RADIUS;
                const y = cy + Math.sin(angle) * RADIUS;
                const active = current === b.type;

                return (
                    <button
                        key={b.type}
                        onPointerDown={(e) => { e.stopPropagation(); onSelect(b.type); }}
                        className={`group pointer-events-auto absolute flex items-center justify-center rounded-xl border shadow-md transition-all ${
                            active
                                ? (dark ? 'bg-neutral-800 border-neutral-600 text-white' : 'bg-stone-900 border-stone-900 text-white')
                                : (dark ? 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:bg-neutral-800' : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50')
                        }`}
                        style={{
                            left: x - NODE_SIZE / 2,
                            top: y - NODE_SIZE / 2,
                            width: NODE_SIZE,
                            height: NODE_SIZE,
                        }}
                        aria-label={b.label}
                    >
                        <b.Icon />
                        <div
                            className={`pointer-events-none absolute left-full top-1/2 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-medium opacity-0 shadow-sm transition-opacity duration-75 group-hover:opacity-100 ${
                                dark
                                    ? 'border-neutral-700 bg-neutral-800 text-neutral-100'
                                    : 'border-stone-200 bg-white text-stone-800'
                            }`}
                        >
                            {b.label}
                        </div>
                    </button>
                );
            })}
        </div>
    );
}