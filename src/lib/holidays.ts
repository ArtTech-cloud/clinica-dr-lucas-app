import { addDays, toKey } from './dates';

/**
 * Feriados nacionais do Brasil e pontos facultativos mais comuns.
 * As datas móveis (Carnaval, Sexta-feira Santa e Corpus Christi) são calculadas a partir da Páscoa.
 * Feriados estaduais de MT e municipais de São Félix do Araguaia podem ser incluídos em LOCAL_HOLIDAYS.
 */
export interface Holiday {
  date: string;
  name: string;
  /** "optional" = ponto facultativo (o comércio e as clínicas costumam decidir). */
  kind: 'national' | 'optional' | 'local';
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return toKey(new Date(year, month - 1, day));
}

const FIXED: [string, string][] = [
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência do Brasil'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Dia Nacional de Zumbi e da Consciência Negra'],
  ['12-25', 'Natal'],
];

/** Feriados locais, no formato MM-DD. Preencher quando o Dr. Lucas confirmar quais a clínica segue. */
const LOCAL_HOLIDAYS: [string, string][] = [];

export function holidaysOf(year: number): Holiday[] {
  const e = easter(year);
  const list: Holiday[] = [
    ...FIXED.map(([md, name]): Holiday => ({ date: `${year}-${md}`, name, kind: 'national' })),
    ...LOCAL_HOLIDAYS.map(([md, name]): Holiday => ({ date: `${year}-${md}`, name, kind: 'local' })),
    { date: addDays(e, -48), name: 'Carnaval', kind: 'optional' },
    { date: addDays(e, -47), name: 'Carnaval', kind: 'optional' },
    { date: addDays(e, -2), name: 'Sexta-feira Santa', kind: 'national' },
    { date: addDays(e, 60), name: 'Corpus Christi', kind: 'optional' },
  ];
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

const cache = new Map<number, Map<string, Holiday>>();

/** Feriado de uma data (AAAA-MM-DD), se houver. */
export function holidayOn(key: string): Holiday | undefined {
  const year = Number(key.slice(0, 4));
  let map = cache.get(year);
  if (!map) {
    map = new Map(holidaysOf(year).map((h) => [h.date, h]));
    cache.set(year, map);
  }
  return map.get(key);
}
