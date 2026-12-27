import { describe, expect, it } from 'vitest';
import { DAILY, dailyFor, goal } from '@/lib/daily';
import { addDays, range } from '@/lib/dates';
import { defaults } from '@/lib/db';
import { ex } from '@/lib/library';
import { blockedBy, TEMPLATES } from '@/lib/plan';
const D0 = '2026-01-04', days = range(D0, addDays(D0, 119)), at = (level: 0 | 1 | 2, restrictions: string[] = []) => ({ ...defaults(D0), level: { kettlebell: level, rope: 0 as const, bar: 0 as const }, restrictions });
describe('the daily kettlebell workout', () => {
  it('is there every single day, training day or not, with five different rounds from the catalogue', () => { for (const lv of [0, 1, 2] as const) for (const d of days) { const w = dailyFor(at(lv), d)!; expect(w.rounds).toHaveLength(5); expect(new Set(w.rounds.map((r) => r.move)).size).toBe(w.rounds.length); for (const r of w.rounds) { expect(ex(r.ex)).toMatchObject({ skill: 'kettlebell', source: 'MoveKit' }); expect(goal(r)).toBeGreaterThan(5); } } });
  it('changes from day to day and has one easy day a week', () => { const l = days.slice(0, 14).map((d) => dailyFor(at(1), d)!); for (let i = 1; i < 14; i++) expect(l[i]!.rounds.map((r) => r.move)).not.toEqual(l[i - 1]!.rounds.map((r) => r.move)); expect(l.filter((x) => x.easy)).toHaveLength(2); });
  it('keeps fast movements from a beginner, and starts the first week with two sets', () => { for (const d of days) for (const r of dailyFor(at(0), d)!.rounds) expect(['swing', 'pushpress']).not.toContain(r.move); expect(dailyFor(at(1), D0)!.rounds[0]!.sets).toBe(2); expect(dailyFor(at(1), addDays(D0, 7))!.rounds[0]!.sets).toBe(3); });
  it('respects restrictions and still fills the day', () => { const no = ['overhead', 'swing', 'balance', 'jump', 'hang', 'heat']; for (const d of days) { const w = dailyFor(at(2, no), d)!; expect(w.rounds).toHaveLength(5); for (const r of w.rounds) expect(blockedBy(r.ex, no)).toBeNull(); } });
  it('is off before the start and while paused, and its id is free', () => { expect(dailyFor(at(0), addDays(D0, -1))).toBeNull(); const s = at(0); s.challenge = { ...s.challenge, pauses: [{ from: D0, to: null }] }; expect(dailyFor(s, D0)).toBeNull(); expect(TEMPLATES.some((t) => t.id === DAILY)).toBe(false); });
});
