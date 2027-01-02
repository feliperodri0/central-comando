export const WEAK_PASSWORD =
  'A senha precisa de pelo menos 8 caracteres, com letra maiúscula, letra minúscula e número.';

/** Same rule as `password_requirements` in `supabase/config.jsonc`, where accented letters do not count. */
export const isStrongPassword = (password: string) =>
  password.length >= 8 && [/[a-z]/, /[A-Z]/, /[0-9]/].every((required) => required.test(password));
