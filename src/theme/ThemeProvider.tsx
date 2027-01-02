import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Appearance as NativeAppearance, useColorScheme, type ViewStyle } from 'react-native';

import { secretInk, secretTheme, themes, type Colors, type Mode, type ThemeId } from './tokens';

export type ModeChoice = Mode | 'system';
export type Appearance = { theme: ThemeId; mode: ModeChoice; /** Wanted. It only applies to an unlocked account. */ secret: boolean };

const KEY = 'appearance';
const DEFAULT: Appearance = { theme: 'vinho', mode: 'system', secret: false };

type Shape = { card: ViewStyle; row: ViewStyle; header: ViewStyle; hero: ViewStyle };

type Theme = {
  colors: Colors;
  mode: Mode;
  shape: Shape;
  appearance: Appearance;
  choose: (change: Partial<Appearance>) => void;
};

const classicShape: Shape = {
  card: {
    paddingTop: 30,
    paddingBottom: 16,
    paddingHorizontal: 12,
    borderTopLeftRadius: 80,
    borderTopRightRadius: 80,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
  },
  row: {},
  header: { borderBottomWidth: 1 },
  hero: { borderBottomRightRadius: 90 },
};

const secretShape = (mode: Mode): Shape => {
  const { outline, shadow } = secretInk[mode];
  const border = { borderWidth: 2, borderColor: outline };
  return {
    card: { ...border, borderRadius: 20, padding: 8, paddingBottom: 14, boxShadow: `3px 3px 0 ${shadow}` },
    row: border,
    header: { borderBottomWidth: 2, borderBottomColor: outline },
    hero: { borderBottomWidth: 2, borderColor: outline, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  };
};

const Context = createContext<Theme | null>(null);

async function readSaved(): Promise<Appearance> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
    return {
      theme: Object.hasOwn(themes, saved.theme) ? saved.theme : DEFAULT.theme,
      mode: saved.mode === 'light' || saved.mode === 'dark' ? saved.mode : DEFAULT.mode,
      secret: saved.secret === true,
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

  const chosenMode = appearance?.mode;
  useEffect(() => {
    if (chosenMode) NativeAppearance.setColorScheme(chosenMode === 'system' ? 'auto' : chosenMode);
  }, [chosenMode]);

  if (!appearance) return null;

  const mode = appearance.mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance.mode;
  const choose = (change: Partial<Appearance>) => {
    const next = { ...appearance, ...change };
    setAppearance(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };
  const value = { colors: themes[appearance.theme][mode], mode, shape: classicShape, appearance, choose };
  return <Context value={value}>{children}</Context>;
}

/** Puts the secret theme over the free one. Use it through `SecretThemeProvider`. */
export function SecretColors({ active, children }: { active: boolean; children: ReactNode }) {
  const theme = useTheme();
  const value = active ? { ...theme, colors: secretTheme[theme.mode], shape: secretShape(theme.mode) } : theme;
  return <Context value={value}>{children}</Context>;
}

export function useTheme(): Theme {
  const theme = use(Context);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}
