import { formatMoney, parseMoney, toMoneyInput } from './money';

it.each([
  ['45,90', 4590],
  ['45.90', 4590],
  ['45,9', 4590],
  ['45', 4500],
  ['1.234,56', 123456],
  ['1.234', 123400],
  ['1.234.567,01', 123456701],
  ['R$ 0,29', 29],
  [' 1234,5 ', 123450],
  ['0', 0],
])('lê %s como %i centavos', (text, cents) => {
  expect(parseMoney(text)).toBe(cents);
});

it.each(['', 'abc', '1,234', '1,2,3', '-5', '12.34,5', ',', '1000000000,00'])('recusa "%s"', (text) => {
  expect(parseMoney(text)).toBeNull();
});

it.each([
  [0, 'R$ 0,00'],
  [5, 'R$ 0,05'],
  [123456789, 'R$ 1.234.567,89'],
  [-4590, '-R$ 45,90'],
])('escreve %i como %s', (cents, text) => {
  expect(formatMoney(cents)).toBe(text);
});

it('devolve ao campo o valor que foi digitado', () => {
  expect(toMoneyInput(123456)).toBe('1234,56');
  expect(parseMoney(toMoneyInput(123456))).toBe(123456);
});
