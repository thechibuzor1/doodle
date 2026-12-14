import { useEffect, useState } from 'react';
import HomeScreen from './screens/HomeScreen';
import PictionaryScreen from './screens/PictionaryScreen';
import { ThemeProvider } from './lib/ThemeProvider';
import {
  getRoomFromUrl,
  makeRoomCode,
  setRoomInUrl,
  clearRoomFromUrl,
  PUBLIC_ROOM_CODE,
} from './game/room';
import type { Theme } from './types';

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('doodle:theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    localStorage.setItem('doodle:theme', theme);
  }, [theme]);

  const [roomCode, setRoomCode] = useState<string | null>(() =>
    getRoomFromUrl(),
  );

  const handleCreateRoom = () => {
    const code = makeRoomCode();
    setRoomInUrl(code);
    setRoomCode(code);
  };

  const handleJoinRoom = (code: string) => {
    const trimmed = code.trim().toLowerCase();
    if (!trimmed) return;
    setRoomInUrl(trimmed);
    setRoomCode(trimmed);
  };

  const handleExit = () => {
    clearRoomFromUrl();
    setRoomCode(null);
  };

  useEffect(() => {
    const onPopState = () => setRoomCode(getRoomFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const handleJoinPublicRoom = () => {
    setRoomInUrl(PUBLIC_ROOM_CODE);
    setRoomCode(PUBLIC_ROOM_CODE);
  };

  return (
    <ThemeProvider value={theme}>
      <button
        onClick={toggleTheme}
        className={`fixed left-3 top-3 z-50 flex h-9 w-9 items-center justify-center rounded-xl border-2 text-sm transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${theme === 'dark'
          ? 'border-neutral-700 bg-neutral-900 text-amber-300 shadow-[3px_3px_0px_#000000] hover:bg-neutral-800'
          : 'border-stone-900 bg-white text-stone-900 shadow-[3px_3px_0px_#1c1917] hover:bg-stone-100'
          }`}
        title="Toggle theme"
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>

      {roomCode ? (
        <PictionaryScreen roomCode={roomCode} onExit={handleExit} />
      ) : (
        <HomeScreen
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onJoinPublicRoom={handleJoinPublicRoom}
        />
      )}
    </ThemeProvider>
  );
}