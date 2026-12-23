import { describe, expect, it, test } from 'vitest';
// Synthetic athlete from version 1. These prove the logic, not accuracy on real people: see AI_CAMERA.md.
// @ts-expect-error plain JS helper
import { joints, MOVES } from './figure.mjs';
import { Coach, Feedback, J, ghostTime, pack, unpack, viewpoint, type DrillKey, type Lm } from '@/lib/pose';
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
const lm = (j: Record<string, [number, number]>, flip = false, vis = 0.9): Lm[] => { const a: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: vis })); for (const [k, i] of Object.entries(J)) { const q = k === 'nose' ? j.head! : j[k]!; a[i] = { x: (flip ? 100 - q[0] : q[0]) * 7 + rnd() * 3, y: q[1] * 7 + rnd() * 3, visibility: vis }; } return a; };
type O = { reps?: number; over?: unknown; amp?: number; flip?: boolean; ms?: number };
function run(kind: DrillKey, { reps = 5, over, amp = 1, flip, ms }: O = {}) { const c = new Coach(kind), T = ms ?? (MOVES[kind].ms as number); let t = 1; for (let i = 0; i < (reps * T) / 40 + 3; i++, t += 40) { const f = (t % T) / T, q = kind === 'rope' ? Math.max(0, Math.sin(f * 2 * Math.PI)) : (1 - Math.cos(f * 2 * Math.PI)) / 2; c.update(lm(joints(kind, q * amp, over), flip), t); } return c; }
describe('clean reps', () => { for (const flip of [false, true]) for (const k of ['squat', 'pullup', 'hinge', 'swing', 'press'] as const) it(`${k} ${flip ? 'left' : 'right'}`, () => { const c = run(k, { flip, ...(k === 'pullup' && { ms: 3200 }) }); expect(c.counts).toEqual({}); expect(c.reps).toBeGreaterThanOrEqual(4); expect(c.reps).toBeLessThanOrEqual(6); expect(c.clean).toBe(c.reps); }); });
test('jumps are counted within 10%', () => { const c = run('rope', { reps: 20 }); expect(c.counts).toEqual({}); expect(Math.abs(c.reps - 20)).toBeLessThanOrEqual(2); });
test('hang time', () => expect(run('hang', { reps: 3 }).held).toBeGreaterThan(9000));
describe('deviations', () => {
  const bad = (n: string, k: DrillKey, o: O, f: string) => it(n, () => expect((run(k, o).counts as Record<string, number>)[f] ?? 0).toBeGreaterThan(0));
  bad('half squat', 'squat', { amp: 0.35 }, 'depth'); bad('folded squat', 'squat', { over: (_: unknown, t: number) => ({ lean: 4 + t * 62 }) }, 'lean'); bad('low pull-up', 'pullup', { over: (p: { sy: number }) => ({ sy: Math.max(p.sy, 24) }) }, 'chin'); bad('swinging pull-up', 'pullup', { over: () => ({ hx: 12 }) }, 'sway'); bad('dropping out of the top', 'pullup', { ms: 500 }, 'drop');
  bad('high jumps', 'rope', { ms: 900, over: (_: unknown, t: number) => ({ sy: 34 - t * 14, wy: 55 - t * 14, ay: 93 - t * 14 }) }, 'jump'); bad('wide arms', 'rope', { over: { wx: 32, wy: 42 } }, 'wide'); bad('bent-arm hang', 'hang', { over: { sy: 24, ay: 80 } }, 'straight');
});
test('low confidence gives no judgement and says what is hidden', () => { const c = new Coach('squat'); let o; for (let i = 0; i < 100; i++) o = c.update(lm(joints('squat', (1 - Math.cos(i / 6)) / 2), false, 0.3), 1 + i * 40); expect(o).toMatchObject({ visible: false, reason: 'joints', faults: [] }); expect(o!.missing).toContain('kn'); expect(c.reps).toBe(0); });
test('nobody and standing still are not reps', () => { const c = new Coach('squat'); for (let i = 0; i < 50; i++) c.update([], i * 40); expect(c.reps).toBe(0); for (const k of ['squat', 'pullup', 'rope', 'hinge'] as const) { const s = new Coach(k); for (let i = 0; i < 200; i++) s.update(lm(joints(k, 0)), 1 + i * 40); expect(s.reps, k).toBe(0); } });
test('one correction at a time, with a cooldown', () => { const f = new Feedback(); expect(f.pick(['even', 'sway'], 0)).toBe('sway'); expect(f.pick(['even'], 1000)).toBeNull(); expect(f.pick(['sway', 'even'], 3000)).toBe('even'); expect(f.pick(['sway'], 5600)).toBeNull(); expect(f.pick(['sway'], 6100)).toBe('sway'); });
describe('ghost', () => {
  const pts = (k: DrillKey, q: number, sx = 1) => { const c = new Coach(k); const l = lm(joints(k, q)).map((p) => ({ ...p, x: p.x * sx })); c.update(l, 1); return pack(c.update(l, 41).points!, 700, 700); };
  it('round-trips a pose', () => { const a = pts('squat', 0), p = unpack(a, 700, 700); expect(Math.abs(p.shL.x - (unpack(a, 1000, 1000).shL.x * 0.7))).toBeLessThan(1); });
  it('refuses a comparison from another viewpoint', () => { const front = pts('rope', 0), side = pts('squat', 0); expect(viewpoint(front, front, 1, 1).ok).toBe(true); expect(viewpoint(front, side, 1, 1).ok).toBe(false); expect(viewpoint(front, front.map((v) => v / 2), 1, 1)).toEqual({ ok: false, why: 'distance' }); });
  it('lines up on reps, speed and the end of the ghost', () => { expect(ghostTime(1000, [], [900])).toBe(1000); expect(ghostTime(5000, [2000, 4500], [1500, 3900])).toBe(4400); expect(ghostTime(5000, [4000], [1500], 0.5)).toBe(2000); expect(ghostTime(9000, [1, 2, 3], [1, 2])).toBeNull(); });
});
