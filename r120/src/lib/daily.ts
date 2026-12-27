/* The kettlebell workout of every day: five rounds, one exercise a round, all of them movements from the MoveKit catalogue. */
import { diff, type Day } from './dates';
import { MOVES, type MoveKey } from './moves';
import { DRILLS } from './pose';
import { isPaused } from './challenge';
import { blockedBy } from './plan';
import type { Settings } from './types';
/** The template id its sessions are saved under. */
export const DAILY = 'kbd';
export interface DailyRound { move: MoveKey; ex: string; sets: number; reps: number; sides: 1 | 2; rest: number; load: number }
export interface Daily { rounds: DailyRound[]; easy: boolean; ar: string; en: string }
/** One line a day, so no movement leads two days in a row and the last day of each week is easy. */
const WEEK: { ar: string; en: string; moves: MoveKey[] }[] = [
  { ar: 'كل الجسم', en: 'Whole body', moves: ['squat', 'hinge', 'row', 'press', 'curl'] },
  { ar: 'قوة الورك', en: 'Hip power', moves: ['deadlift', 'swing', 'row', 'squat', 'pushpress'] },
  { ar: 'الأكتاف والضهر', en: 'Shoulders and back', moves: ['press', 'row', 'squat', 'curl', 'hinge'] },
  { ar: 'الرجلين', en: 'Legs', moves: ['squat', 'deadlift', 'curl', 'swing', 'row'] },
  { ar: 'سحب ودفع', en: 'Pull and push', moves: ['row', 'press', 'hinge', 'squat', 'curl'] },
  { ar: 'أرجحة ونفس', en: 'Swings and breath', moves: ['swing', 'pushpress', 'deadlift', 'row', 'squat'] },
  { ar: 'يوم خفيف', en: 'Easy day', moves: ['hinge', 'squat', 'row', 'curl', 'deadlift'] }];
/** Fast movements wait until the hinge is learned. */
const FIRST: Partial<Record<MoveKey, MoveKey>> = { swing: 'hinge', pushpress: 'press' }, SPARE: MoveKey[] = ['squat', 'row', 'hinge', 'deadlift', 'curl', 'press'];
export function dailyFor(s: Settings, day: Day, light = false): Daily | null {
  const c = s.challenge; if (day < c.start || isPaused(c, day)) return null;
  const n = diff(c.start, day), w = WEEK[n % 7]!, lv = s.level.kettlebell, easy = light || n % 7 === 6, ok = (m: MoveKey) => !blockedBy(MOVES[m].ex, s.restrictions), list: MoveKey[] = [];
  for (const m of [...w.moves.map((x) => (lv === 0 ? FIRST[x] ?? x : x)), ...SPARE]) if (list.length < 5 && ok(m) && !list.includes(m)) list.push(m);
  // the first week learns the movements with two sets a round
  const sets = easy || n < 7 ? 2 : 3, reps = easy ? 6 : [8, 10, 12][lv]!, slow = s.restrictions.includes('heat') ? 1.5 : 1;
  return { easy, ar: easy ? 'يوم خفيف' : w.ar, en: easy ? 'Easy day' : w.en, rounds: list.map((move) => { const one = MOVES[move].hold === 'right'; return { move, ex: MOVES[move].ex, sets, reps: one ? Math.round(reps * 0.625) : move === 'swing' ? reps + 4 : reps, sides: one ? 2 : 1, rest: Math.round([50, 45, 35][lv]! * slow), load: 0 }; }) };
}
/** Repetitions the camera counts in one set: both sides of a one-arm movement. */
export const goal = (r: DailyRound) => r.reps * r.sides;
export const viewOf = (r: DailyRound) => DRILLS[MOVES[r.move].drill].view;
/** Rough length in minutes, for the overview. */
export const minutes = (d: Daily) => Math.round(d.rounds.reduce((n, r) => n + r.sets * ((goal(r) * MOVES[r.move].ms) / (r.move === 'lunge' ? 2000 : 1000) + r.rest), 0) / 60 + d.rounds.length * 0.5);
