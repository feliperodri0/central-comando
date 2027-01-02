import { isStrongPassword } from './password';

it.each(['Abcdefg1', '1234567aB', 'Uma frase com 1 número'])('aceita "%s"', (password) => {
  expect(isStrongPassword(password)).toBe(true);
});

it.each([
  ['menos de 8 caracteres', 'Abcdef1'],
  ['sem letra maiúscula', 'abcdefg1'],
  ['sem letra minúscula', 'ABCDEFG1'],
  ['sem número', 'Abcdefgh'],
  ['só com maiúscula acentuada, que o servidor não conta', 'Ébcdefg1'],
  ['vazia', ''],
])('recusa senha %s', (_, password) => {
  expect(isStrongPassword(password)).toBe(false);
});
