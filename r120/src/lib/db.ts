'use client';
import Dexie, { type EntityTable } from 'dexie';
import type * as T from './types';
import { dayIn, addDays, type Day } from './dates';

/** Everything lives in this one database on the device. Media is kept as ArrayBuffer: older iPhones lose Blobs stored in IndexedDB. */
export class R120 extends Dexie {
  settings!: EntityTable<T.Settings, 'id'>;
  days!: EntityTable<T.DayLog, 'id'>;
  templates!: EntityTable<T.Template, 'id'>;
  sessions!: EntityTable<T.Session, 'id'>;
  rounds!: EntityTable<T.Round, 'id'>;
  measures!: EntityTable<T.Measure, 'id'>;
  sleeps!: EntityTable<T.Sleep, 'id'>;
  photos!: EntityTable<T.Photo, 'id'>;
  clips!: EntityTable<T.Clip, 'id'>;
  journals!: EntityTable<T.Journal, 'id'>;
  habits!: EntityTable<T.Habit, 'id'>;
  habitLogs!: EntityTable<T.HabitLog, 'id'>;
  meals!: EntityTable<T.Meal, 'id'>;
  experiments!: EntityTable<T.Experiment, 'id'>;
  expLogs!: EntityTable<T.ExpLog, 'id'>;
  content!: EntityTable<T.Content, 'id'>;
  scenes!: EntityTable<T.Scene, 'id'>;
  rewards!: EntityTable<T.Reward, 'id'>;
  constructor(name = 'r120') {
    super(name);
    this.version(1).stores({
      settings: 'id', days: 'id, &day', templates: 'id', sessions: 'id, day, done', rounds: 'id, session, day, ex, &[session+index]', measures: 'id, [metric+day], day, metric',
      sleeps: 'id, day', photos: 'id, day, pose, &[day+pose]', clips: 'id, day, drill', journals: 'id, day, session', habits: 'id', habitLogs: 'id, day, habit, &[habit+day]',
      meals: 'id, day', experiments: 'id', expLogs: 'id, exp, &[exp+day]', content: 'id, day, state', scenes: 'id, chapter', rewards: 'id',
    });
  }
}
export const db = new R120();
export const TABLES = ['settings', 'days', 'templates', 'sessions', 'rounds', 'measures', 'sleeps', 'photos', 'clips', 'journals', 'habits', 'habitLogs', 'meals', 'experiments', 'expLogs', 'content', 'scenes', 'rewards'] as const;
export type TableName = (typeof TABLES)[number];
export const uid = () => crypto.randomUUID();
export const stamp = () => { const t = Date.now(); return { id: uid(), createdAt: t, updatedAt: t }; };

export const PHASES = [
  { key: 'habit', ar: 'تثبيت العادات', en: 'Habits', from: 1, to: 30 }, { key: 'control', ar: 'التحمّل والتحكم', en: 'Endurance and control', from: 31, to: 60 },
  { key: 'strength', ar: 'بناء القوة', en: 'Strength', from: 61, to: 90 }, { key: 'mastery', ar: 'الإتقان والتوثيق', en: 'Mastery', from: 91, to: 120 }];
export const ASSESSMENTS = [1, 7, 15, 30, 45, 60, 75, 90, 105, 120];
export function defaults(today: Day): T.Settings {
  return {
    id: 'me', onboarded: false, lang: 'ar', theme: 'dark', tz: 'Asia/Riyadh', reduceMotion: false, focus: false, height: null, startWeight: null, goalWeight: null, age: null, bodyFat: null, goals: [],
    level: { kettlebell: 0, rope: 0, bar: 0 }, bells: [], equipment: [], dailyKb: true, dailyRope: true, trainDays: [0, 1, 2, 3, 4], trainTime: '09:00', stepsGoal: 10000, sleepGoal: 7.5, bedtime: '23:00', waterGoal: 2000, proteinGoal: null,
    restrictions: [], restrictionNote: '', quiet: { from: '22:30', to: '07:30' },
    reminders: { photo: { on: true, time: '08:00' }, prep: { on: true, time: '08:30' }, workout: { on: true, time: '09:00' }, steps: { on: true, time: '16:00' }, review: { on: false, time: '20:30' }, bed: { on: false, time: '22:15' } },
    lock: false, hidePhotos: false, toPhotos: 'face', consent: {}, minimumDay: ['photo', 'move'], score: { training: 25, sleep: 25, habits: 25, photos: 25 }, comebackAfter: 3, forecast: { days: 14, obs: 7 }, googleId: '',
    challenge: { start: today, total: 120, pauses: [], history: [], phases: PHASES, assessments: ASSESSMENTS }, migratedV1: null, lastBackup: null, favorites: [], readiness: false,
  };
}
export const todayOf = (s: Pick<T.Settings, 'tz'>) => dayIn(Date.now(), s.tz);
export async function getSettings() { const s = await db.settings.get('me'); const d = defaults(dayIn(Date.now())); /* before 3.2 the kettlebell ran every day; now two workouts share five days, Sunday to Thursday */ return s ? { ...d, ...s, ...(s.dailyRope === undefined && { trainDays: d.trainDays }), reminders: { ...d.reminders, ...s.reminders }, challenge: { ...d.challenge, ...s.challenge } } : d; }
export async function saveSettings(p: Partial<T.Settings>) { await db.transaction('rw', db.settings, async () => { await db.settings.put({ ...(await getSettings()), ...p }); }); }
export async function saveDay(day: Day, p: Partial<T.DayLog>) {
  await db.transaction('rw', db.days, async () => { const o = await db.days.get({ day }); await db.days.put({ ...stamp(), day, status: null, note: '', rest: false, ...o, ...p, updatedAt: Date.now() }); });
}
/** One value per metric, day and source: writing again corrects the value instead of adding a second one. */
export async function saveMeasure(m: Pick<T.Measure, 'day' | 'metric' | 'value' | 'unit'> & Partial<T.Measure>) {
  const source = m.source ?? 'manual';
  await db.transaction('rw', db.measures, async () => {
    const o = (await db.measures.where({ metric: m.metric, day: m.day }).toArray()).find((x) => x.source === source);
    await db.measures.put({ ...stamp(), estimate: false, note: '', ...o, ...m, source, updatedAt: Date.now() });
  });
}
export async function setHabit(habit: T.Id, day: Day, value: number, note?: string) {
  await db.transaction('rw', db.habitLogs, async () => { const o = await db.habitLogs.get({ habit, day }); await db.habitLogs.put({ ...stamp(), habit, day, note: '', ...o, value, ...(note !== undefined && { note }), updatedAt: Date.now() }); });
}
export const toBlob = (m: T.Media) => new Blob([m.buf], { type: m.type });
export const toMedia = async (b: Blob): Promise<T.Media> => ({ type: b.type, buf: await b.arrayBuffer() });
export { addDays };
