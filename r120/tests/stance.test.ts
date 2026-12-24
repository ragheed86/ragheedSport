import { describe, expect, it } from 'vitest';
import { Coach, DRILLS, J, type DrillKey, type Joint } from '@/lib/pose';
import { facing, isSide, offBy, stance } from '@/lib/stance';
const W = 1080, H = 1920, KS = Object.keys(DRILLS) as DrillKey[];
type Pt = { x: number; y: number }; type Pts = Record<Joint, Pt>;
const person = (k: DrillKey, o: { size?: number; dx?: number; dy?: number; flip?: boolean } = {}): Pts => { const { fig } = stance(k, W, H, o.flip), m = H * 0.5, s = o.size ?? 1; return Object.fromEntries((Object.keys(J) as Joint[]).map((j) => { const [x, y] = j === 'nose' ? fig.head : fig[j]; return [j, { x: W / 2 + (x - W / 2) * s + (o.dx ?? 0) * W, y: m + (y - m) * s + (o.dy ?? 0) * H }]; })) as Pts; };
describe('the shadow', () => {
  it.each(KS)('%s fits an upright and a sideways picture', (k) => { for (const [w, h] of [[W, H], [H, W], [480, 640]] as const) for (const [x, y] of Object.values(stance(k, w, h).fig)) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(w); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(h); } });
  it.each(KS)('%s: standing in it is a match, facing either way', (k) => { expect(offBy(k, person(k), 'L', W, H)).toBeNull(); expect(offBy(k, person(k, { flip: true }), 'L', W, H)).toBeNull(); });
  it.each(KS)('%s: says what to change', (k) => { expect(offBy(k, person(k, { size: 0.5 }), 'L', W, H)).toBe('closer'); expect(offBy(k, person(k, { size: 1.6 }), 'L', W, H)).toBe('back'); expect(offBy(k, person(k, { dx: 0.3 }), 'L', W, H)).toBe('middle'); });
  it('wants the right side to the camera', () => { expect(offBy('squat', person('rope'), 'L', W, H)).toBe('turn'); expect(offBy('rope', person('squat'), 'L', W, H)).toBe('turn'); });
  it('wants the start of the movement', () => { expect(offBy('pullup', person('rope'), 'L', W, H)).toBe('arms'); const p = person('press'); p.wrL.y = p.hipL.y; p.elL.y = (p.shL.y + p.hipL.y) / 2; expect(offBy('press', p, 'L', W, H)).toBe('arms'); const q = person('squat'); q.knL.x += 260; expect(offBy('squat', q, 'L', W, H)).toBe('tall'); });
  it('sees which way a person faces', () => { const lm = (flip: boolean) => { const p = person('squat', { flip }), a = Array.from({ length: 33 }, () => ({ x: 0, y: 0 })); for (const j of Object.keys(J) as Joint[]) a[J[j]] = p[j]; return a; }; expect(facing(lm(false))).toBe(1); expect(facing(lm(true))).toBe(-1); expect(isSide('swing')).toBe(true); });
  it('is a start the coach itself accepts: no reps while standing in it', () => { for (const k of KS) { const c = new Coach(k), p = person(k), lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0.9 })); for (const j of Object.keys(J) as Joint[]) lm[J[j]] = { ...p[j], visibility: 0.9 }; for (let i = 0; i < 60; i++) c.update(lm, 1 + i * 40); expect(c.reps, k).toBe(0); expect(c.counts, k).toEqual({}); } });
});
