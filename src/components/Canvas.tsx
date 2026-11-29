import type { RefObject } from 'react';

type Props = {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    cursorRef: RefObject<HTMLDivElement | null>;
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => void;
    onPointerUp: (e: React.PointerEvent<HTMLCanvasElement>) => void;
    onPointerLeave: () => void;
};

export default function Canvas({
    canvasRef,
    cursorRef,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerLeave,
}: Props) {
    return (
        <>
            <canvas
                ref={canvasRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onPointerLeave={onPointerLeave}
                onContextMenu={(e) => e.preventDefault()}
                className="block cursor-none touch-none"
            />
            <div
                ref={cursorRef}
                className="pointer-events-none fixed left-0 top-0 z-0 rounded-full border-2"
                style={{ opacity: 0, transition: 'opacity 80ms, width 60ms, height 60ms' }}
                aria-hidden
            />
        </>
    );
}