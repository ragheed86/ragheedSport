'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from './db';
import { addDays, range, weekday, type Day } from './dates';
import { challengeDates, dayNumber, isTrainingDay, statusOf, streak } from './challenge';
import { resolve } from './imports';
import { discipline, type Part } from './stats';
import type { DayLog, DayStatus, Habit, HabitLog, Measure, Photo, Session, Settings, Sleep } from './types';
export { dayNumber };
export const useMeasures = (metric?: string) => useLiveQuery(async () => resolve(metric ? await db.measures.where({ metric }).toArray() : await db.measures.toArray()), [metric]);
/** Photo list without the pixels, for calendars and counts. */
export const usePhotoDays = () => useLiveQuery(async () => (await db.photos.orderBy('[day+pose]').keys()) as unknown as [Day, Photo['pose']][], []);
export interface DayView { day: Day; n: number; status: DayStatus; scheduled: boolean; log?: DayLog }
export interface World { days: DayView[]; byDay: Map<Day, DayView>; streak: number; done: number; past: number; logs: DayLog[]; sessions: Session[]; photoDays: Set<Day>; selfieDays: Set<Day>; moved: Set<Day>; habits: Habit[]; habitLogs: HabitLog[]; sleeps: Sleep[] }
export function buildWorld(s: Settings, today: Day, r: { logs: DayLog[]; sessions: Session[]; photos: [Day, string][]; habits: Habit[]; habitLogs: HabitLog[]; sleeps: Sleep[] }): World {
  const log = new Map(r.logs.map((l) => [l.day, l])), ses = new Map<Day, Session[]>(); for (const x of r.sessions) ses.set(x.day, [...(ses.get(x.day) ?? []), x]);
  const photoDays = new Set(r.photos.map((p) => p[0])), touched = new Set([...photoDays, ...r.habitLogs.filter((h) => h.value > 0).map((h) => h.day)]), moved = new Set(r.logs.flatMap((l) => (l.movedTo ? [l.movedTo] : [])));
  const days = challengeDates(s.challenge, today).map((day, i): DayView => { const l = log.get(day); return { day, n: i + 1, status: statusOf({ day, today, settings: s, log: l, sessions: ses.get(day) ?? [], touched: touched.has(day), moved }), scheduled: isTrainingDay(s, day, l, moved), log: l }; });
  const past = days.filter((d) => d.day <= today);
  return { days, byDay: new Map(days.map((d) => [d.day, d])), streak: streak(past.map((d) => d.status)), done: past.filter((d) => ['complete', 'partial', 'rest'].includes(d.status)).length, past: past.length, logs: r.logs, sessions: r.sessions, photoDays, selfieDays: new Set(r.photos.filter((p) => p[1] === 'face').map((p) => p[0])), moved, habits: r.habits, habitLogs: r.habitLogs, sleeps: r.sleeps };
}
export function useWorld(s: Settings, today: Day) {
  const r = useLiveQuery(async () => ({ logs: await db.days.toArray(), sessions: await db.sessions.toArray(), photos: (await db.photos.orderBy('[day+pose]').keys()) as unknown as [Day, string][], habits: (await db.habits.toArray()).filter((h) => !h.archived).sort((a, b) => a.order - b.order), habitLogs: await db.habitLogs.toArray(), sleeps: await db.sleeps.toArray() }), []);
  return useMemo(() => (r ? buildWorld(s, today, r) : null), [r, s, today]);
}
export const weekStart = (d: Day) => addDays(d, -weekday(d));
export function habitState(h: Habit, logs: HabitLog[], day: Day): { applies: boolean; value: number; done: boolean } {
  const applies = h.cadence !== 'days' || h.days.includes(weekday(day)), from = h.cadence === 'weekly' ? weekStart(day) : day, value = logs.filter((l) => l.habit === h.id && l.day >= from && l.day <= day).reduce((n, l) => n + l.value, 0); return { applies, value, done: value >= h.goal };
}
/** Discipline over a span. Days the person hasn't touched at all stay unknown instead of counting as misses. */
export function disciplineParts(s: Settings, w: World, from: Day, to: Day): Part[] {
  const ds = range(from, to).filter((d) => w.byDay.has(d) && w.byDay.get(d)!.status !== 'paused'), avg = (v: (number | null)[]) => { const k = v.filter((x): x is number => x !== null); return k.length ? k.reduce((a, b) => a + b, 0) / k.length : null; };
  const train = ds.map((d) => w.byDay.get(d)!).filter((d) => d.scheduled && d.status !== 'open' && d.status !== 'upcoming'), habitDays = ds.map((d) => { const a = w.habits.filter((h) => h.cadence !== 'weekly').map((h) => habitState(h, w.habitLogs, d)).filter((x) => x.applies); return w.habitLogs.some((l) => l.day === d) && a.length ? a.filter((x) => x.done).length / a.length : null; });
  const nights = ds.map((d) => w.sleeps.find((x) => x.day === d && !x.nap)), bed = s.bedtime.split(':').map(Number), target = bed[0]! * 60 + bed[1]!;
  const routine = nights.map((n) => { if (!n || !n.from) return null; const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: s.tz, hour: '2-digit', minute: '2-digit' }).format(n.from).split(':').map(Number), off = Math.abs((((h! * 60 + m! - target) % 1440) + 2160) % 1440 - 720); return off <= 45 ? 1 : 0; });
  return [{ key: 'training', weight: s.score.training, value: train.length ? train.filter((d) => d.status === 'complete').length / train.length : undefined }, { key: 'sleep', weight: s.score.sleep, value: avg(routine) }, { key: 'habits', weight: s.score.habits, value: w.habits.length ? avg(habitDays) : undefined }, { key: 'photos', weight: s.score.photos, value: w.photoDays.size ? ds.filter((d) => w.photoDays.has(d)).length / Math.max(1, ds.length) : null }];
}
export const disciplineFor = (s: Settings, w: World, from: Day, to: Day) => discipline(disciplineParts(s, w, from, to));
export const pts = (m: Measure[] | undefined, key: string) => (m ?? []).filter((x) => x.metric === key).map(({ day, value }) => ({ day, value }));
