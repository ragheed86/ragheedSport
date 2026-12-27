/* What a training day holds: the kettlebell workout, the jump rope one, and a planned session for whatever is left. */
import { DAILY, dailyFor, type Daily } from './daily';
import type { Day } from './dates';
import { adapt, planFor, TEMPLATES } from './plan';
import { ROPE, ropeFor, type RopeDay } from './rope';
import type { Settings, Template } from './types';
export type Kind = 'kb' | 'rope';
export const KINDS: Record<Kind, { template: string; href: string; ar: string; en: string }> = { kb: { template: DAILY, href: '/rounds/', ar: 'كيتل بيل', en: 'Kettlebell' }, rope: { template: ROPE, href: '/rounds/?w=rope', ar: 'نط الحبل', en: 'Jump rope' } };
export const inRounds = (template: string | null) => template === DAILY || template === ROPE;
export const workoutOf = (k: Kind, s: Settings, day: Day, light = false): Daily | RopeDay | null => (k === 'kb' ? dailyFor(s, day, light) : ropeFor(s, day, light));
/** `on` is whether the day is a training day. With both workouts on, they are the whole day; with one, the other skills take turns beside it. */
export function dayPlan(s: Settings, day: Day, on: boolean, light: boolean, moved: Day[] = []): { kb: Daily | null; rope: RopeDay | null; plan: Template | null } {
  const kb = on && s.dailyKb ? dailyFor(s, day, light) : null, rope = on && s.dailyRope ? ropeFor(s, day, light) : null, any = !!kb || !!rope;
  const plan = !on || (kb && rope) ? null : light ? (any ? null : adapt(TEMPLATES.find((t) => t.id === 'light')!, s.restrictions)) : planFor(s, day, moved);
  return { kb, rope, plan: plan && any && (plan.id === 'light' || (kb && plan.id.startsWith('kb-')) || (rope && plan.id.startsWith('rope-'))) ? null : plan };
}
