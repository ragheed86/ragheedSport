/* The jump rope half of a training day, and the 120-day plan behind it: eight stages, each with longer work and harder steps than the last. */
import { dayNumber, easyDay } from './challenge';
import type { DailyRound } from './daily';
import type { Day } from './dates';
import { MOVES, type MoveKey } from './moves';
import { blockedBy } from './plan';
import type { Settings } from './types';
/** The template id its sessions are saved under. */
export const ROPE = 'ropd';
export interface RopeStage { from: number; to: number; ar: string; en: string; goalAr: string; goalEn: string; work: number; rest: number; sets: number; moves: MoveKey[] }
/** The first round is always one that warms the ankles up. */
export const ROPE_PLAN: RopeStage[] = [
  { from: 1, to: 15, ar: 'أول إيقاع', en: 'First rhythm', goalAr: '30 نطة بدون توقف', goalEn: '30 jumps in a row', work: 20, rest: 40, sets: 2, moves: ['bounce', 'alternate', 'bounce', 'alternate', 'bounce'] },
  { from: 16, to: 30, ar: 'نفس أطول', en: 'Longer breath', goalAr: '50 نطة، وتبديل القدمين براحة', goalEn: '50 in a row, and an easy alternate foot', work: 30, rest: 40, sets: 2, moves: ['bounce', 'alternate', 'boxer', 'bounce', 'alternate'] },
  { from: 31, to: 45, ar: 'خطوة الملاكم', en: 'Boxer step', goalAr: '100 نطة بدون توقف', goalEn: '100 in a row', work: 35, rest: 35, sets: 2, moves: ['bounce', 'boxer', 'alternate', 'run', 'boxer'] },
  { from: 46, to: 60, ar: 'السرعة', en: 'Speed', goalAr: 'ركبة عالية 60 نطة', goalEn: '60 high knees', work: 40, rest: 35, sets: 2, moves: ['boxer', 'run', 'knees', 'alternate', 'knees'] },
  { from: 61, to: 75, ar: 'التحكم', en: 'Control', goalAr: 'أرجحة جانبية، ورجل وحدة 20 نطة', goalEn: 'Side swings, and 20 on one leg', work: 45, rest: 35, sets: 2, moves: ['boxer', 'side', 'single', 'run', 'side'] },
  { from: 76, to: 90, ar: 'المتقاطع', en: 'Criss-cross', goalAr: '10 لفات متقاطعة', goalEn: '10 criss-crosses', work: 45, rest: 30, sets: 3, moves: ['boxer', 'cross', 'back', 'knees', 'cross'] },
  { from: 91, to: 105, ar: 'اللفة المزدوجة', en: 'Double under', goalAr: 'أول لفة مزدوجة', goalEn: 'The first double under', work: 50, rest: 30, sets: 3, moves: ['boxer', 'double', 'cross', 'knees', 'double'] },
  { from: 106, to: 120, ar: 'الإتقان', en: 'Mastery', goalAr: 'تركيب حر دقيقة كاملة', goalEn: 'A full minute of freestyle', work: 60, rest: 30, sets: 3, moves: ['boxer', 'free', 'double', 'cross', 'free'] }];
export interface RopeDay { rounds: DailyRound[]; easy: boolean; ar: string; en: string; stage: number }
/** Someone who already jumps starts one or two stages further on. */
export const ropeStage = (s: Pick<Settings, 'level'>, n: number) => { const at = Math.min(120, n + s.level.rope * 15), i = ROPE_PLAN.findIndex((x) => at <= x.to); return i < 0 ? ROPE_PLAN.length - 1 : i; };
/** Null when jumping is ruled out, before the start, after the end and while paused. */
export function ropeFor(s: Settings, day: Day, light = false): RopeDay | null {
  const n = dayNumber(s.challenge, day); if (n === null) return null;
  const stage = ropeStage(s, n), x = ROPE_PLAN[stage]!, easy = light || easyDay(s.trainDays, day), slow = s.restrictions.includes('heat') ? 1.5 : 1;
  const list = x.moves.map((m) => (blockedBy(MOVES[m].ex, s.restrictions) ? 'bounce' : m)).filter((m) => !blockedBy(MOVES[m].ex, s.restrictions)); if (!list.length) return null;
  // the last four rounds change places from day to day, so the hard step isn't always met with tired legs, and no step follows itself
  const turned = (k: number) => [list[0]!, ...list.slice(1).map((_, i, a) => a[(i + k) % a.length]!)], fresh = [0, 1, 2, 3].map(turned).filter((o) => o.every((m, i) => i === 0 || m !== o[i - 1])), order = fresh.length ? fresh[n % fresh.length]! : turned(n % 4);
  return { easy, stage, ar: easy ? `${x.ar}، يوم خفيف` : x.ar, en: easy ? `${x.en}, easy day` : x.en, rounds: order.map((move) => ({ move, ex: MOVES[move].ex, sets: easy ? Math.min(2, x.sets) : x.sets, reps: 0, secs: easy ? Math.max(15, Math.round((x.work * 0.7) / 5) * 5) : x.work, sides: 1, rest: Math.round(x.rest * slow), load: 0 })) };
}
