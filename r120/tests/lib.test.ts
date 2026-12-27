import { describe, expect, it, test } from 'vitest';
import { addDays, at, dayIn, isDay, range } from '@/lib/dates';
import * as C from '@/lib/challenge';
import * as T from '@/lib/training';
import * as S from '@/lib/stats';
import { buildSleeps, facts } from '@/lib/sleep';
import { AppleHealth, fromTable, parseCSV, readAppleHealth, resolve, toCSV, fromJSON } from '@/lib/imports';
import { defaults } from '@/lib/db';
import { ask, type Data } from '@/lib/coach';
import { adapt, planFor, TEMPLATES, TREE, nodeBest } from '@/lib/plan';
import { COUNTS, LIBRARY, search, ex } from '@/lib/library';
import { due, ics } from '@/lib/remind';
import { levelOf } from '@/lib/game';
import type { DayStatus, Round, SleepSeg } from '@/lib/types';
import { zipSync, strToU8 } from 'fflate';

const TZ = 'Asia/Riyadh', D0 = '2027-01-03';
let i = 0;
const R = (o: Partial<Round>): Round => ({ id: String(++i), createdAt: i, updatedAt: i, session: 's1', day: D0, ex: 'kettlebell-swing', index: i, counting: 'reps', value: 10, load: 12, implements: 1, assist: 0, band: '', sides: 1, seconds: 30, rpe: null, quality: null, elapsed: 30, note: '', ...o });

