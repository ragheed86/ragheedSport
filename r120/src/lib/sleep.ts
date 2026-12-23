import { dayIn, type Day } from './dates';
import type { Sleep, SleepSeg, Stage } from './types';
const MIN = 6e4, ASLEEP: Stage[] = ['asleep', 'light', 'deep', 'rem'];
type Iv = [number, number];
export function union(iv: Iv[]): Iv[] { const out: Iv[] = []; for (const [a, b] of [...iv].filter((x) => x[1] > x[0]).sort((x, y) => x[0] - y[0])) { const l = out.at(-1); if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); } return out; }
const len = (iv: Iv[]) => iv.reduce((n, [a, b]) => n + b - a, 0);
export function subtract(a: Iv[], b: Iv[]): Iv[] { let r = union(a); for (const [x, y] of union(b)) r = r.flatMap(([p, q]): Iv[] => (y <= p || x >= q ? [[p, q]] : ([[p, x], [y, q]] as Iv[]).filter((s) => s[1] > s[0]))); return r; }
export type Night = Omit<Sleep, 'id' | 'createdAt' | 'updatedAt'>;
/** Groups raw segments into sleeps. When sources overlap, the one listed first in `priority` wins for that stretch, so nothing is counted twice. */
export function buildSleeps(segs: SleepSeg[], tz: string, priority: string[] = [], gap = 150): Night[] {
  const clean = segs.filter((s) => Number.isFinite(s.from) && s.to > s.from && s.to - s.from < 36 * 36e5).sort((a, b) => a.from - b.from);
  const groups: SleepSeg[][] = []; let end = -Infinity;
  for (const s of clean) { if (s.from - end > gap * MIN) groups.push([]); groups.at(-1)!.push(s); end = Math.max(end, s.to); }
  const rank = (x: string) => { const i = priority.indexOf(x); return i < 0 ? 99 : i; };
  const nights = groups.flatMap((g): Night[] => {
    const sources = [...new Set(g.map((s) => s.source))].sort((a, b) => rank(a) - rank(b) || detail(g, b) - detail(g, a) || a.localeCompare(b));
    let taken: Iv[] = []; const kept: SleepSeg[] = [];
    for (const src of sources) {
      const mine = g.filter((s) => s.source === src);
      // inside one source a staged or awake stretch beats a plain "asleep" one, and "in bed" never hides sleep
      const order: Stage[] = ['awake', 'deep', 'rem', 'light', 'asleep']; let own: Iv[] = [];
      for (const st of order) for (const s of mine.filter((x) => x.stage === st)) { for (const [from, to] of subtract([[s.from, s.to]], [...taken, ...own])) kept.push({ ...s, from, to }); own = union([...own, [s.from, s.to]]); }
      taken = union([...taken, ...own]);
    }
    const slept = kept.filter((s) => ASLEEP.includes(s.stage)); if (!slept.length) return [];
    const bed = g.filter((s) => s.stage === 'inbed'), all = [...kept, ...bed], from = Math.min(...all.map((s) => s.from)), to = Math.max(...all.map((s) => s.to));
    const a = Math.min(...slept.map((s) => s.from)), b = Math.max(...slept.map((s) => s.to)), asleepIv = union(slept.map((s): Iv => [s.from, s.to])), holes = subtract([[a, b]], asleepIv), hasStages = kept.some((s) => s.stage !== 'asleep');
    // A single unstaged block says nothing about waking up: unknown, not zero.
    const known = hasStages || holes.length > 0, wakes = holes.filter(([x, y]) => y - x >= MIN);
    return [{ day: dayIn(b, tz), nap: false, from, to, segs: [...kept, ...bed].sort((x, y) => x.from - y.from), source: sources.join(', '), asleep: Math.round(len(asleepIv) / MIN), awakenings: known ? wakes.length : null, awake: known ? Math.round(len(holes) / MIN) : null }];
  });
  const main = new Map<Day, Night>(); for (const n of nights) { const m = main.get(n.day); if (!m || n.asleep > m.asleep) main.set(n.day, n); }
  return nights.map((n) => ({ ...n, nap: main.get(n.day) !== n || n.asleep < 60 }));
}
const detail = (g: SleepSeg[], src: string) => new Set(g.filter((s) => s.source === src).map((s) => s.stage)).size;
export function facts(s: Pick<Sleep, 'segs' | 'from' | 'to' | 'asleep' | 'awake' | 'awakenings'>) {
  const m = (st: Stage) => Math.round(len(union(s.segs.filter((x) => x.stage === st).map((x): Iv => [x.from, x.to]))) / MIN), staged = s.segs.some((x) => ['light', 'deep', 'rem'].includes(x.stage));
  const iv = union(s.segs.filter((x) => ASLEEP.includes(x.stage)).map((x): Iv => [x.from, x.to])), holes = iv.length > 1 ? subtract([[iv[0]![0], iv.at(-1)![1]]], iv) : [], bed = Math.round((s.to - s.from) / MIN);
  return { bed, staged, deep: staged ? m('deep') : null, light: staged ? m('light') : null, rem: staged ? m('rem') : null, longest: s.awakenings === null ? null : Math.round(Math.max(0, ...iv.map(([a, b]) => b - a)) / MIN), efficiency: bed ? Math.round((s.asleep / bed) * 100) : null, holes };
}
/** Hours owed over the last nights that were recorded. Unrecorded nights are left out, not counted as zero sleep. */
export const debt = (nights: Pick<Sleep, 'asleep'>[], goalHours: number) => Math.max(0, nights.reduce((n, s) => n + goalHours * 60 - s.asleep, 0));
/** Spread of the middle of sleep, in minutes: lower is steadier. */
export function consistency(nights: Pick<Sleep, 'from' | 'to'>[], tz: string) {
  if (nights.length < 5) return null;
  const mins = nights.map((s) => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format((s.from + s.to) / 2).split(':').map(Number); return (((h ?? 0) * 60 + (m ?? 0) + 720) % 1440); }), a = mins.reduce((x, y) => x + y, 0) / mins.length;
  return Math.round(Math.sqrt(mins.reduce((n, x) => n + (x - a) ** 2, 0) / (mins.length - 1)));
}
