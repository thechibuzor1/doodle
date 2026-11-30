import { useRef } from 'react';
import { useTheme } from '../lib/themeContext';
import { CloseIcon } from './icons';
import type { ReferenceState } from '../hooks/useReference';

type Props = {
  reference: ReferenceState;
  onChange: (patch: Partial<ReferenceState>) => void;
  onRemove: () => void;
};

export default function ReferencePanel({ reference, onChange, onRemove }: Props) {
  const theme = useTheme();
  const dark = theme === 'dark';

  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const resizeRef = useRef<{ sx: number; sy: number; ow: number; oh: number } | null>(null);

  const onDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: reference.x, oy: reference.y };
  };

  const onDragMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const nx = dragRef.current.ox + (e.clientX - dragRef.current.sx);
    const ny = dragRef.current.oy + (e.clientY - dragRef.current.sy);
    // Clamp so at least 40px stays on-screen.
    onChange({
      x: Math.max(-reference.width + 40, Math.min(window.innerWidth - 40, nx)),
      y: Math.max(0, Math.min(window.innerHeight - 40, ny)),
    });
  };

  const onDragEnd = () => { dragRef.current = null; };

  const onResizeStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    resizeRef.current = { sx: e.clientX, sy: e.clientY, ow: reference.width, oh: reference.height };
  };

  const onResizeMove = (e: React.PointerEvent) => {
    if (!resizeRef.current) return;
    const dx = e.clientX - resizeRef.current.sx;
    const aspect = resizeRef.current.ow / resizeRef.current.oh;
    const newW = Math.max(120, resizeRef.current.ow + dx);
    onChange({ width: newW, height: newW / aspect });
  };

  const onResizeEnd = () => { resizeRef.current = null; };

  return (
    <div
      className="fixed z-10 select-none"
      style={{
        left: reference.x,
        top: reference.y,
        width: reference.width,
        height: reference.height,
      }}
    >
      <div
        className={`h-full w-full overflow-hidden rounded-lg border shadow-md ${
          dark ? 'border-neutral-700 bg-neutral-900' : 'border-stone-200 bg-white'
        }`}
      >
        <img
          src={reference.url}
          alt="Reference"
          draggable={false}
          className="h-full w-full cursor-move object-contain"
          style={{ opacity: reference.opacity }}
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        />
      </div>
      <button
        onClick={onRemove}
        className={`absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md ${
          dark
            ? 'bg-neutral-900/80 text-neutral-300 hover:bg-neutral-800'
            : 'bg-white/80 text-stone-600 hover:bg-white'
        }`}
        title="Remove reference"
        aria-label="Remove reference"
      >
        <CloseIcon size={12} />
      </button>
      <div
        className="absolute bottom-0 right-0 h-4 w-4 cursor-se-resize"
        onPointerDown={onResizeStart}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeEnd}
        onPointerCancel={onResizeEnd}
        style={{
          background: dark
            ? 'linear-gradient(135deg, transparent 50%, #525252 50%)'
            : 'linear-gradient(135deg, transparent 50%, #d6d3d1 50%)',
          borderRadius: '0 0 6px 0',
        }}
      />
    </div>
  );
}