describe('dates', () => {
  it('changes day at local midnight, not UTC', () => { expect(dayIn(Date.parse('2027-01-03T20:59:59Z'), TZ)).toBe('2027-01-03'); expect(dayIn(Date.parse('2027-01-03T21:00:00Z'), TZ)).toBe('2027-01-04'); });
  it('survives clock changes, leap days and bad input', () => { expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); expect(range('2027-03-25', '2027-03-30')).toHaveLength(6); expect(isDay('2027-02-30')).toBe(false); expect(new Date(at('2027-01-03', '09:00', TZ)).toISOString()).toBe('2027-01-03T06:00:00.000Z'); expect(new Date(at('2027-03-28', '09:00', 'Europe/Berlin')).toISOString()).toBe('2027-03-28T07:00:00.000Z'); });
});
describe('challenge', () => {
  const base = { ...defaults(D0).challenge };
  it('numbers days and ends at 120', () => { expect(C.dayNumber(base, D0)).toBe(1); expect(C.dayNumber(base, addDays(D0, 119))).toBe(120); expect(C.dayNumber(base, addDays(D0, 120))).toBeNull(); expect(C.dayNumber(base, addDays(D0, -1))).toBeNull(); });
  it('pause and resume shift later days and lose none', () => {
    const p = C.pause(base, addDays(D0, 10)), r = C.resume(p, addDays(D0, 15)); expect(C.dayNumber(p, addDays(D0, 12))).toBeNull(); expect(C.dayNumber(r, addDays(D0, 9))).toBe(10); expect(C.dayNumber(r, addDays(D0, 15))).toBe(11);
    const all = C.challengeDates(r, addDays(D0, 20)); expect(all).toHaveLength(120); expect(new Set(all).size).toBe(120); expect(C.resume(C.pause(base, D0), D0).pauses).toEqual([]); expect(C.pause(p, addDays(D0, 11))).toBe(p);
  });
  it('keeps the start-date history', () => { const m = C.moveStart(base, addDays(D0, 2), 5); expect(m.history).toEqual([{ start: D0, changedAt: 5 }]); expect(C.moveStart(m, m.start)).toBe(m); });
  const s = defaults(D0), st = (day: string, o = {}) => C.statusOf({ day, today: addDays(D0, 7), settings: s, sessions: [], touched: false, ...o });
  it('derives every state', () => { expect(st(D0)).toBe('missed'); expect(st(D0, { sessions: [{ done: true }] })).toBe('complete'); expect(st(D0, { sessions: [{ done: false }] })).toBe('partial'); expect(st(addDays(D0, 5))).toBe('rest'); expect(st(addDays(D0, 9))).toBe('upcoming'); expect(st(addDays(D0, 7))).toBe('open'); expect(st(D0, { log: { status: 'rest' } })).toBe('rest'); });
  it('comeback ignores rest and pauses, and does not stack past a done day', () => {
    const d = (a: DayStatus[]) => a.map((status, k) => ({ day: addDays(D0, k), status, scheduled: status !== 'rest' && status !== 'paused' }));
    expect(C.needsComeback(d(['complete', 'rest', 'paused', 'paused', 'rest']), 1)).toBe(false); expect(C.needsComeback(d(['missed', 'missed', 'complete', 'missed', 'rest', 'missed']), 3)).toBe(false); expect(C.missedInARow(d(['missed', 'missed', 'complete', 'missed', 'rest', 'missed']))).toBe(2); expect(C.needsComeback(d(['complete', 'missed', 'rest', 'missed', 'missed']), 3)).toBe(true);
  });
  it('streak', () => expect(C.streak(['missed', 'complete', 'rest', 'partial', 'open'])).toBe(2));
});
describe('beat yesterday', () => {
  const past = [R({ session: 'a', index: 0, value: 10, elapsed: 40 }), R({ session: 'a', index: 1, value: 12, elapsed: 100 }), R({ session: 'b', index: 0, value: 8, day: '2027-01-05', elapsed: 40 })];
  it('compares at the same round and the same second', () => { const k = T.comparableKey(past[0]!), l = T.comparables(past, k), last = T.pickPast(l, 'last')!, best = T.pickPast(l, 'best')!; expect(last.session).toBe('b'); expect(best.session).toBe('a'); expect(T.delta([{ value: 11, elapsed: 40 }], best, 'round')).toBe(1); expect(T.delta([{ value: 11, elapsed: 40 }], best, 'time', 60)).toBe(1); expect(T.delta([{ value: 1, elapsed: 1 }, { value: 1, elapsed: 2 }], last, 'round')).toBeNull(); });
  it('12 to 16 kg: separate results and a new baseline, never a regression', () => { const heavy = R({ load: 16, value: 6 }); expect(T.comparables(past, T.comparableKey(heavy))).toEqual([]); expect(T.delta([heavy], null, 'round')).toBeNull(); expect(T.needsNewBaseline(past, heavy)).toBe(true); expect(T.needsNewBaseline(past, past[0]!)).toBe(false); expect(T.bests([...past, heavy]).map((b) => [b.load, b.value])).toEqual([[12, 12], [16, 6]]); });
  it('keeps assistance, band, sides and duration apart', () => { for (const o of [{ assist: 10 }, { band: 'red' }, { sides: 2 as const }, { counting: 'time' as const }, { implements: 2 }]) expect(T.comparableKey(R(o))).not.toBe(T.comparableKey(R({}))); const l = T.comparables(past, T.comparableKey(past[0]!)); expect(T.pickPast(l, 'best', { seconds: 40, tolerance: 5 })!.session).toBe('b'); });
  it('volume leaves holds, carries and jumps out', () => { expect(T.totals([R({ value: 10, load: 16, implements: 2, sides: 2 }), R({ counting: 'time', value: 30, load: 24 }), R({ counting: 'jumps', value: 50 })])).toEqual({ volume: 640, reps: 20, hold: 30, jumps: 50, distance: 0 }); });
});
describe('player clock', () => {
  it('survives pause, lock and reload', () => { let c: T.Clock = { startedAt: 1000, pausedAt: null, pausedMs: 0 }; expect(T.elapsedMs(c, 61000)).toBe(60000); c = T.pauseClock(c, 61000); expect(T.elapsedMs(c, 999999)).toBe(60000); c = T.resumeClock(JSON.parse(JSON.stringify(c)), 100000); expect(T.elapsedMs(c, 110000)).toBe(70000); expect(T.pauseClock(T.pauseClock(c, 5), 9).pausedAt).toBe(5); });
  it('builds interval and EMOM timelines', () => { const t = T.timeline('intervals', 2, 2, 40, 20, 0); expect(t.at(-1)).toMatchObject({ kind: 'work', round: 1, step: 1, to: 220 }); expect(T.slotAt(t, 45)?.kind).toBe('rest'); expect(T.slotAt(t, 220)).toBeNull(); expect(T.timeline('emom', 10, 1, 0, 0, 0).at(-1)!.to).toBe(600); });
});
describe('discipline score', () => {
  const p = (v: (number | null | undefined)[]) => v.map((value, k) => ({ key: String(k), weight: 25, value }));
  it('3 of 4 equal parts score 75', () => expect(S.discipline(p([1, 1, 1, 0]))).toMatchObject({ score: 75, coverage: 1 }));
  it('no observations is unavailable, unknown is not a miss, inapplicable is left out', () => { expect(S.discipline(p([null, null, null, null])).score).toBeNull(); expect(S.discipline(p([1, null, 1, 0]))).toMatchObject({ score: 67, coverage: 0.75 }); expect(S.discipline(p([1, undefined, 1, 0]))).toMatchObject({ score: 67, coverage: 1 }); });
});
describe('future me', () => {
  const pts = (n: number, step = 1, f = (k: number) => 90 - k * 0.1 + (k % 2 ? 0.2 : -0.2)) => Array.from({ length: n }, (_, k) => ({ day: addDays(D0, k * step), value: f(k * step) }));
  it('is suppressed for short spans and few observations', () => { expect(S.forecast(pts(7), addDays(D0, 7))).toMatchObject({ ok: false, n: 7, span: 7 }); expect(S.forecast(pts(6, 3), addDays(D0, 16)).ok).toBe(false); expect(S.forecast(Array(20).fill({ day: D0, value: 90 }), D0).ok).toBe(false); });
  it('projects 7 and 30 days with a widening range, and recomputes after a correction', () => { const today = addDays(D0, 19), a = S.forecast(pts(20), today); if (!a.ok) throw Error('x'); expect(a.perWeek).toBeCloseTo(-0.7, 1); expect(a.at.map((x) => x.days)).toEqual([7, 30]); expect(a.at[1]!.high - a.at[1]!.low).toBeGreaterThan(a.at[0]!.high - a.at[0]!.low); const fixed = pts(20); fixed[19]!.value = 80; const b = S.forecast(fixed, today); if (!b.ok) throw Error('x'); expect(b.at[0]!.mid).toBeLessThan(a.at[0]!.mid); });
});
describe('daily experiment', () => {
  const e = { start: D0, baselineDays: 7, trialDays: 7, minN: 5, better: 'down' as const }, log = (k: number, value: number, applied: boolean) => ({ day: addDays(D0, k), value, applied });
  it('says nothing with too few samples', () => { const r = S.experimentResult([log(0, 20, false), log(8, 5, true)], e, addDays(D0, 13)); expect(r).toMatchObject({ enough: false, difference: null, favourable: null, nBase: 1, nTrial: 1, missing: 12 }); });
  it('reports difference and samples', () => { const r = S.experimentResult([...Array.from({ length: 7 }, (_, k) => log(k, 20, false)), ...Array.from({ length: 5 }, (_, k) => log(7 + k, 12, true))], e, addDays(D0, 13)); expect(r).toMatchObject({ enough: true, difference: -8, favourable: true, missing: 2 }); });
});
test('association needs a sample and gives its range', () => { const a = Array.from({ length: 12 }, (_, k) => ({ day: addDays(D0, k), value: k })), b = a.map((x) => ({ ...x, value: x.value * 2 + (x.value % 3) })); expect(S.association(a.slice(0, 5), b)).toMatchObject({ ok: false, n: 5 }); const r = S.association(a, b); expect(r).toMatchObject({ ok: true, n: 12, clear: true }); expect(S.association(a, b, 1)).toMatchObject({ n: 11 }); });

