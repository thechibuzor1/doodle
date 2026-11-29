import { useEffect, useState } from 'react';
import Canvas from './components/Canvas';
import Toolbar from './components/Toolbar';
import { useCanvas } from './hooks/useCanvas';
import type { BrushSettings, Tool, Theme } from './types';
import { ThemeProvider } from './lib/ThemeProvider';
import Minimap from './components/Minimap';

export default function App() {

  const [brush, setBrush] = useState<BrushSettings>({
    color: '#000000',
    width: 3,
    pressureMode: 'ease',
    pressureMin: 0.2,
  });

  const [tool, setTool] = useState<Tool>('pen');
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('doodle:theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    localStorage.setItem('doodle:theme', theme);
  }, [theme]);

  const handleThemeChange = (t: Theme) => {
    setTheme(t);
    if (t === 'dark' && brush.color === '#000000') {
      setBrush({ ...brush, color: '#ffffff' });
    } else if (t === 'light' && brush.color === '#ffffff') {
      setBrush({ ...brush, color: '#000000' });
    }
  };
  const handleToolChange = (t: Tool) => {
    setTool(t);
    // Give the eraser a usable default size.
    if (t === 'eraser' && brush.width < 8) {
      setBrush({ ...brush, width: 16 });
    }
  };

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
  } = useCanvas(brush, tool, theme);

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
          onClear={clear}
          onUndo={undo}
          onRedo={redo}
          onExport={exportPNG}
          onZoomIn={() => zoomBy(1.25)}
          onZoomOut={() => zoomBy(0.8)}
          onResetZoom={resetZoom}
          onFit={fitToDrawing}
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
      </div>
    </ThemeProvider>
  );
}