import { addDays, diff, type Day } from './dates';
export interface Point { day: Day; value: number }
export const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const sd = (a: number[]) => { const m = mean(a); return m === null || a.length < 2 ? null : Math.sqrt(a.reduce((n, x) => n + (x - m) ** 2, 0) / (a.length - 1)); };
export const sorted = (p: Point[]) => [...p].sort((a, b) => (a.day < b.day ? -1 : 1));
/** Mean of the observations in the last `days` calendar days. Gaps are left as gaps. */
export const trailing = (p: Point[], end: Day, days = 7) => mean(p.filter((x) => x.day <= end && x.day > addDays(end, -days)).map((x) => x.value));
export function fit(p: Point[]) {
  if (p.length < 2) return null;
  const s = sorted(p), x0 = s[0]!.day, xs = s.map((q) => diff(x0, q.day)), ys = s.map((q) => q.value), n = xs.length, mx = mean(xs)!, my = mean(ys)!;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0); if (!sxx) return null;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i]! - my), 0) / sxx, icept = my - slope * mx;
  const se = n > 2 ? Math.sqrt(xs.reduce((a, x, i) => a + (ys[i]! - icept - slope * x) ** 2, 0) / (n - 2)) : null;
  return { x0, slope, icept, se, n, mx, sxx, last: s.at(-1)!.day };
}
// two-sided 80% Student t values by degrees of freedom
const T80 = [3.08, 1.89, 1.64, 1.53, 1.48, 1.44, 1.41, 1.4, 1.38, 1.37, 1.36, 1.36, 1.35, 1.35, 1.34];
const t80 = (df: number) => (df < 1 ? Infinity : T80[df - 1] ?? 1.31);
export type Forecast = { ok: false; n: number; span: number; needDays: number; needObs: number } | { ok: true; n: number; span: number; updated: Day; perWeek: number; at: { days: number; day: Day; mid: number; low: number; high: number }[] };
/** Future Me: straight-line trend of recent real values with an 80% range. Too little data gives no forecast at all. */
export function forecast(points: Point[], today: Day, min = { days: 14, obs: 7 }, horizons = [7, 30], window = 42): Forecast {
  const p = sorted(points.filter((x) => x.day <= today && x.day > addDays(today, -window) && Number.isFinite(x.value)));
  const span = p.length ? diff(p[0]!.day, p.at(-1)!.day) + 1 : 0, n = new Set(p.map((x) => x.day)).size, f = fit(p);
  if (!f || f.se === null || span < min.days || n < min.obs) return { ok: false, n, span, needDays: min.days, needObs: min.obs };
  return { ok: true, n, span, updated: f.last, perWeek: f.slope * 7, at: horizons.map((h) => {
    const day = addDays(today, h), x = diff(f.x0, day), mid = f.icept + f.slope * x, half = t80(f.n - 2) * f.se! * Math.sqrt(1 + 1 / f.n + (x - f.mx) ** 2 / f.sxx);
    return { days: h, day, mid, low: mid - half, high: mid + half };
  }) };
}
/** Pearson correlation of paired days, optionally b on the day after a. Says nothing about cause. */
export function association(a: Point[], b: Point[], lag = 0, minN = 10) {
  const m = new Map(b.map((x) => [x.day, x.value])), pairs = a.flatMap((x) => { const y = m.get(addDays(x.day, lag)); return y === undefined ? [] : [[x.value, y] as const]; }), n = pairs.length;
  if (n < minN) return { ok: false as const, n, minN, flat: false };
  const mx = mean(pairs.map((p) => p[0]))!, my = mean(pairs.map((p) => p[1]))!, sxy = pairs.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0), sx = Math.sqrt(pairs.reduce((s, p) => s + (p[0] - mx) ** 2, 0)), sy = Math.sqrt(pairs.reduce((s, p) => s + (p[1] - my) ** 2, 0));
  if (!sx || !sy) return { ok: false as const, n, minN, flat: true };
  const r = Math.max(-1, Math.min(1, sxy / (sx * sy))), z = Math.atanh(Math.max(-0.999999, Math.min(0.999999, r))), h = 1.96 / Math.sqrt(n - 3);
  return { ok: true as const, n, r, low: Math.tanh(z - h), high: Math.tanh(z + h), clear: Math.tanh(z - h) > 0 || Math.tanh(z + h) < 0 };
}
export type Part = { key: string; weight: number; /** 0..1, null when nothing was recorded, undefined when it doesn't apply */ value: number | null | undefined };
/** Discipline Score: weighted completion over the known, applicable parts. Unknown is reported as missing coverage, not as a miss. */
export function discipline(parts: Part[]) {
  const app = parts.filter((p) => p.value !== undefined && p.weight > 0), known = app.filter((p) => p.value !== null), all = app.reduce((n, p) => n + p.weight, 0), w = known.reduce((n, p) => n + p.weight, 0);
  return { score: w ? Math.round((known.reduce((n, p) => n + p.weight * Math.min(1, Math.max(0, p.value as number)), 0) / w) * 100) : null, coverage: all ? w / all : 0, parts: app.map((p) => ({ ...p, points: p.value === null || !w ? null : (p.weight * (p.value as number) / w) * 100 })) };
}
/** Daily Experiment: with plan vs without, described only. No result until both sides have enough days. */
export function experimentResult(logs: { day: Day; value: number; applied: boolean }[], e: { start: Day; baselineDays: number; trialDays: number; minN: number; better: 'up' | 'down' }, today: Day) {
  const mid = addDays(e.start, e.baselineDays), end = addDays(mid, e.trialDays - 1), seen = (a: Day, b: Day) => Math.max(0, diff(a, b < today ? b : today) + 1);
  const A = logs.filter((l) => l.day >= e.start && l.day < mid && !l.applied).map((l) => l.value), B = logs.filter((l) => l.day >= mid && l.day <= end && l.applied).map((l) => l.value);
  const missing = Math.max(0, seen(e.start, addDays(mid, -1)) - A.length) + Math.max(0, seen(mid, end) - B.length), enough = A.length >= e.minN && B.length >= e.minN;
  const d = enough ? mean(B)! - mean(A)! : null;
  return { nBase: A.length, nTrial: B.length, missing, enough, base: enough ? mean(A) : null, trial: enough ? mean(B) : null, difference: d, favourable: d === null || d === 0 ? null : (d > 0) === (e.better === 'up'), end, mid };
}
/** Personal baseline readiness: today against the person's own last 28 days. */
export function readiness(parts: { key: string; today: number | null; past: number[]; better: 1 | -1 }[]) {
  const used = parts.flatMap((p) => { const m = mean(p.past), s = sd(p.past); return p.today === null || m === null || s === null || p.past.length < 7 ? [] : [{ key: p.key, today: p.today, base: m, z: Math.max(-2, Math.min(2, ((p.today - m) / (s || Math.abs(m) * 0.05 || 1)) * p.better)) }]; });
  return used.length ? { score: Math.round(50 + (mean(used.map((u) => u.z))! * 50) / 2), used } : null;
}
