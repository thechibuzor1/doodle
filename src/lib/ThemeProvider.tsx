import type { ReactNode } from 'react';
import type { Theme } from '../types';
import { ThemeContext } from './themeContext';


export function ThemeProvider({ value, children }: { value: Theme; children: ReactNode }) {
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}