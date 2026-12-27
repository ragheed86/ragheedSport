import { addDays, range, weekday, type Day } from './dates';
import { isPaused } from './challenge';
import { ex, countingOf, OVERHEAD } from './library';
import type { Mode, Round, Settings, Step, Template } from './types';
const s = (slug: string, target: number, rest = 60, o: Partial<Step> = {}): Step => ({ ex: slug, counting: countingOf(slug), target, load: 0, implements: 1, assist: 0, sides: ex(slug)?.unilateral ? 2 : 1, rest, ...o });
const T = (id: string, nameAr: string, nameEn: string, mode: Mode, rounds: number, steps: Step[], o: Partial<Template> = {}): Template => ({ id, createdAt: 0, updatedAt: 0, nameAr, nameEn, mode, rounds, work: 40, rest: 20, cap: 600, steps, builtin: true, ...o });
export const TEMPLATES: Template[] = [
  T('kb-0', 'كيتل بيل: الأساس', 'Kettlebell: basics', 'sets', 3, [s('kettlebell-goblet-squat', 8), s('kettlebell-romanian-deadlift', 10), s('kettlebell-single-arm-row', 8), s('kettlebell-suitcase-carry', 30)]),
  T('kb-1', 'كيتل بيل: خمس جولات', 'Kettlebell: five rounds', 'rounds', 5, [s('kettlebell-swing', 12, 30), s('kettlebell-goblet-squat', 8, 30), s('kettlebell-single-arm-row', 8, 30), s('kettlebell-floor-press', 8, 90)]),
  T('kb-2', 'كيتل بيل: خمس جولات قوية', 'Kettlebell: hard five', 'rounds', 5, [s('kettlebell-swing', 15, 20), s('kettlebell-clean-and-press', 5, 30, { sides: 2 }), s('kettlebell-goblet-squat', 10, 30), s('kettlebell-farmers-carry', 40, 90, { implements: 2 })]),
  T('rope-0', 'حبل: أول إيقاع', 'Rope: first rhythm', 'intervals', 8, [s('rope-basic-bounce', 20, 40)], { work: 20, rest: 40 }),
  T('rope-1', 'حبل: خطوة الملاكم', 'Rope: boxer step', 'intervals', 5, [s('rope-alternate-foot', 50, 30), s('rope-boxer-step', 50, 30)], { work: 40, rest: 30 }),
  T('rope-2', 'حبل: سرعة ومهارة', 'Rope: speed and skill', 'intervals', 5, [s('rope-high-knees', 60, 25), s('rope-double-under', 5, 25)], { work: 45, rest: 25 }),
  T('bar-0', 'عقلة: من التعلّق', 'Pull-up: from the hang', 'sets', 4, [s('dead-hang', 20, 60), s('scapular-pull-up', 6, 60), s('inverted-row', 8, 75), s('pull-up-negative', 2, 90)]),
  T('bar-1', 'عقلة: مساعدة ونزول', 'Pull-up: assisted and negatives', 'sets', 4, [s('band-assisted-pull-up', 5, 90), s('pull-up-negative', 3, 90), s('active-hang', 25, 60), s('hanging-knee-raises', 6, 60)]),
  T('bar-2', 'عقلة: قوة', 'Pull-up: strength', 'sets', 5, [s('pull-ups', 4, 120), s('neutral-grip-pull-up', 4, 100), s('hanging-leg-raise', 6, 60)]),
  T('emom-kb', 'كل دقيقة على الدقيقة', 'EMOM swings', 'emom', 10, [s('kettlebell-swing', 12, 0)]),
  T('amrap', 'أكبر عدد جولات بعشر دقايق', 'AMRAP 10', 'amrap', 1, [s('kettlebell-goblet-squat', 8, 0), s('kettlebell-swing', 10, 0), s('hanging-knee-raises', 5, 0)], { cap: 600 }),
  T('circuit', 'دائرة خفيفة', 'Light circuit', 'circuit', 3, [s('kettlebell-goblet-squat', 8, 20), s('inverted-row', 8, 20), s('kettlebell-halo', 6, 60)]),
  T('light', 'جلسة خفيفة', 'Lighter session', 'circuit', 2, [s('kettlebell-romanian-deadlift', 8, 45), s('dead-hang', 15, 45), s('inverted-row', 6, 60)]),
  T('assess', 'اختبار المهارات', 'Skill assessment', 'sets', 1, [s('kettlebell-goblet-squat', 10, 120), s('dead-hang', 60, 120), s('pull-ups', 1, 120), s('rope-basic-bounce', 100, 60)]),
];
export const RESTRICTIONS = [
  { key: 'overhead', ar: 'بدون رفع فوق الراس', en: 'No overhead work' }, { key: 'jump', ar: 'بدون نط', en: 'No jumping' }, { key: 'hang', ar: 'بدون تعلّق', en: 'No hanging' }, { key: 'swing', ar: 'بدون أرجحة سريعة', en: 'No fast hinging' },
  { key: 'heat', ar: 'راحة أطول وتجنّب الحرارة', en: 'Longer rest, avoid heat' }, { key: 'balance', ar: 'حذر بالتوازن', en: 'Care with balance' }, { key: 'meals', ar: 'وجبات صغيرة', en: 'Small meals' }];