describe('sleep', () => {
  const t0 = Date.parse('2027-01-03T20:00:00Z'), h = (x: number) => t0 + x * 36e5, seg = (a: number, b: number, stage: SleepSeg['stage'], source = 'Watch'): SleepSeg => ({ from: h(a), to: h(b), stage, source });
  it('counts overlapping sources once and prefers the detailed one', () => { const [n, ...rest] = buildSleeps([seg(0, 7, 'asleep', 'Phone'), seg(0, 2, 'light'), seg(2, 3, 'deep'), seg(3, 3.5, 'awake'), seg(3.5, 7, 'rem')], TZ); expect(rest).toEqual([]); expect(n).toMatchObject({ day: '2027-01-04', asleep: 390, awakenings: 1, awake: 30, nap: false }); expect(facts(n!)).toMatchObject({ deep: 60, light: 120, rem: 210, longest: 210, efficiency: 93, staged: true }); });
  it('one plain block means unknown awakenings, not zero', () => { const [n] = buildSleeps([seg(0, 7, 'asleep')], TZ); expect(n).toMatchObject({ awakenings: null, awake: null }); expect(facts(n!)).toMatchObject({ deep: null, longest: null }); });
  it('marks naps and is stable when the same data comes twice', () => { const s = [seg(0, 7, 'light'), seg(14, 15, 'light')], a = buildSleeps(s, TZ); expect(a.map((x) => x.nap)).toEqual([false, true]); expect(buildSleeps([...s, ...s], TZ).map((x) => x.asleep)).toEqual(a.map((x) => x.asleep)); });
});
describe('imports', () => {
  const xml = `<HealthData><Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Scale &amp; Co" unit="lb" startDate="2027-01-03 07:00:00 +0300" endDate="2027-01-03 07:00:00 +0300" value="200"/><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" unit="count" startDate="2027-01-03 23:30:00 +0300" endDate="2027-01-03 23:40:00 +0300" value="500"/><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" unit="count" startDate="2027-01-03 10:00:00 +0300" endDate="2027-01-03 10:10:00 +0300" value="700"/><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Watch" unit="count" startDate="2027-01-03 10:00:00 +0300" endDate="2027-01-03 10:10:00 +0300" value="1300"/><Record type="HKQuantityTypeIdentifierOxygenSaturation" sourceName="Watch" unit="%" startDate="2027-01-03 10:00:00 +0300" endDate="2027-01-03 10:10:00 +0300" value="0.97"/><Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2027-01-02 23:00:00 +0300" endDate="2027-01-03 06:00:00 +0300" value="HKCategoryValueSleepAnalysisAsleepCore"/><Workout workoutActivityType="HKWorkoutActivityTypeRunning" startDate="2027-01-03 09:00:00 +0300" endDate="2027-01-03 10:00:00 +0300"></Workout><Workout workoutActivityType="HKWorkoutActivityTypeRunning" startDate="2027-01-03 09:30:00 +0300" endDate="2027-01-03 10:10:00 +0300"/><Record type="HKQuantityTypeIdentifierBodyMass" sourceName="x" unit="stone" startDate="2027-01-03 07:00:00 +0300" value="14"/></HealthData>`;
  const check = (p: Awaited<ReturnType<typeof readAppleHealth>>) => { const g = (m: string, s?: string) => p.rows.find((r) => r.metric === m && (!s || r.source === s))?.value; expect(g('weight')).toBe(90.72); expect(p.rows.find((r) => r.metric === 'weight')!.source).toBe('Scale & Co'); expect(g('steps', 'Phone')).toBe(1200); expect(g('steps', 'Watch')).toBe(1300); expect(g('spo2')).toBe(97); expect(g('workout_min')).toBe(70); expect(p.segs).toHaveLength(1); expect(p.skipped).toBe(1); };
  it('Apple Health XML in any chunk size', () => { for (const n of [1, 7, 100, 1e6]) { const a = new AppleHealth(TZ); for (let k = 0; k < xml.length; k += n) a.push(xml.slice(k, k + n)); check(a.done()); } });
  it('Apple Health zip', async () => { check(await readAppleHealth(new Blob([zipSync({ 'apple_health_export/export.xml': strToU8(xml) }) as Uint8Array<ArrayBuffer>]), TZ)); await expect(readAppleHealth(new Blob([zipSync({ 'a.txt': strToU8('x') }) as Uint8Array<ArrayBuffer>]), TZ)).rejects.toThrow('no-export-xml'); });
  it('CSV wide, long, quoted and wrong', () => { expect(parseCSV('a,"b,""c"""\r\n1,2\n')).toEqual([['a', 'b,"c"'], ['1', '2']]); const w = fromTable(parseCSV('date,weight (lb),waist\n2027-01-03,200,100\n2027-13-01,1,2\n2027-01-04,abc,99'), 'f'); expect(w.rows).toHaveLength(3); expect(w.rows[0]!.value).toBe(90.72); expect(w.skipped).toBe(3); expect(fromTable(parseCSV('date,metric,value,unit\n2027-01-03,weight,90,kg'), 'f').rows).toHaveLength(1); expect(fromTable(parseCSV('x,y\n1,2'), 'f').errors).toEqual(['date']); expect(fromJSON('[{"day":"2027-01-03","metric":"weight","value":90}]', 'f').rows).toHaveLength(1); expect(fromJSON('{', 'f').errors).toEqual(['json']); });
  it('one source per metric and day; CSV output cannot run formulas', () => { const r = resolve([{ day: D0, metric: 'steps', value: 5, source: 'a' }, { day: D0, metric: 'steps', value: 9, source: 'b' }, { day: D0, metric: 'weight', value: 90, source: 'b' }, { day: D0, metric: 'weight', value: 91, source: 'manual' }]); expect(r.map((x) => x.value).sort()).toEqual([9, 91]); expect(toCSV([['=1+1', -3, 'a,b']])).toBe('\uFEFF\'=1+1,-3,"a,b"'); });
});
describe('library and plan', () => {
  it('matches the source counts, with credit and unique ids', () => { expect(COUNTS).toMatchObject({ kettlebell: 38, rope: 1, bar: 17 }); expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length); expect(new Set(LIBRARY.map((e) => e.slug)).size).toBe(LIBRARY.length); expect(JSON.stringify(LIBRARY)).not.toMatch(/previews\.movekit/); });
  it('searches Arabic and English aliases', () => { expect(search({ q: 'ارجحة' }).length).toBeGreaterThan(0); expect(search({ q: 'Skipping rope' }).map((e) => e.slug)).toContain('jump-rope'); expect(search({ q: 'pullup', skill: 'bar' }).length).toBeGreaterThan(0); });
  it('every template and tree step exists', () => { for (const t of TEMPLATES) for (const s of t.steps) expect(ex(s.ex), s.ex).toBeTruthy(); for (const n of Object.values(TREE).flat()) expect(ex(n.ex), n.ex).toBeTruthy(); });
  it('plans training days only, rotates skills and respects restrictions', () => { const s = defaults(D0); expect(planFor(s, D0)!.id).toBe('kb-0'); expect(planFor(s, addDays(D0, 1))!.id).toBe('bar-0'); expect(planFor(s, addDays(D0, 5))).toBeNull(); const r = { ...s, restrictions: ['jump', 'hang', 'overhead'] }; for (const d of range(D0, addDays(D0, 6))) for (const st of planFor(r, d)?.steps ?? []) expect(['rope', 'bar']).not.toContain(ex(st.ex)!.skill === 'support' ? '' : ex(st.ex)!.skill); expect(adapt(TEMPLATES.find((t) => t.id === 'kb-2')!, ['overhead', 'swing']).steps.map((x) => x.ex)).not.toContain('kettlebell-clean-and-press'); });
  it('strict pull-ups ignore assisted ones', () => { const n = TREE.bar.find((x) => x.id === 'b7')!; expect(nodeBest(n, [R({ ex: 'pull-ups', value: 8, assist: 20 }), R({ ex: 'pull-ups', value: 2 })])).toBe(2); });
});
describe('reminders', () => {
  const s = defaults(D0), now = at(D0, '09:05', TZ), o = { done: new Set<string>(), fired: new Set<string>(), snoozed: {}, training: true, clock: '09:05' };
  it('fires once, stops when done, respects quiet hours, snooze and rest days', () => { expect(due(s, D0, now, o).map((x) => x.key)).toEqual(['photo', 'prep', 'workout']); expect(due(s, D0, now, { ...o, done: new Set(['photo']), fired: new Set([`${D0}:prep`]) }).map((x) => x.key)).toEqual(['workout']); expect(due(s, D0, now, { ...o, clock: '23:00' })).toEqual([]); expect(due(s, D0, now, { ...o, snoozed: { [`${D0}:workout`]: now + 6e5 } }).map((x) => x.key)).not.toContain('workout'); expect(due(s, D0, now, { ...o, training: false }).map((x) => x.key)).toEqual(['photo']); });
  it('calendar file: stable ids, training weekdays, folded lines', () => { const c = ics({ ...s, dailyKb: false }, '2027-01-01', '2027-05-02', 'https://x.y'); expect(ics(s, '2027-01-01', '2027-05-02', 'https://x.y')).not.toContain('BYDAY'); expect(c).toContain('UID:r120-workout@r120'); expect(c).toContain('BYDAY=SU,MO,TU,WE,TH'); expect(c).toContain('DTSTART:20270103T060000Z'); for (const l of c.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75); });
});
describe('coach', () => {
  const m = (metric: string, k: number, value: number) => ({ id: '', createdAt: 0, updatedAt: 0, day: addDays(D0, k), metric, value, unit: '', source: 'manual', estimate: false, note: '' });
  const d: Data = { today: addDays(D0, 20), start: D0, sleeps: [], content: [], rounds: [R({ ex: 'rope-basic-bounce', counting: 'jumps', value: 40, best: 22, day: D0 }), R({ ex: 'rope-basic-bounce', counting: 'jumps', value: 60, best: 51, day: addDays(D0, 10) }), R({ ex: 'pull-ups', value: 3, load: 0 }), R({ ex: 'pull-ups', value: 9, assist: 20, load: 0 })], measures: [0, 5, 10, 15, 20].flatMap((k) => [m('weight', k, 90 + (k % 2) * 0.1), m('waist', k, 100 - k * 0.1)]) };
  it('answers the four test questions from records', () => { expect(ask('هل تحسّن الحبل عندي؟', d, 30).text).toContain('من 22 لـ 51'); expect(ask('كم باقي لعشر عقلات؟', d, 30).text).toContain('باقيلك 7'); expect(ask('ليش الوزن ثابت والخصر عم ينزل؟', d, 30).text).toContain('الخصر عم ينزل'); expect(ask('أي فيديو جاهز؟', d, 30).text).toContain('ما في فيديو'); });
  it('admits gaps', () => { const a = ask('How is my sleep?', d, 30, false); expect(a.topic).toBe('sleep'); expect(a.gaps).toHaveLength(1); expect(ask('شو الطقس', d, 30).topic).toBe('unknown'); });
});
test('levels rise and never overlap', () => { expect(levelOf(0)).toEqual({ level: 1, from: 0, to: 500 }); expect(levelOf(499).level).toBe(1); expect(levelOf(500).level).toBe(2); expect(levelOf(1500).level).toBe(3); });
