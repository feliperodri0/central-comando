const LIMIT = 99_999_999_999;

/** Reads what a person types in Brazilian format. Gives whole cents, or null when it is not a value. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/R\$|\s/g, '');
  const match =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(clean) ?? /^(\d+)\.(\d{1,2})$/.exec(clean);
  if (!match) return null;
  const cents = Number(match[1].replace(/\./g, '')) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents <= LIMIT ? cents : null;
}

const split = (cents: number) => [String(Math.floor(cents / 100)), String(cents % 100).padStart(2, '0')];

export function formatMoney(cents: number): string {
  const [whole, fraction] = split(Math.abs(cents));
  return `${cents < 0 ? '-' : ''}R$ ${whole.replace(/\B(?=(\d{3})+$)/g, '.')},${fraction}`;
}

export const toMoneyInput = (cents: number): string => split(cents).join(',');
