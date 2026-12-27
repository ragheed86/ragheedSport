import { describe, expect, it } from 'vitest';
import { easyDay, restart, unrestart } from '@/lib/challenge';
import { DAILY, dailyFor, goal, minutes } from '@/lib/daily';
import { addDays, range, weekday } from '@/lib/dates';
import { db, defaults, getSettings } from '@/lib/db';
import { ex } from '@/lib/library';
import { blockedBy, TEMPLATES } from '@/lib/plan';
import { ROPE, ROPE_PLAN, ropeFor, ropeStage } from '@/lib/rope';
import { dayPlan } from '@/lib/today';
const D0 = '2026-01-04', days = range(D0, addDays(D0, 119)), at = (level: 0 | 1 | 2, restrictions: string[] = []) => ({ ...defaults(D0), level: { kettlebell: level, rope: 0 as const, bar: 0 as const }, restrictions });
describe('the daily kettlebell workout', () => {
  it('can be made for every day, with five different rounds from the catalogue', () => { for (const lv of [0, 1, 2] as const) for (const d of days) { const w = dailyFor(at(lv), d)!; expect(w.rounds).toHaveLength(5); expect(new Set(w.rounds.map((r) => r.move)).size).toBe(w.rounds.length); for (const r of w.rounds) { expect(ex(r.ex)).toMatchObject({ skill: 'kettlebell', source: 'MoveKit' }); expect(goal(r)).toBeGreaterThan(5); } } });
  it('changes from day to day and has one easy day a week', () => { const l = days.slice(0, 14).filter((d) => weekday(d) < 5).map((d) => dailyFor(at(1), d)!); for (let i = 1; i < 10; i++) expect(l[i]!.rounds.map((r) => r.move)).not.toEqual(l[i - 1]!.rounds.map((r) => r.move)); expect(l.filter((x) => x.easy)).toHaveLength(2); });
  it('keeps fast movements from a beginner, and starts the first week with two sets', () => { for (const d of days) for (const r of dailyFor(at(0), d)!.rounds) expect(['swing', 'pushpress']).not.toContain(r.move); expect(dailyFor(at(1), D0)!.rounds[0]!.sets).toBe(2); expect(dailyFor(at(1), addDays(D0, 7))!.rounds[0]!.sets).toBe(3); });
  it('respects restrictions and still fills the day', () => { const no = ['overhead', 'swing', 'balance', 'jump', 'hang', 'heat']; for (const d of days) { const w = dailyFor(at(2, no), d)!; expect(w.rounds).toHaveLength(5); for (const r of w.rounds) expect(blockedBy(r.ex, no)).toBeNull(); } });
  it('is off before the start and while paused, and its id is free', () => { expect(dailyFor(at(0), addDays(D0, -1))).toBeNull(); const s = at(0); s.challenge = { ...s.challenge, pauses: [{ from: D0, to: null }] }; expect(dailyFor(s, D0)).toBeNull(); expect(TEMPLATES.some((t) => t.id === DAILY)).toBe(false); });
});
describe('the 120-day jump rope plan', () => {
  const s = defaults(D0), on = days.filter((d) => weekday(d) < 5), jumping = (d: string) => ropeFor(s, d)!.rounds.reduce((n, r) => n + r.sets * r.secs!, 0);
  it('covers days 1 to 120 without a gap, and every stage asks for at least as much as the last', () => { let next = 1; for (const x of ROPE_PLAN) { expect(x.from).toBe(next); next = x.to + 1; } expect(next).toBe(121); for (let i = 1; i < ROPE_PLAN.length; i++) { const [a, b] = [ROPE_PLAN[i - 1]!, ROPE_PLAN[i]!]; expect(b.work * b.sets).toBeGreaterThanOrEqual(a.work * a.sets); } });
  it('has five rounds by the clock every day, from the library', () => { for (const d of days) { const w = ropeFor(s, d)!; expect(w.rounds).toHaveLength(5); w.rounds.forEach((r, i) => { if (i) expect(r.move, `day ${d}`).not.toBe(w.rounds[i - 1]!.move); }); for (const r of w.rounds) { expect(r.secs).toBeGreaterThanOrEqual(15); expect(goal(r)).toBe(r.secs); expect(ex(r.ex)).toMatchObject({ skill: 'rope' }); } } });
  it('starts gently, ends hard, and has one easy day a week', () => { expect(jumping(D0)).toBe(200); expect(jumping(on.filter((d) => !ropeFor(s, d)!.easy).at(-1)!)).toBe(900); expect(minutes(ropeFor(s, D0)!)).toBeLessThan(15); expect(on.slice(0, 5).map((d) => ropeFor(s, d)!.easy)).toEqual([false, false, false, false, true]); expect(jumping(on[4]!)).toBeLessThan(jumping(on[3]!)); });
  it('begins further on for someone who jumps already, and never runs past the end', () => { const l = { level: { kettlebell: 0, rope: 2, bar: 0 } as const }; expect(ropeStage(s, 1)).toBe(0); expect(ropeStage(l, 1)).toBe(2); expect(ropeStage(l, 120)).toBe(7); });
  it('gives way to restrictions', () => { expect(ropeFor({ ...s, restrictions: ['jump'] }, D0)).toBeNull(); for (const d of days) for (const r of ropeFor({ ...s, restrictions: ['balance'] }, d)!.rounds) expect(r.move).not.toBe('single'); expect(ropeFor({ ...s, restrictions: ['heat'] }, D0)!.rounds[0]!.rest).toBe(60); });
  it('stops outside the challenge, and its id is free', () => { expect(ropeFor(s, addDays(D0, -1))).toBeNull(); expect(ropeFor(s, addDays(D0, 120))).toBeNull(); expect(TEMPLATES.some((t) => t.id === ROPE)).toBe(false); });
});
describe('a training week', () => {
  const s = defaults(D0);
  it('is two workouts from Sunday to Thursday, and rest on Friday and Saturday', () => { expect(s.trainDays).toEqual([0, 1, 2, 3, 4]); const p = dayPlan(s, D0, true, false); expect(p.kb && p.rope).toBeTruthy(); expect(p.plan).toBeNull(); expect(dayPlan(s, D0, false, false)).toEqual({ kb: null, rope: null, plan: null }); });
  it('lets the other skills take turns beside a single daily workout', () => { const one = { ...s, dailyRope: false }, ids = range(D0, addDays(D0, 4)).map((d) => dayPlan(one, d, true, false).plan?.id); expect(ids).toContain('bar-0'); expect(ids.some((x) => x?.startsWith('kb-'))).toBe(false); });
  it('finds the easy day whatever the training days are', () => { expect(easyDay([0, 1, 2, 3, 4], '2026-01-08')).toBe(true); expect(easyDay([0, 1, 2, 3, 4], D0)).toBe(false); expect(easyDay([1, 3, 5], '2026-01-05')).toBe(false); expect(days.slice(0, 7).filter((d) => easyDay([0, 1, 2, 3, 4, 5, 6], d))).toHaveLength(1); });
  it('reaches a phone that had other days before, once', async () => { const { dailyRope: _, ...old } = defaults(D0); await db.settings.put({ ...old, onboarded: true, trainDays: [1, 3] } as never); expect(await getSettings()).toMatchObject({ onboarded: true, dailyRope: true, trainDays: [0, 1, 2, 3, 4] }); await db.settings.put({ ...old, dailyRope: true, trainDays: [1, 3] } as never); expect((await getSettings()).trainDays).toEqual([1, 3]); await db.settings.clear(); });
});
describe('starting the challenge over', () => {
  const c = { ...defaults(D0).challenge, pauses: [{ from: '2026-01-10', to: '2026-01-12' }] };
  it('makes the chosen day number 1 with no pauses, keeps the phases, and can be undone', () => { const again = restart(c, '2026-02-01', 5); expect(again).toMatchObject({ start: '2026-02-01', pauses: [], phases: c.phases, total: 120 }); expect(again.history).toEqual([{ start: D0, changedAt: 5, pauses: c.pauses }]); expect(unrestart(again)).toEqual(c); expect(unrestart(c)).toBe(c); });
  it('starts both plans from their first day', () => { const s = { ...defaults(D0), challenge: restart(c, '2026-02-01') }; expect(ropeFor(s, '2026-02-01')).toMatchObject({ stage: 0 }); expect(dailyFor(s, '2026-02-01')!.rounds[0]!.sets).toBe(2); expect(ropeFor(s, '2026-01-31')).toBeNull(); });
});
