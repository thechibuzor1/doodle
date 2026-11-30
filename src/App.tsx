import { useCallback, useEffect, useRef, useState } from 'react';
import Canvas from './components/Canvas';
import Toolbar from './components/Toolbar';
import Minimap from './components/Minimap';
import ReferencePanel from './components/ReferencePanel';
import { useCanvas } from './hooks/useCanvas';
import { useBookmarks } from './hooks/useBookmarks';
import { useReference } from './hooks/useReference';
import { ThemeProvider } from './lib/ThemeProvider';
import { putImage } from './lib/images';
import { loadTrace, saveTrace } from './lib/storage';
import type { BrushSettings, Tool, Theme, Bookmark, TraceImage } from './types';

export default function App() {
  const [brush, setBrush] = useState<BrushSettings>({
    color: '#000000',
    width: 3,
    pressureMode: 'ease',
    pressureMin: 0.2,
    brushType: 'pen',       // ← add this
  });
  const [tool, setTool] = useState<Tool>('pen');
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('doodle:theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [trace, setTrace] = useState<TraceImage | null>(() => loadTrace());

  useEffect(() => {
    saveTrace(trace);
  }, [trace]);

  useEffect(() => {
    localStorage.setItem('doodle:theme', theme);
  }, [theme]);

  const handleThemeChange = (t: Theme) => {
    setTheme(t);
    setBrush((b) => {
      if (t === 'dark' && b.color === '#000000') return { ...b, color: '#ffffff' };
      if (t === 'light' && b.color === '#ffffff') return { ...b, color: '#000000' };
      return b;
    });
  };

  const handleToolChange = (t: Tool) => {
    setTool(t);
    if (t === 'eraser') {
      setBrush((b) => (b.width < 8 ? { ...b, width: 16 } : b));
    }
  };

  const { bookmarks, add: addBookmark, remove: removeBookmark, clearAll: clearBookmarks } = useBookmarks();
  const { reference, addReference, updateReference, removeReference } = useReference();


  const {
    canvasRef,
    cursorRef,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    hideCursor,
    clear,
    undo,
    redo,
    exportPNG,
    scale,
    zoomBy,
    resetZoom,
    fitToDrawing,
    version,
    strokesRef,
    viewRef,
    bgRef,
    jumpTo,
    getCurrentView,
    applyView,
  } = useCanvas(brush, tool, theme, trace);

  const handleClear = useCallback(() => {
    if (strokesRef.current.length === 0 && bookmarks.length === 0) return;
    const ok = window.confirm('Clear the drawing and all saved views?');
    if (!ok) return;
    clear();
    clearBookmarks();
  }, [clear, clearBookmarks, bookmarks.length, strokesRef]);

  // --- Bookmarks ---
  const handleSaveBookmark = useCallback(() => {
    const name = window.prompt('Name this view:', `View ${bookmarks.length + 1}`);
    if (name === null) return;
    addBookmark(name, getCurrentView());
  }, [addBookmark, bookmarks.length, getCurrentView]);

  const handleJumpToBookmark = (b: Bookmark) => {
    applyView(b.view);
  };

  const handleDeleteBookmark = (id: string) => {
    removeBookmark(id);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || !e.shiftKey) return;

      if (e.code === 'KeyS') {
        e.preventDefault();
        handleSaveBookmark();
        return;
      }

      const match = /^Digit([1-9])$/.exec(e.code);
      if (match) {
        const idx = Number(match[1]) - 1;
        const b = bookmarks[idx];
        if (b) {
          e.preventDefault();
          applyView(b.view);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookmarks, applyView, handleSaveBookmark]);

  const handleZoomIn = useCallback(() => zoomBy(1.25), [zoomBy]);
  const handleZoomOut = useCallback(() => zoomBy(0.8), [zoomBy]);

  // --- File pickers ---
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const traceInputRef = useRef<HTMLInputElement>(null);

  const handleAddReference = () => referenceInputRef.current?.click();
  const handleAddTrace = () => traceInputRef.current?.click();

  const handleReferenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await addReference(file);
    e.target.value = '';
  };

  const handleTraceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = crypto.randomUUID();
    await putImage(id, file);

    const bitmap = await createImageBitmap(file);
    const view = viewRef.current!;
    const canvas = canvasRef.current!;
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.width / dpr;
    const cssH = canvas.height / dpr;
    const worldCenterX = (cssW / 2 - view.offsetX) / view.scale;
    const worldCenterY = (cssH / 2 - view.offsetY) / view.scale;

    const targetWorldW = (cssW * 0.7) / view.scale;
    const aspect = bitmap.width / bitmap.height;
    const worldW = targetWorldW;
    const worldH = worldW / aspect;

    setTrace({
      id,
      worldX: worldCenterX - worldW / 2,
      worldY: worldCenterY - worldH / 2,
      worldW,
      worldH,
      opacity: 0.35,
    });
    e.target.value = '';
  };

  return (
    <ThemeProvider value={theme}>
      <div className="fixed inset-0 overflow-hidden">
        <Canvas
          canvasRef={canvasRef}
          cursorRef={cursorRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={hideCursor}
        />

        <Toolbar
          brush={brush}
          tool={tool}
          theme={theme}
          scale={scale}
          onBrushChange={setBrush}
          onToolChange={handleToolChange}
          onThemeChange={handleThemeChange}
          onClear={handleClear}
          onUndo={undo}
          onRedo={redo}
          onExport={exportPNG}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={resetZoom}
          onFit={fitToDrawing}
          bookmarks={bookmarks}
          onSaveBookmark={handleSaveBookmark}
          onJumpToBookmark={handleJumpToBookmark}
          onDeleteBookmark={handleDeleteBookmark}
          trace={trace}
          onTraceChange={setTrace}
          onTraceRemove={() => setTrace(null)}
          hasReference={reference !== null}
          onAddReference={handleAddReference}
          onAddTrace={handleAddTrace}
          brushType={brush.brushType}                                     
          onBrushTypeChange={(b) => setBrush({ ...brush, brushType: b })}  
        />

        <Minimap
          strokesRef={strokesRef}
          viewRef={viewRef}
          version={version}
          scale={scale}
          bgRef={bgRef}
          onJump={jumpTo}
          mainCanvasRef={canvasRef}
        />

        {reference && (
          <ReferencePanel
            reference={reference}
            onChange={updateReference}
            onRemove={removeReference}
          />
        )}

        <input
          ref={referenceInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleReferenceUpload}
        />
        <input
          ref={traceInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleTraceUpload}
        />
      </div>
    </ThemeProvider>
  );
}