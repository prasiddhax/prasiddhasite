// The festival pieces, their dates, and which one is showing today.
// Moon dates were calculated to the end of 2031 and match Nepal's published 2026 and 2027 calendars.
// Any date can be changed in Admin > Festivals, without touching this file.
import data from './festivals.json';
import type { FestivalSettings } from '../types';
import type { Pixel } from './festivalPlay';

export type Range = [from: string, to: string];
export interface Festival { key: string; name: string; wish: string; thing: string; art: string[]; bits: string[][]; dates?: Range[] }

export const FESTIVALS = data.list as unknown as Festival[];
export const festivalOf = (key?: string | null) => FESTIVALS.find((f) => f.key === key);
export const cellsOf = (f: Festival): Pixel[] =>
  f.art.flatMap((row, y) => [...row].map((c, x) => [x, y, c] as Pixel)).filter((p) => p[2] !== '.');

const nepalDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' });
export const today = () => nepalDay.format(new Date());
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

// Festivals on the same date every year never need a saved list.
const FIXED: Record<string, (year: number) => Range> = {
  birthday: (y) => [`${y}-06-20`, `${y}-06-20`],
  christmas: (y) => [`${y}-12-20`, `${y}-12-26`],
  newyear: (y) => [`${y}-12-31`, `${y + 1}-01-02`],
  valentines: (y) => [`${y}-02-14`, `${y}-02-14`],
  women: (y) => [`${y}-03-08`, `${y}-03-08`],
  earth: (y) => [`${y}-04-22`, `${y}-04-22`],
  halloween: (y) => [`${y}-10-31`, `${y}-10-31`],
  thanksgiving: (y) => { const d = 1 + ((4 - new Date(Date.UTC(y, 10, 1)).getUTCDay() + 7) % 7) + 21; return [`${y}-11-${d}`, `${y}-11-${d}`]; },
};
export const isFixed = (key: string) => key in FIXED;

export const originalDates = (f: Festival, day = today()): Range[] => {
  const y = Number(day.slice(0, 4));
  return f.dates ?? [y - 1, y, y + 1].map(FIXED[f.key]).filter((r) => r[1] >= day);
};
export const datesOf = (f: Festival, s: FestivalSettings, day = today()): Range[] => s.dates[f.key] ?? originalDates(f, day);
export const rangeToday = (f: Festival, s: FestivalSettings, day = today()) => datesOf(f, s, day).find((r) => r[0] <= day && day <= r[1]);
export const nextRange = (f: Festival, s: FestivalSettings, day = today()) => datesOf(f, s, day).filter((r) => r[1] >= day).sort((a, b) => a[0].localeCompare(b[0]))[0];

const BIG = ['birthday', 'dashain', 'tihar', 'kukurtihar', 'chhath'];
const length = (r: Range) => Date.parse(r[1]) - Date.parse(r[0]);

/** Your own choice first. Otherwise by date: your birthday, Dashain, Tihar and Chhath win, then the shortest festival. So Kukur Tihar takes over from Tihar for its one day. */
export function activeFestival(s: FestivalSettings, day = today()): Festival | undefined {
  if (s.on && (!s.until || day <= s.until)) return festivalOf(s.on);
  if (!s.auto) return undefined;
  return FESTIVALS
    .map((f) => ({ f, r: rangeToday(f, s, day) }))
    .filter((x): x is { f: Festival; r: Range } => !!x.r && !((s.skip[x.f.key] ?? '') >= day))
    .sort((a, b) => Number(BIG.includes(b.f.key)) - Number(BIG.includes(a.f.key)) || length(a.r) - length(b.r))[0]?.f;
}

/** Opening the site with ?festival=tihar shows that festival to you only. The admin uses it for previews. */
const preview = festivalOf(new URLSearchParams(window.location.search).get('festival'));
export const festivalFor = (s: FestivalSettings) => preview ?? activeFestival(s);

export type Theme = 'light' | 'signature' | 'dark';
export function colourOf(c: string, theme: Theme, key = '') {
  if (c === 'i') return theme === 'light' ? '#10182B' : '#FFFFFF';
  if (theme === 'light' && c === 'W') return '#C9D6F2';
  if (theme === 'light' && c === 'w') return '#AFC1E8';
  if (theme === 'dark' && c === 'b') return '#8A5A30';
  if (key === 'flower') { if (c === 'b') return '#5C3317'; if (theme !== 'dark') { if (c === 'G') return '#008000'; if (c === 'g') return '#006400'; } }
  return (data.colours as Record<string, string>)[c];
}
