import { beforeEach, describe, expect, it, vi } from 'vitest';
import { at, addDays } from '@/lib/dates';
import { db, defaults, stamp } from '@/lib/db';
import { APPLE, healthLog, pendingWrites, sendFile, syncHealth, toRows } from '@/lib/native';
import { lineFor, REMINDERS, rings } from '@/lib/remind';
const TZ = 'Asia/Riyadh', DAY = '2026-01-10', S = (o = {}) => ({ ...defaults('2026-01-01'), ...o });
const min = (n: number) => at(DAY, '00:00', TZ) + n * 6e4;
let calls: { m: string; o: Record<string, unknown> }[] = [], sleep: object[] = [], fail = false;
beforeEach(async () => {
  await db.delete(); await db.open(); localStorage.clear(); calls = []; fail = false; vi.useFakeTimers({ toFake: ['Date'], now: at(DAY, '12:00', TZ) });
  sleep = [{ from: min(-60), to: min(180), stage: 'light', source: 'Google Health' }, { from: min(180), to: min(190), stage: 'awake', source: 'Google Health' }, { from: min(190), to: min(400), stage: 'deep', source: 'Google Health' }];
  (globalThis as { Capacitor?: unknown }).Capacitor = { nativePromise: async (_p: string, m: string, o: Record<string, unknown>) => { calls.push({ m, o }); if (fail) throw Error('x'); return m === 'healthRead' ? { rows: [{ day: DAY, metric: 'steps', value: 9100, unit: '' }, { day: DAY, metric: 'spo2', value: 97.2, unit: '%' }, { day: DAY, metric: 'weight', value: 9999, unit: 'kg' }], sleep, failed: [] } : m === 'healthWrite' ? { saved: (o.workouts as []).length + (o.weights as []).length } : {}; } };
});
describe('Apple Health sync', () => {
  it('stores readings and the night with its awakening, and running it twice adds nothing', async () => {
    const a = await syncHealth(S()); expect(a).toMatchObject({ ok: true, rows: 2, nights: 1, found: { steps: 1, spo2: 1, sleep: 1 } }); expect((await db.sleeps.toArray())[0]).toMatchObject({ day: DAY, asleep: 450, awakenings: 1, awake: 10, source: 'Google Health' });
    expect((await syncHealth(S())).rows).toBe(0); expect(await db.sleeps.count()).toBe(1); expect(await db.measures.count()).toBe(2); expect((await db.measures.toArray()).every((x) => x.source === APPLE)).toBe(true);
    expect(calls.filter((x) => x.m === 'healthRead').map((x) => Math.round((Number(x.o.to) - Number(x.o.from)) / 864e5))).toEqual([70, 14]);
  });
  it('a corrected night replaces the old one', async () => { await syncHealth(S()); sleep = [{ from: min(0), to: min(300), stage: 'light', source: 'Google Health' }]; await syncHealth(S()); expect((await db.sleeps.toArray()).map((x) => x.asleep)).toEqual([300]); });
  it('a failed try is reported as failed', async () => { fail = true; expect((await syncHealth(S())).ok).toBe(false); expect(healthLog()?.ok).toBe(false); expect(await db.measures.count()).toBe(0); });
  it('drops values that cannot be real or are unknown', () => expect(toRows([{ day: DAY, metric: 'nope', value: 1, unit: '' }, { day: DAY, metric: 'hr', value: 900, unit: 'bpm' }])).toEqual([]));
});
describe('writing to Apple Health', () => {
  it('sends only finished workouts and typed weights from after the switch', async () => {
    const t = Date.now(), base = { day: DAY, template: null, name: 'x', mode: 'sets' as const, paused: 0, rpe: null, note: '', type: 'main' as const }, old = { ...stamp(), createdAt: t - 9e8, updatedAt: t - 9e8 }, now = stamp();
    await db.sessions.bulkAdd([{ ...old, ...base, start: t - 9e8, end: t - 8e8, done: true }, { ...now, ...base, start: t - 18e5, end: t, done: true }, { ...stamp(), ...base, start: t, end: null, done: false }]); await db.rounds.add({ ...stamp(), session: now.id, day: DAY, ex: 'jump-rope', index: 0, counting: 'jumps', value: 50, load: 0, implements: 1, assist: 0, band: '', sides: 1, seconds: 30, rpe: null, quality: null, elapsed: 0, note: '' });
    await db.measures.bulkAdd([{ ...stamp(), day: DAY, metric: 'weight', value: 80, unit: 'kg', source: 'manual', estimate: false, note: '' }, { ...stamp(), day: DAY, metric: 'weight', value: 81, unit: 'kg', source: APPLE, estimate: false, note: '' }]);
    const p = await pendingWrites(0, t - 1000, TZ); expect(p.workouts).toMatchObject([{ id: now.id, kind: 'rope' }]); expect(p.weights.map((x) => x.value)).toEqual([80]);
    expect((await syncHealth(S({ consent: { health: 1, healthWrite: t - 1000 } }))).wrote).toBe(2); vi.setSystemTime(t + 1000); expect((await syncHealth(S({ consent: { health: 1, healthWrite: t - 1000 } }))).wrote).toBe(0);
  });
});
describe('ringing reminders', () => {
  const days = [0, 1, 2].map((n) => ({ day: addDays(DAY, n), training: n === 1, off: n === 2 })), s = S({ reminders: { photo: { on: true, time: '07:00' }, workout: { on: true, time: '09:00' }, prep: { on: false, time: '08:30' }, review: { on: true, time: '20:30' }, bed: { on: true, time: '23:00' } } });
  it('skips past, finished, rest-day and paused ones, moves quiet ones to the end of quiet hours', () => { const r = rings(s, days, Date.now(), new Set([`${DAY}.review`])); expect(r.map((x) => [x.key, x.day, x.at])).toEqual([['photo', '2026-01-11', at('2026-01-11', '07:30', TZ)], ['workout', '2026-01-11', at('2026-01-11', '09:00', TZ)], ['review', '2026-01-11', at('2026-01-11', '20:30', TZ)]]); });
  it('gives every reminder a line, in both languages, that changes by the day and holds no digits', () => { for (const { key } of REMINDERS) for (const ar of [true, false]) { const l = [0, 1, 2].map((n) => lineFor(key, addDays(DAY, n), ar)); expect(new Set(l).size).toBe(3); for (const x of l) expect(x).not.toMatch(/\d/); } });
});
describe('files', () => { it('are handed over in pieces and in order', async () => { await sendFile(new Blob([new Uint8Array(2_000_000)]), 'a.mp4'); const w = calls.filter((x) => x.m === 'fileWrite'); expect(w.map((x) => x.o.first)).toEqual([true, false, false]); expect(w.reduce((n, x) => n + atob(String(x.o.data)).length, 0)).toBe(2_000_000); }); });
