import type { Round, Session, Photo, Settings } from './types';
import { TREE, nodeBest } from './plan';
/** XP rewards showing up, rest and logging. More training in one day earns nothing extra, and weight never counts. */
export const XP = { training: 50, rest: 30, photo: 10, habits: 20, sleep: 10, node: 100 };
export const levelOf = (xp: number) => { const l = Math.floor((1 + Math.sqrt(1 + xp / 62.5)) / 2), at = (n: number) => 250 * n * (n - 1); return { level: l, from: at(l), to: at(l + 1) }; };
export const nodesDone = (rounds: Round[]) => Object.values(TREE).flat().filter((n) => nodeBest(n, rounds) >= n.goal);
export interface Badge { key: string; ar: string; en: string; now: number; goal: number }
export function badges(o: { sessions: Session[]; rounds: Round[]; photos: Pick<Photo, 'day'>[]; weekDone: boolean; day: number; films: number; settings?: Settings }): Badge[] {
  const done = o.sessions.filter((s) => s.done).length, pull = Math.max(0, ...o.rounds.filter((r) => r.ex === 'pull-ups' && !r.assist && !r.band).map((r) => r.value)), jumps = Math.max(0, ...o.rounds.filter((r) => r.counting === 'jumps').map((r) => r.best ?? r.value));
  const b = (key: string, ar: string, en: string, now: number, goal: number): Badge => ({ key, ar, en, now: Math.min(now, goal), goal });
  return [b('first', 'أول تمرين', 'First workout', done, 1), b('week', 'أول أسبوع كامل', 'First full week', o.weekDone ? 1 : 0, 1), b('j100', '100 نطة متواصلة', '100 jumps', jumps, 100), b('p1', 'أول عقلة', 'First pull-up', pull, 1), b('p5', 'خمس عقلات', 'Five pull-ups', pull, 5), b('p10', 'عشر عقلات', 'Ten pull-ups', pull, 10), b('film', 'فيلم الشهر', 'Monthly film', o.films, 1), b('w100', '100 تمرين', '100 workouts', done, 100), b('d120', 'اليوم 120', 'Day 120', o.day, 120)];
}
/** Habits: progress for one day or, for weekly ones, the week so far. */
export const HABITS: { ar: string; en: string; cadence: 'daily' | 'weekly' | 'days'; days?: number[]; goal: number; unit: string; private?: boolean }[] = [
  { ar: 'النادي', en: 'Gym', cadence: 'days', days: [0, 1, 2, 3, 4], goal: 1, unit: '' }, { ar: 'الماء', en: 'Water', cadence: 'daily', goal: 2000, unit: 'ml' }, { ar: 'قراءة', en: 'Reading', cadence: 'daily', goal: 20, unit: 'min' }, { ar: 'رواية بالأسبوع', en: 'A novel a week', cadence: 'weekly', goal: 1, unit: '' },
  { ar: 'سورة البقرة', en: 'Surat Al-Baqarah', cadence: 'weekly', goal: 1, unit: '', private: true }, { ar: 'صلاة الجمعة', en: 'Friday prayer', cadence: 'days', days: [5], goal: 1, unit: '', private: true }, { ar: 'صدقة يومية', en: 'Daily charity', cadence: 'daily', goal: 1, unit: '', private: true }];
