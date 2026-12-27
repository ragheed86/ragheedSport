import { describe, expect, it } from 'vitest';
import { ex } from '@/lib/library';
import { bodyAt, MOVES, seen, type MoveKey, type V3 } from '@/lib/moves';
import { Coach, DRILLS, J, type Joint, type Lm } from '@/lib/pose';
const KS = Object.keys(MOVES) as MoveKey[], far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const film = (k: MoveKey, reps = 5, change: (p: Record<Joint, { x: number; y: number }>, t: number) => void = () => {}) => { const m = MOVES[k], c = new Coach(m.drill); let t = 1; for (let i = 0; i < (reps * m.ms) / 40 + 4; i++, t += 40) { const f = (t % m.ms) / m.ms, p = seen(k, f, DRILLS[m.drill].view), lm: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.9 })); change(p, f); for (const j of Object.keys(J) as Joint[]) lm[J[j]] = { ...p[j], visibility: 0.9 }; c.update(lm, t); } return c; };
describe('the 3D athlete', () => {
  it.each(KS)('%s: bones keep their length, feet stay above the floor, and it loops without a jump', (k) => {
    let last = bodyAt(k, 0.995); for (let i = 0; i <= 200; i++) { const b = bodyAt(k, i / 200), { j } = b; for (const s of ['L', 'R'] as const) { expect(far(j[`hip${s}`], j[`kn${s}`])).toBeCloseTo(0.43, 2); expect(far(j[`kn${s}`], j[`an${s}`])).toBeCloseTo(0.43, 2); expect(far(j[`sh${s}`], j[`el${s}`])).toBeCloseTo(0.29, 2); expect(far(j[`el${s}`], j[`wr${s}`])).toBeCloseTo(0.26, 2); expect(j[`toe${s}`][1]).toBeGreaterThan(-0.001); expect(j[`kn${s}`][1]).toBeGreaterThan(0.04); }
      for (const n of Object.keys(j) as (keyof typeof j)[]) expect(far(j[n], last.j[n]), `${n} at ${i / 200}`).toBeLessThan(0.12); expect(b.bell.at.every(Number.isFinite)).toBe(true); last = b; } });
  it.each(KS)('%s: the coach counts the demonstration as clean, so both teach the same thing', (k) => { const c = film(k), n = k === 'lunge' ? 10 : 5; expect(c.counts).toEqual({}); expect(c.reps).toBeGreaterThanOrEqual(n - 1); expect(c.reps).toBeLessThanOrEqual(n + 1); expect(c.clean).toBe(c.reps); });
  it.each(KS)('%s is in the library', (k) => { expect(ex(MOVES[k].ex)).toBeTruthy(); expect(MOVES[k].cues).toHaveLength(3); });
});
describe('new corrections', () => {
  const lift = (p: Record<Joint, { x: number; y: number }>, js: string[], dx: number, dy: number) => { for (const s of ['L', 'R']) for (const j of js) { p[`${j}${s}` as Joint].x += dx; p[`${j}${s}` as Joint].y += dy; } };
  it('row: standing up', () => { const c = new Coach('row'); for (let i = 0; i < 120; i++) { const p = seen('curl', (i * 40 % 2800) / 2800, 'side'), lm: Lm[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.9 })); for (const j of Object.keys(J) as Joint[]) lm[J[j]] = { ...p[j], visibility: 0.9 }; c.update(lm, 1 + i * 40); } expect(c.counts.rise).toBeGreaterThan(0); expect(c.reps).toBe(0); });
  it('row: a short pull', () => { const c = film('row', 5, (p, t) => { if (t > 0.17 && t < 0.78) Object.assign(p, seen('row', 0.17, 'side')); }); expect(c.counts.pull).toBeGreaterThan(0); expect(c.reps).toBe(0); });
  it('curl: leaning back', () => { expect(film('curl', 3, (p) => lift(p, ['sh', 'el', 'wr'], -90, 0)).counts.back).toBeGreaterThan(0); });
  it('lunge: too shallow', () => { const c = film('lunge', 3, (p, t) => { const h = t % 0.5; if (h > 0.07 && h < 0.39) Object.assign(p, seen('lunge', t < 0.5 ? 0.07 : 0.57, 'side')); }); expect(c.counts.split).toBeGreaterThan(0); });
  it('deadlift: stopping short', () => { expect(film('deadlift', 4, (p, t) => { if (t > 0.18 && t < 0.79) Object.assign(p, seen('deadlift', 0.18, 'side')); }).counts.shallow).toBeGreaterThan(0); });
});
