export type Mode = 'light' | 'dark';

const shared = {
  light: { text: '#2E2826', muted: '#675B57', onButton: '#FFFFFF', onHero: '#FBF8F5', negative: '#8E1F2F', positive: '#2F5E3B', field: '#8F8079' },
  dark: { text: '#F2EAE6', muted: '#BBADA8', onButton: '#1A1215', onHero: '#F6EDE9', negative: '#FF9AA6', positive: '#8FD1A0', field: '#7E6E6B' },
};

type Palette = Record<'accent' | 'hero' | 'background' | 'surface' | 'selected' | 'line' | 'heroSide', string>;
export type Colors = Palette & (typeof shared)[Mode];

const theme = (name: string, light: Palette, dark: Palette): { name: string } & Record<Mode, Colors> => ({
  name,
  light: { ...shared.light, ...light },
  dark: { ...shared.dark, ...dark },
});

export const themes = {
  vinho: theme(
    'Vinho',
    { accent: '#5E2129', hero: '#5E2129', background: '#F5F0EB', surface: '#FBF8F5', selected: '#EDE3DC', line: '#E4DAD1', heroSide: '#EDE5DD' },
    { accent: '#E8AEB6', hero: '#4A1F27', background: '#1C1618', surface: '#2A2123', selected: '#3A2A2E', line: '#3D3033', heroSide: '#241B1D' },
  ),
  oceano: theme(
    'Oceano',
    { accent: '#0B5A73', hero: '#0B5A73', background: '#EEF5F7', surface: '#FAFDFE', selected: '#D9ECF1', line: '#CFE0E6', heroSide: '#E1EEF2' },
    { accent: '#7FD0E6', hero: '#10465A', background: '#10191C', surface: '#1A272C', selected: '#213941', line: '#2B3E45', heroSide: '#142126' },
  ),
  floresta: theme(
    'Floresta',
    { accent: '#2F5D3A', hero: '#2F5D3A', background: '#F1F4EC', surface: '#FBFCF8', selected: '#E1EAD7', line: '#D5DEC9', heroSide: '#E4EAD9' },
    { accent: '#9BD4A5', hero: '#244A2E', background: '#121A14', surface: '#1C2820', selected: '#263A2B', line: '#2C3D30', heroSide: '#17221A' },
  ),
  lavanda: theme(
    'Lavanda',
    { accent: '#5B3F8C', hero: '#5B3F8C', background: '#F4F0F9', surface: '#FCFAFE', selected: '#E8DFF4', line: '#DDD2EA', heroSide: '#EAE3F3' },
    { accent: '#CDB4F5', hero: '#42306B', background: '#17131F', surface: '#241E31', selected: '#33294A', line: '#3A3050', heroSide: '#1D1828' },
  ),
  sol: theme(
    'Pôr do sol',
    { accent: '#B23F1E', hero: '#B23F1E', background: '#FBF1E8', surface: '#FFFBF7', selected: '#F7E2D0', line: '#EAD5C3', heroSide: '#F4E4D6' },
    { accent: '#FFB08F', hero: '#6B2E18', background: '#1F1612', surface: '#2D211B', selected: '#42302A', line: '#45352D', heroSide: '#261B16' },
  ),
};

/** Kept apart from the free themes, which everyone can pick. */
export const secretTheme: Record<Mode, Colors> = {
  light: {
    accent: '#C2302A', hero: '#BFE0F5', background: '#FFF8E7', surface: '#FFFFFF', selected: '#FFE9A8', line: '#E6D9B8',
    heroSide: '#BFE0F5', text: '#1F1F24', muted: '#565160', onButton: '#FFFFFF', onHero: '#1F1F24', negative: '#B3261E',
    positive: '#1E7A3C', field: '#1F1F24',
  },
  dark: {
    accent: '#FF8F80', hero: '#1F4468', background: '#141B2D', surface: '#1E2739', selected: '#33405C', line: '#33405C',
    heroSide: '#1F4468', text: '#F6F0E2', muted: '#B7BFD2', onButton: '#1A1016', onHero: '#F6F0E2', negative: '#FF9AA0',
    positive: '#7FD89A', field: '#6F7D9C',
  },
};

/** Drawn only in the secret theme. */
export const secretInk = {
  light: { outline: '#1F1F24', shadow: '#1F1F24', sun: '#F6C945', greeting: '#B02A24' },
  dark: { outline: '#5A6786', shadow: '#05080F', sun: '#F6C945', greeting: '#FFD866' },
};

export type ThemeId = keyof typeof themes;

export const fonts = { light: 'Jost_300Light', regular: 'Jost_400Regular', medium: 'Jost_500Medium' } as const;
