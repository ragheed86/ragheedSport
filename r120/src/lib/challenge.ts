import { addDays, diff, range, weekday, type Day } from './dates';
import type { Challenge, DayLog, DayStatus, Session, Settings } from './types';

type C = Pick<Challenge, 'start' | 'total' | 'pauses'>;
export const isPaused = (c: C, d: Day) => c.pauses.some((p) => d >= p.from && (p.to === null || d <= p.to));
/** Challenge day number of a date. Paused dates have none, and later days carry on from the number before the pause. */
export function dayNumber(c: C, d: Day): number | null {
  if (d < c.start || isPaused(c, d)) return null;
  const n = range(c.start, d).filter((x) => !isPaused(c, x)).length;
  return n > c.total ? null : n;
}
/** Every date of the challenge in order, pauses skipped. An open pause is assumed to end today. */
export function challengeDates(c: C, today: Day): Day[] {
  const pauses = c.pauses.map((p) => ({ ...p, to: p.to ?? (today > p.from ? today : p.from) })), out: Day[] = [];
  for (let d = c.start, i = 0; out.length < c.total && i < 2000; d = addDays(d, 1), i++) if (!isPaused({ ...c, pauses }, d)) out.push(d);
  return out;
}
export const phaseOf = (c: Challenge, n: number) => c.phases.find((p) => n >= p.from && n <= p.to) ?? c.phases.at(-1)!;
export function pause(c: Challenge, today: Day): Challenge { return isPaused(c, today) ? c : { ...c, pauses: [...c.pauses, { from: today, to: null }] }; }
export function resume(c: Challenge, today: Day): Challenge {
  return { ...c, pauses: c.pauses.flatMap((p) => p.to !== null ? [p] : p.from >= today ? [] : [{ from: p.from, to: addDays(today, -1) }]) };
}
/** The last training day before the week's first rest is an easy one, when five or more days are trained. */
export const easyDay = (trainDays: readonly number[], d: Day) => trainDays.length >= 5 && weekday(d) === (trainDays.length === 7 ? 6 : trainDays.find((x) => !trainDays.includes((x + 1) % 7)));
/** Day 1 again. Only the numbering starts over: every record, photo and achievement keeps its date, and the attempt left behind can be brought back. */
export const restart = (c: Challenge, start: Day, now = Date.now()): Challenge => ({ ...c, start, pauses: [], history: [...c.history, { start: c.start, changedAt: now, pauses: c.pauses }] });
/** Undoes the last restart, while nothing else has moved the start since. */
export const unrestart = (c: Challenge): Challenge => { const h = c.history.at(-1); return h?.pauses ? { ...c, start: h.start, pauses: h.pauses, history: c.history.slice(0, -1) } : c; };
/** Records are stored by calendar date, so moving the start only renumbers days. The old start stays in the history. */
export function moveStart(c: Challenge, start: Day, now = Date.now()): Challenge { return start === c.start ? c : { ...c, start, history: [...c.history, { start: c.start, changedAt: now }] }; }

export const isTrainingDay = (s: Pick<Settings, 'trainDays' | 'challenge'>, d: Day, log?: DayLog, moved: ReadonlySet<Day> = new Set()) =>
  !isPaused(s.challenge, d) && (moved.has(d) || (s.trainDays.includes(weekday(d)) && !log?.rest && !log?.movedTo));
export function statusOf(o: { day: Day; today: Day; settings: Settings; log?: DayLog; sessions: Pick<Session, 'done'>[]; touched: boolean; moved?: ReadonlySet<Day> }): DayStatus {
  const { day, today, settings, log, sessions } = o;
  if (isPaused(settings.challenge, day)) return 'paused';
  if (log?.status) return log.status;
  if (day > today) return 'upcoming';
  if (sessions.some((s) => s.done)) return 'complete';
  if (!isTrainingDay(settings, day, log, o.moved)) return 'rest';
  if (sessions.length || o.touched) return 'partial';
  return day === today ? 'open' : 'missed';
}
/** Days in a row that were kept. Rest and pauses neither break nor lengthen the streak; today only counts once something is done. */
export function streak(statuses: DayStatus[]) {
  let n = 0;
  for (let i = statuses.length - 1; i >= 0; i--) { const s = statuses[i]!; if (s === 'complete' || s === 'partial') n++; else if (s === 'missed') break; }
  return n;
}
/** The Comeback: scheduled workouts missed in a row, counted back from yesterday. Rest and paused days are not misses. */
export function missedInARow(days: { day: Day; status: DayStatus; scheduled: boolean }[]): number {
  let n = 0;
  for (let i = days.length - 1; i >= 0; i--) { const d = days[i]!; if (d.status === 'complete' || d.status === 'partial') break; if (d.status === 'missed' && d.scheduled) n++; }
  return n;
}
export const needsComeback = (days: Parameters<typeof missedInARow>[0], after: number) => missedInARow(days) >= after;
export function nextAssessment(c: Challenge, n: number, done: ReadonlySet<number>) { return c.assessments.filter((a) => !done.has(a)).find((a) => a >= n) ?? null; }
export { diff };
