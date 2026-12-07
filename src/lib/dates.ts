export const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MONTHS_LONG = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export const WEEKDAYS_SHORT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export const WEEKDAYS_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

/** Data local no formato AAAA-MM-DD. */
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export const todayKey = () => toKey(new Date());

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Dias de "from" até "to" (positivo quando "to" é depois). */
export function diffDays(from: string, to: string): number {
  return Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / DAY_MS);
}

/** 0 = segunda-feira, 6 = domingo. */
export function weekdayIndex(key: string): number {
  return (fromKey(key).getDay() + 6) % 7;
}

export const startOfWeek = (key: string) => addDays(key, -weekdayIndex(key));

export function weekDays(key: string): string[] {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

const dayAndMonth = (key: string) => {
  const d = fromKey(key);
  return { day: d.getDate(), month: d.getMonth(), year: d.getFullYear() };
};

/** "8 dez" */
export function fmtDay(key: string): string {
  const { day, month } = dayAndMonth(key);
  return `${day} ${MONTHS_SHORT[month]}`;
}

/** "8 dez", ou "8 dez 2025" quando o ano difere do ano de referência. */
export function fmtSmart(key: string, ref = todayKey()): string {
  const { year } = dayAndMonth(key);
  return year === fromKey(ref).getFullYear() ? fmtDay(key) : `${fmtDay(key)} ${year}`;
}

/** "terça-feira, 8 de dezembro" */
export function fmtFull(key: string): string {
  const { day, month } = dayAndMonth(key);
  return `${WEEKDAYS_LONG[fromKey(key).getDay()]}, ${day} de ${MONTHS_LONG[month]}`;
}

/** "8–14 de dezembro" */
export function fmtWeekRange(start: string): string {
  const end = addDays(start, 6);
  const a = fromKey(start);
  const b = fromKey(end);
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} de ${MONTHS_LONG[a.getMonth()]}`;
  return `${a.getDate()} ${MONTHS_SHORT[a.getMonth()]} – ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]}`;
}

export function relativeDay(key: string, ref = todayKey()): string {
  const n = diffDays(ref, key);
  if (n === 0) return 'Hoje';
  if (n === 1) return 'Amanhã';
  if (n === -1) return 'Ontem';
  return fmtFull(key);
}

export function age(birth: string, ref = todayKey()): number | null {
  if (!birth) return null;
  const b = fromKey(birth);
  const r = fromKey(ref);
  let years = r.getFullYear() - b.getFullYear();
  if (r.getMonth() < b.getMonth() || (r.getMonth() === b.getMonth() && r.getDate() < b.getDate())) years -= 1;
  return years;
}

/** Aniversário no ano dado, no formato AAAA-MM-DD. */
export function birthdayInYear(birth: string, year: number): string {
  return `${year}-${birth.slice(5)}`;
}

export function greeting(ref = new Date()): string {
  const h = ref.getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const fmtBRL = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Link para conversa no WhatsApp; aceita números com ou sem DDI. */
export function waLink(number: string, text?: string): string {
  const digits = number.replace(/\D/g, '');
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