const SAFE: Record<string, string> = { overhead: 'kettlebell-floor-press', hang: 'inverted-row', swing: 'kettlebell-romanian-deadlift', balance: 'kettlebell-goblet-squat' };
/** Which confidential restriction, if any, a movement runs into. Used to swap it, never shown in content or exports. */
export function blockedBy(slug: string, r: readonly string[]): string | null {
  const skill = ex(slug)?.skill;
  if (r.includes('jump') && skill === 'rope') return 'jump';
  if (r.includes('hang') && skill === 'bar') return 'hang';
  if (r.includes('overhead') && OVERHEAD.test(slug)) return 'overhead';
  if (r.includes('swing') && /swing|clean|snatch/.test(slug)) return 'swing';
  if (r.includes('balance') && /single-leg|windmill|get-up|rope-single|renegade|reverse-lunge/.test(slug)) return 'balance';
  return null;
}
export function adapt(t: Template, r: readonly string[]): Template {
  const steps = t.steps.flatMap((st): Step[] => { let slug = st.ex; for (let i = 0; i < 3; i++) { const b = blockedBy(slug, r); if (!b) break; const alt = SAFE[b]; if (!alt) return []; slug = alt; } return blockedBy(slug, r) ? [] : [slug === st.ex ? st : s(slug, 8, st.rest)]; }).filter((x, i, a) => a.findIndex((y) => y.ex === x.ex) === i);
  return { ...t, steps, rest: r.includes('heat') ? Math.round(t.rest * 1.5) : t.rest };
}
/** The day's template: skills rotate over the training days, at the level picked for each skill. */
export function planFor(set: Settings, day: Day, extra: Day[] = []): Template | null {
  const c = set.challenge; if (day < c.start || isPaused(c, day) || !(set.trainDays.includes(weekday(day)) || extra.includes(day))) return null;
  const i = range(c.start, addDays(day, -1)).filter((d) => set.trainDays.includes(weekday(d)) && !isPaused(c, d)).length;
  const order = (['kettlebell', 'bar', 'rope'] as const).filter((k) => !(k === 'rope' && set.restrictions.includes('jump')) && !(k === 'bar' && set.restrictions.includes('hang')));
  const k = order[i % order.length]!, id = `${{ kettlebell: 'kb', bar: 'bar', rope: 'rope' }[k]}-${set.level[k]}`;
  const t = adapt(TEMPLATES.find((x) => x.id === id)!, set.restrictions); return t.steps.length ? t : adapt(TEMPLATES.find((x) => x.id === 'light')!, set.restrictions);
}
export interface Node { id: string; ar: string; en: string; ex: string; counting: 'reps' | 'time' | 'jumps'; goal: number; strict?: boolean }
const n = (id: string, ar: string, en: string, e: string, counting: Node['counting'], goal: number, st?: boolean): Node => ({ id, ar, en, ex: e, counting, goal, ...(st && { strict: true }) });
export const TREE: Record<'kettlebell' | 'rope' | 'bar', Node[]> = {
  kettlebell: [n('k1', 'سكوات غوبلت', 'Goblet squat', 'kettlebell-goblet-squat', 'reps', 10), n('k2', 'ديدلفت روماني', 'Romanian deadlift', 'kettlebell-romanian-deadlift', 'reps', 12), n('k3', 'أول أرجحة', 'First swings', 'kettlebell-swing', 'reps', 10), n('k4', 'أرجحة متواصلة', 'Unbroken swings', 'kettlebell-swing', 'reps', 30), n('k5', 'كلين وضغط', 'Clean and press', 'kettlebell-clean-and-press', 'reps', 5), n('k6', 'النهوض التركي', 'Turkish get-up', 'kettlebell-turkish-get-up', 'reps', 3), n('k7', 'الخطف', 'Snatch', 'kettlebell-snatch', 'reps', 10)],
  rope: [n('r1', '10 نطات', '10 jumps', 'rope-basic-bounce', 'jumps', 10), n('r2', '30 نطة', '30 jumps', 'rope-basic-bounce', 'jumps', 30), n('r3', '50 نطة', '50 jumps', 'rope-basic-bounce', 'jumps', 50), n('r4', '100 نطة', '100 jumps', 'rope-basic-bounce', 'jumps', 100), n('r5', 'تبديل القدمين', 'Alternate foot', 'rope-alternate-foot', 'jumps', 50), n('r6', 'خطوة الملاكم', 'Boxer step', 'rope-boxer-step', 'jumps', 100), n('r7', 'أرجحة جانبية', 'Side swing', 'rope-side-swing', 'jumps', 20), n('r8', 'ركبة عالية', 'High knees', 'rope-high-knees', 'jumps', 60), n('r9', 'خطوة الركض', 'Running step', 'rope-running-step', 'jumps', 100), n('r10', 'رجل وحدة', 'Single leg', 'rope-single-leg', 'jumps', 20), n('r11', 'نط لورا', 'Backward', 'rope-backward', 'jumps', 20), n('r12', 'المتقاطع', 'Criss-cross', 'rope-criss-cross', 'jumps', 10), n('r13', 'أول لفة مزدوجة', 'First double under', 'rope-double-under', 'jumps', 1), n('r14', 'تركيب حر', 'Freestyle', 'rope-freestyle', 'jumps', 30)],
  bar: [n('b1', 'تعلّق 10 ثواني', '10 s hang', 'dead-hang', 'time', 10), n('b2', 'تعلّق 30 ثانية', '30 s hang', 'dead-hang', 'time', 30), n('b3', 'تعلّق 60 ثانية', '60 s hang', 'dead-hang', 'time', 60), n('b4', 'نزول متحكم', 'Controlled negative', 'pull-up-negative', 'reps', 1), n('b5', 'أول عقلة', 'First strict rep', 'pull-ups', 'reps', 1, true), n('b6', '3 عقلات', '3 strict', 'pull-ups', 'reps', 3, true), n('b7', '5 عقلات', '5 strict', 'pull-ups', 'reps', 5, true), n('b8', '8 عقلات', '8 strict', 'pull-ups', 'reps', 8, true), n('b9', '10 عقلات', '10 strict', 'pull-ups', 'reps', 10, true)],
};
/** Best single effort for a node. Strict nodes ignore anything done with a band or machine help. */
export const nodeBest = (x: Node, rounds: Round[]) => Math.max(0, ...rounds.filter((r) => r.ex === x.ex && r.counting === x.counting && (!x.strict || (r.assist === 0 && !r.band))).map((r) => r.best ?? r.value));
