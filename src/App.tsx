import { useState } from 'react';
import HomeScreen from './screens/HomeScreen';
import PictionaryScreen from './screens/PictionaryScreen';
import { ThemeProvider } from './lib/ThemeProvider';
import type { Theme } from './types';

export default function App() {
  const [theme] = useState<Theme>(() => {
    const saved = localStorage.getItem('doodle:theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [screen, setScreen] = useState<'home' | 'pictionary'>('home');

  return (
    <ThemeProvider value={theme}>
      {screen === 'home' && (
        <HomeScreen onSelect={(game) => setScreen(game)} />
      )}
      {screen === 'pictionary' && (
        <PictionaryScreen onExit={() => setScreen('home')} />
      )}
    </ThemeProvider>
  );
}