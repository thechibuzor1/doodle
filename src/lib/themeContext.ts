import { createContext, useContext } from 'react';
import type { Theme } from '../types';

export const ThemeContext = createContext<Theme>('light');

export function useTheme() {
  return useContext(ThemeContext);
}