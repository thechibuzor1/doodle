import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { Stroke, View } from '../types';
import { drawStrokes } from '../lib/draw';
import { useTheme } from '../lib/themeContext';
import { CloseIcon, MapIcon } from './icons';

type Props = {
    strokesRef: RefObject<Stroke[]>;
    viewRef: RefObject<View>;
    mainCanvasRef: RefObject<HTMLCanvasElement | null>;
    version: number;
    scale: number;
    bgRef: RefObject<string>;
    onJump: (worldX: number, worldY: number) => void;
};

const MAP_W = 200;
const MAP_H = 140;
const PAD = 20; // world-units padding inside the map

export default function Minimap({
    strokesRef,
    viewRef,
    version,
    scale,
    bgRef,
    onJump,
    mainCanvasRef
}: Props) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [collapsed, setCollapsed] = useState(() => {
        if (typeof window === 'undefined') return false;
        return window.matchMedia('(max-width: 767px)').matches;
    });

    const draggingRef = useRef(false);
    const theme = useTheme();
    const dark = theme === 'dark';

    const inkBorder = dark ? 'border-neutral-700' : 'border-stone-900';
    const hardShadow = dark
        ? 'shadow-[4px_4px_0px_#000000]'
        : 'shadow-[4px_4px_0px_#1c1917]';
    const hardShadowSm = dark
        ? 'shadow-[3px_3px_0px_#000000]'
        : 'shadow-[3px_3px_0px_#1c1917]';

    // Compute world bounds and the map's view transform.
    // Shared by rendering and hit-testing (drag/click).
    const getMapView = useCallback(() => {
        const strokes = strokesRef.current ?? [];
        const dpr = window.devicePixelRatio || 1;

        if (strokes.length === 0) return null;

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const s of strokes) {
            for (const p of s.points) {
                if (p.x < minX) minX = p.x;
                if (p.y < minY) minY = p.y;
                if (p.x > maxX) maxX = p.x;
                if (p.y > maxY) maxY = p.y;
            }
        }
        if (!Number.isFinite(minX)) return null;

        // Include current viewport so the rectangle is always reachable.
        const main = viewRef.current!;
        const canvas = mainCanvasRef.current;
        if (canvas) {
            const cssW = canvas.width / dpr;
            const cssH = canvas.height / dpr;
            const viewMinX = (0 - main.offsetX) / main.scale;
            const viewMinY = (0 - main.offsetY) / main.scale;
            const viewMaxX = (cssW - main.offsetX) / main.scale;
            const viewMaxY = (cssH - main.offsetY) / main.scale;
            minX = Math.min(minX, viewMinX);
            minY = Math.min(minY, viewMinY);
            maxX = Math.max(maxX, viewMaxX);
            maxY = Math.max(maxY, viewMaxY);
        }

        const worldW = Math.max(1, maxX - minX + PAD * 2);
        const worldH = Math.max(1, maxY - minY + PAD * 2);

        const fitScale = Math.min(MAP_W / worldW, MAP_H / worldH);
        const cssW = MAP_W;
        const cssH = MAP_H;

        // Center the world bbox in the map.
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const mapView: View = {
            scale: fitScale,
            offsetX: cssW / 2 - cx * fitScale,
            offsetY: cssH / 2 - cy * fitScale,
        };

        return mapView;
    }, [strokesRef, viewRef, mainCanvasRef]);

    // Render the minimap whenever the version or scale changes.
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = MAP_W * dpr;
        canvas.height = MAP_H * dpr;

        const strokes = strokesRef.current ?? [];
        const mapView = getMapView();

        if (!mapView || strokes.length === 0) {
            // Empty state: fill background and exit.
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = bgRef.current ?? (dark ? '#0a0a0a' : '#FFFDF7');
            ctx.fillRect(0, 0, MAP_W, MAP_H);
            return;
        }

        drawStrokes(ctx, strokes, dpr, mapView, {
            background: bgRef.current ?? (dark ? '#0a0a0a' : '#FFFDF7'),
            grid: false,
            gridColor: '',
        });

        // Draw the main viewport rectangle.
        const main = viewRef.current!;
        const mainCanvas = mainCanvasRef.current;
        if (mainCanvas) {
            const cssW = mainCanvas.width / dpr;
            const cssH = mainCanvas.height / dpr;

            // World bounds of the main viewport.
            const vMinX = (0 - main.offsetX) / main.scale;
            const vMinY = (0 - main.offsetY) / main.scale;
            const vMaxX = (cssW - main.offsetX) / main.scale;
            const vMaxY = (cssH - main.offsetY) / main.scale;

            // World → map screen.
            const sx1 = vMinX * mapView.scale + mapView.offsetX;
            const sy1 = vMinY * mapView.scale + mapView.offsetY;
            const sx2 = vMaxX * mapView.scale + mapView.offsetX;
            const sy2 = vMaxY * mapView.scale + mapView.offsetY;

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            // Halo (inverse of the rect color)
            ctx.strokeStyle = dark ? 'rgba(0,0,0,0.7)' : 'rgba(255,253,247,0.95)';
            ctx.lineWidth = 3;
            ctx.strokeRect(sx1, sy1, sx2 - sx1, sy2 - sy1);

            // The rect itself
            ctx.strokeStyle = dark ? '#fbbf24' : '#0f766e';
            ctx.lineWidth = 1.75;
            ctx.strokeRect(sx1, sy1, sx2 - sx1, sy2 - sy1);
        }
    }, [version, scale, theme, strokesRef, viewRef, bgRef, dark, getMapView, mainCanvasRef, collapsed]);

    // Convert a mouse event on the minimap to a world coordinate.
    const eventToWorld = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const mapView = getMapView();
        if (!mapView) return null;
        const rect = e.currentTarget.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        return {
            x: (sx - mapView.offsetX) / mapView.scale,
            y: (sy - mapView.offsetY) / mapView.scale,
        };
    };

    const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        draggingRef.current = true;
        const world = eventToWorld(e);
        if (world) onJump(world.x, world.y);
    };

    const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!draggingRef.current) return;
        const world = eventToWorld(e);
        if (world) onJump(world.x, world.y);
    };

    const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        draggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    if (collapsed) {
        return (
            <button
                onClick={() => setCollapsed(false)}
                className={`fixed bottom-4 right-4 z-10 flex h-11 w-11 items-center justify-center rounded-2xl border-2 transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${inkBorder} ${hardShadowSm} ${
                    dark
                        ? 'bg-neutral-900 text-amber-300 hover:bg-neutral-800'
                        : 'bg-[#FFFDF7] text-stone-900 hover:bg-amber-100'
                }`}
                title="Show minimap"
                aria-label="Show minimap"
            >
                <MapIcon />
            </button>
        );
    }

    return (
        <div className="group fixed bottom-4 right-4 z-10">
            <div
                className={`relative overflow-hidden rounded-2xl border-2 transition-transform ${inkBorder} ${hardShadow}`}
            >
                <canvas
                    ref={canvasRef}
                    onPointerDown={handleDown}
                    onPointerMove={handleMove}
                    onPointerUp={handleUp}
                    onPointerCancel={handleUp}
                    className="block cursor-pointer touch-none"
                    style={{ width: `${MAP_W}px`, height: `${MAP_H}px` }}
                />
                {/* Collapse button */}
                <button
                    onClick={() => setCollapsed(true)}
                    className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg border-2 opacity-100 transition-all md:opacity-0 md:group-hover:opacity-100 ${inkBorder} ${
                        dark
                            ? 'bg-neutral-900/90 text-neutral-200 hover:bg-amber-400 hover:text-stone-950'
                            : 'bg-[#FFFDF7]/90 text-stone-800 hover:bg-amber-300 hover:text-stone-950'
                    }`}
                    title="Hide minimap"
                    aria-label="Hide minimap"
                >
                    <CloseIcon />
                </button>
            </div>
        </div>
    );
}