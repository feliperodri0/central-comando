import { secretTheme, themes, type Colors, type ThemeId } from './tokens';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string) {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const TEXT_ON: [keyof Colors, (keyof Colors)[]][] = [
  ['text', ['background', 'surface', 'selected']],
  ['muted', ['background', 'surface']],
  ['accent', ['background', 'surface', 'selected']],
  ['negative', ['background', 'surface']],
  ['positive', ['background', 'surface']],
  ['onButton', ['accent']],
  ['onHero', ['hero']],
];

const cases = (Object.keys(themes) as ThemeId[]).flatMap((id) => [
  [id, 'light', themes[id].light] as const,
  [id, 'dark', themes[id].dark] as const,
]);

const secret = [
  ['secreto', 'light', secretTheme.light] as const,
  ['secreto', 'dark', secretTheme.dark] as const,
];

it.each([...cases, ...secret])('%s no modo %s tem textos legíveis (WCAG AA)', (_id, _mode, colors) => {
  const weak = TEXT_ON.flatMap(([text, surfaces]) =>
    surfaces
      .map((surface) => `${text} em ${surface}: ${contrast(colors[text], colors[surface]).toFixed(2)}`)
      .filter((line) => Number(line.split(': ')[1]) < 4.5),
  );
  expect(weak).toEqual([]);
});
