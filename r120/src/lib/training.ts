import type { Round, Step } from './types';
import type { Day } from './dates';
/** Load moved, in kg: load per implement x implements x reps x sides. Holds, carries and jumps have no volume and are totalled separately. */
export const volume = (r: Pick<Round, 'counting' | 'value' | 'load' | 'implements' | 'sides'>) => r.counting === 'reps' ? r.value * r.load * r.implements * r.sides : 0;
export interface Totals { volume: number; reps: number; hold: number; jumps: number; distance: number }
export const totals = (rs: Round[]): Totals => rs.reduce((t, r) => {
  t.volume += volume(r);
  if (r.counting === 'reps') t.reps += r.value * r.sides; else if (r.counting === 'time') t.hold += r.value * r.sides; else if (r.counting === 'jumps') t.jumps += r.value; else t.distance += r.value;
  return t;
}, { volume: 0, reps: 0, hold: 0, jumps: 0, distance: 0 });

/** Two efforts can be compared only when movement, load, implements, assistance, band, sides and counting rule all match. */
export const comparableKey = (r: Pick<Round, 'ex' | 'counting' | 'load' | 'implements' | 'assist' | 'band' | 'sides'>) => [r.ex, r.counting, r.load, r.implements, r.assist, r.band, r.sides].join('|');
export const stepKey = (s: Step, band = '') => comparableKey({ ...s, band });
export interface Past { session: string; day: Day; rounds: Round[]; total: number }
export function comparables(all: Round[], key: string, notSession?: string): Past[] {
  const by = new Map<string, Round[]>();
  for (const r of all) if (r.session !== notSession && comparableKey(r) === key) by.set(r.session, [...(by.get(r.session) ?? []), r]);
  return [...by].map(([session, rounds]) => { rounds.sort((a, b) => a.index - b.index); return { session, day: rounds[0]!.day, rounds, total: rounds.reduce((n, r) => n + r.value, 0) }; }).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.rounds[0]!.createdAt - b.rounds[0]!.createdAt));
}
export function pickPast(list: Past[], mode: 'last' | 'best', duration?: { seconds: number; tolerance: number }): Past | null {
  const ok = duration ? list.filter((p) => Math.abs((p.rounds.at(-1)?.elapsed ?? 0) - duration.seconds) <= duration.tolerance) : list;
  return (mode === 'last' ? ok.at(-1) : [...ok].sort((a, b) => b.total - a.total)[0]) ?? null;
}
/** Live lead over the past effort at the same number of rounds, or at the same elapsed second. */
export function delta(now: Pick<Round, 'value' | 'elapsed'>[], past: Past | null, by: 'round' | 'time', elapsed = 0): number | null {
  if (!past) return null;
  const mine = now.reduce((n, r) => n + r.value, 0);
  const theirs = by === 'round' ? past.rounds.slice(0, now.length) : past.rounds.filter((r) => r.elapsed <= elapsed);
  if (by === 'round' && past.rounds.length < now.length) return null;
  return mine - theirs.reduce((n, r) => n + r.value, 0);
}
/** Same movement was trained before, but at another load or assistance: start a new baseline, never call it a drop. */
export const needsNewBaseline = (all: Round[], r: Parameters<typeof comparableKey>[0]) => { const k = comparableKey(r); return all.some((x) => x.ex === r.ex && x.counting === r.counting) && !all.some((x) => comparableKey(x) === k); };
export interface Best { key: string; ex: string; counting: Round['counting']; load: number; assist: number; band: string; value: number; day: Day }
export function bests(all: Round[]): Best[] {
  const m = new Map<string, Best>();
  for (const r of all) { const key = comparableKey(r), v = r.best ?? r.value, b = m.get(key); if (v > 0 && (!b || v > b.value)) m.set(key, { key, ex: r.ex, counting: r.counting, load: r.load, assist: r.assist, band: r.band, value: v, day: r.day }); }
  return [...m.values()];
}
export const strict = (r: Pick<Round, 'assist' | 'band'>) => r.assist === 0 && !r.band;

/** Player clock. Everything is computed from saved timestamps, so a locked screen or a reload loses no time. */
export interface Clock { startedAt: number; pausedAt: number | null; pausedMs: number }
export const elapsedMs = (c: Clock, now: number) => (c.pausedAt ?? now) - c.startedAt - c.pausedMs;
export const pauseClock = (c: Clock, now: number): Clock => (c.pausedAt === null ? { ...c, pausedAt: now } : c);
export const resumeClock = (c: Clock, now: number): Clock => (c.pausedAt === null ? c : { ...c, pausedAt: null, pausedMs: c.pausedMs + now - c.pausedAt });
export interface Slot { kind: 'work' | 'rest'; round: number; step: number; from: number; to: number }
/** Timeline of a timed workout, in seconds. */
export function timeline(mode: 'emom' | 'intervals' | 'amrap', rounds: number, steps: number, work: number, rest: number, cap: number): Slot[] {
  if (mode === 'amrap') return [{ kind: 'work', round: 0, step: 0, from: 0, to: cap }];
  const out: Slot[] = []; let t = 0;
  for (let r = 0; r < rounds; r++) for (let s = 0; s < steps; s++) {
    if (mode === 'emom') { out.push({ kind: 'work', round: r, step: s, from: t, to: t + 60 }); t += 60; continue; }
    out.push({ kind: 'work', round: r, step: s, from: t, to: t + work }); t += work;
    if (rest && !(r === rounds - 1 && s === steps - 1)) { out.push({ kind: 'rest', round: r, step: s, from: t, to: t + rest }); t += rest; }
  }
  return out;
}
export const slotAt = (tl: Slot[], sec: number) => tl.find((s) => sec >= s.from && sec < s.to) ?? null;
