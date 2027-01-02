const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const two = (value: number) => String(value).padStart(2, '0');

/** `YYYY-MM-DD` in the device's own time zone. */
export const toDateKey = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

export const toTimeKey = (date: Date) => `${two(date.getHours())}:${two(date.getMinutes())}`;

export const fromKeys = (day: string, time = '00:00') => {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, date, hours, minutes);
};

export const dayAndMonth = (date: Date) => `${date.getDate()} de ${MONTHS[date.getMonth()]}`;

export function formatDay(key: string, today: Date = new Date()): string {
  const date = fromKeys(key);
  const near = [
    [-1, 'Ontem'],
    [0, 'Hoje'],
    [1, 'Amanhã'],
  ] as const;
  for (const [offset, label] of near) {
    if (key === toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset))) return label;
  }
  const sameYear = date.getFullYear() === today.getFullYear();
  return sameYear ? dayAndMonth(date) : `${dayAndMonth(date)} de ${date.getFullYear()}`;
}

export const formatDue = (day: string | null, time: string | null, today?: Date): string =>
  [day && formatDay(day, today), time].filter(Boolean).join(', ');

export function greeting(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  return hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
}

/** Months are written as `YYYY-MM`. Route parameters may carry anything. */
export const monthOrCurrent = (month: string | undefined, today: Date = new Date()) =>
  month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : toDateKey(today).slice(0, 7);

export function shiftMonth(month: string, offset: number): string {
  const [year, number] = month.split('-').map(Number);
  return toDateKey(new Date(year, number - 1 + offset, 1)).slice(0, 7);
}

export function formatMonth(month: string): string {
  const [year, number] = month.split('-');
  const name = MONTHS[Number(number) - 1];
  return `${name[0].toUpperCase()}${name.slice(1)} de ${year}`;
}
