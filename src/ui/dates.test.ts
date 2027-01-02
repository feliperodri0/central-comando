import { formatDay, formatDue, formatMonth, greeting, shiftMonth, toDateKey, monthOrCurrent } from './dates';

const TODAY = new Date(2027, 0, 31, 23, 30);

it.each([
  ['2027-01-30', 'Ontem'],
  ['2027-01-31', 'Hoje'],
  ['2027-02-01', 'Amanhã'],
  ['2027-03-05', '5 de março'],
  ['2028-01-31', '31 de janeiro de 2028'],
])('escreve %s como %s', (key, text) => {
  expect(formatDay(key, TODAY)).toBe(text);
});

it('junta dia e horário', () => {
  expect(formatDue('2027-01-31', '07:00', TODAY)).toBe('Hoje, 07:00');
  expect(formatDue('2027-01-31', null, TODAY)).toBe('Hoje');
  expect(formatDue(null, null, TODAY)).toBe('');
});

it('usa o dia do aparelho, e não o de Londres', () => {
  expect(toDateKey(TODAY)).toBe('2027-01-31');
});

it.each([
  [4, 'Boa noite'],
  [5, 'Bom dia'],
  [12, 'Boa tarde'],
  [18, 'Boa noite'],
])('às %i horas diz %s', (hour, text) => {
  expect(greeting(new Date(2027, 0, 1, hour))).toBe(text);
});

it('anda entre meses, inclusive na virada do ano', () => {
  expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  expect(shiftMonth('2026-12', 1)).toBe('2027-01');
});

it('escreve o mês por extenso', () => {
  expect(formatMonth('2027-03')).toBe('Março de 2027');
});

test('mês inválido vira o mês atual', () => {
  const today = new Date(2026, 2, 15);
  expect(monthOrCurrent('2025-12', today)).toBe('2025-12');
  for (const month of [undefined, 'abc', '2026-13', '2026-1']) expect(monthOrCurrent(month, today)).toBe('2026-03');
});
