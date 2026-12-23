// Calendar days are plain 'YYYY-MM-DD' strings in the user's time zone; arithmetic happens in UTC so clock changes can't shift a day.
export type Day = string;
export const DAY_RE = /^\d{4}-\d\d-\d\d$/;
export const dayIn = (t: number | Date, tz = 'Asia/Riyadh'): Day =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
const utc = (d: Day) => Date.parse(d + 'T00:00:00Z');
export const isDay = (d: unknown): d is Day => typeof d === 'string' && DAY_RE.test(d) && !Number.isNaN(utc(d)) && new Date(utc(d)).toISOString().slice(0, 10) === d;
export const addDays = (d: Day, n: number): Day => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10);
export const diff = (a: Day, b: Day) => Math.round((utc(b) - utc(a)) / 864e5);
export const weekday = (d: Day) => new Date(utc(d)).getUTCDay();
export const range = (a: Day, b: Day): Day[] => Array.from({ length: Math.max(0, diff(a, b) + 1) }, (_, i) => addDays(a, i));
export const fmtDay = (d: Day, ar = true, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat(ar ? 'ar-u-ca-gregory-nu-latn' : 'en-GB', { timeZone: 'UTC', ...o }).format(utc(d));
export const fmtTime = (t: number, tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(t);
/** Epoch ms of a wall-clock time on a day in a zone. */
export function at(d: Day, hhmm: string, tz: string): number {
  const want = Date.parse(`${d}T${hhmm}:00Z`);
  const seen = (t: number) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map((x) => [x.type, x.value])); return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`); };
  const first = want - (seen(want) - want);
  return first - (seen(first) - want);
}
export const clock = (sec: number) => { const s = Math.max(0, Math.round(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0'); };
