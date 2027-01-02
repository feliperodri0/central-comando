export type Mode = 'light' | 'dark';

const shared = {
  light: { text: '#2E2826', muted: '#675B57', onButton: '#FFFFFF', onHero: '#FBF8F5', negative: '#8E1F2F', positive: '#2F5E3B', field: '#8F8079' },
  dark: { text: '#F2EAE6', muted: '#BBADA8', onButton: '#1A1215', onHero: '#F6EDE9', negative: '#FF9AA6', positive: '#8FD1A0', field: '#7E6E6B' },
};

const vinho = {
  light: { accent: '#5E2129', hero: '#5E2129', background: '#F5F0EB', surface: '#FBF8F5', selected: '#EDE3DC', line: '#E4DAD1', heroSide: '#EDE5DD' },
  dark: { accent: '#E8AEB6', hero: '#4A1F27', background: '#1C1618', surface: '#2A2123', selected: '#3A2A2E', line: '#3D3033', heroSide: '#241B1D' },
};

export const themes = {
  vinho: {
    light: { ...shared.light, ...vinho.light },
    dark: { ...shared.dark, ...vinho.dark },
  },
};

export type Colors = (typeof themes)['vinho'][Mode];

export const fonts = { light: 'Jost_300Light', regular: 'Jost_400Regular', medium: 'Jost_500Medium' } as const;
