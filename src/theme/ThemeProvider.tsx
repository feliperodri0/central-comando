import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { themes, type Colors, type Mode, type ThemeId } from './tokens';

export type ModeChoice = Mode | 'system';
export type Appearance = { theme: ThemeId; mode: ModeChoice };

const KEY = 'appearance';
const DEFAULT: Appearance = { theme: 'vinho', mode: 'system' };

type Theme = { colors: Colors; mode: Mode; appearance: Appearance; choose: (change: Partial<Appearance>) => void };

const Context = createContext<Theme | null>(null);

async function readSaved(): Promise<Appearance> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
    return {
      theme: Object.hasOwn(themes, saved.theme) ? saved.theme : DEFAULT.theme,
      mode: saved.mode === 'light' || saved.mode === 'dark' ? saved.mode : DEFAULT.mode,
    };
  } catch {
    return DEFAULT;
  }
}

/** Holds the choice kept on this device. Renders nothing until it is read, so the app never flashes another theme. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearance] = useState<Appearance>();

  useEffect(() => {
    readSaved().then(setAppearance);
  }, []);

  if (!appearance) return null;

  const mode = appearance.mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance.mode;
  const choose = (change: Partial<Appearance>) => {
    const next = { ...appearance, ...change };
    setAppearance(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };
  return <Context value={{ colors: themes[appearance.theme][mode], mode, appearance, choose }}>{children}</Context>;
}

export function useTheme(): Theme {
  const theme = use(Context);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
