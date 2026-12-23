import { Unzip, UnzipInflate } from 'fflate';
import { dayIn, isDay, type Day } from './dates';
import { METRICS, convert, metric, type Metric } from './metrics';
import { union } from './sleep';
import type { SleepSeg, Stage } from './types';

export interface Row { day: Day; metric: string; value: number; unit: string; source: string }
export interface Preview { rows: Row[]; segs: SleepSeg[]; skipped: number; errors: string[] }
const HK = new Map(METRICS.filter((x) => x.hk).map((x) => ['HKQuantityTypeIdentifier' + x.hk, x]));
const STAGE: Record<string, Stage> = { InBed: 'inbed', Awake: 'awake', AsleepCore: 'light', AsleepDeep: 'deep', AsleepREM: 'rem', AsleepUnspecified: 'asleep', Asleep: 'asleep' };
const ent = (s: string) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e]!);
const hkDate = (s = '') => Date.parse(s.replace(/^(\S+) (\S+) ([+-]\d\d)(\d\d)$/, '$1T$2$3:$4'));

/** Reads an Apple Health export piece by piece, so a file of hundreds of MB never sits in memory. */
export class AppleHealth {
  private rest = ''; private sums = new Map<string, { m: Metric; day: Day; source: string; n: number; total: number; last: number; at: number }>(); private work = new Map<string, [number, number][]>();
  segs: SleepSeg[] = []; seen = 0; skipped = 0;
  constructor(private tz: string, private since: Day = '0000-01-01') {}
  push(chunk: string) {
    const s = this.rest + chunk; let i = 0;
    for (;;) {
      const a = s.indexOf('<', i); if (a < 0) { i = s.length; break; }
      const b = s.indexOf('>', a); if (b < 0) { i = a; break; }
      if (s.startsWith('Record ', a + 1)) this.record(s.slice(a, b)); else if (s.startsWith('Workout ', a + 1)) this.workout(s.slice(a, b));
      i = b + 1;
    }
    this.rest = s.slice(i); if (this.rest.length > 5e6) throw Error('format');
  }
  private attrs(tag: string) { const o: Record<string, string> = {}; for (const m of tag.matchAll(/([\w]+)="([^"]*)"/g)) o[m[1]!] = ent(m[2]!); return o; }
  private record(tag: string) {
    const a = this.attrs(tag), from = hkDate(a.startDate), to = hkDate(a.endDate), source = a.sourceName || 'Apple Health'; if (Number.isNaN(from)) { this.skipped++; return; }
    if (a.type === 'HKCategoryTypeIdentifierSleepAnalysis') { const st = STAGE[(a.value ?? '').replace('HKCategoryValueSleepAnalysis', '')]; if (st && to > from && dayIn(to, this.tz) >= this.since) { this.segs.push({ from, to, stage: st, source }); this.seen++; } return; }
    const m = HK.get(a.type ?? ''); if (!m) return;
    const day = dayIn(from, this.tz); if (day < this.since) return;
    const v = convert(m, Number(a.value), a.unit); if (v === null) { this.skipped++; return; }
    this.seen++; const k = `${m.key}|${day}|${source}`, o = this.sums.get(k) ?? { m, day, source, n: 0, total: 0, last: v, at: 0 };
    o.n++; o.total += v; if (from >= o.at) { o.last = v; o.at = from; } this.sums.set(k, o);
  }
  private workout(tag: string) { const a = this.attrs(tag), from = hkDate(a.startDate), to = hkDate(a.endDate); if (!(to > from) || to - from > 864e5) { this.skipped++; return; } const d = dayIn(from, this.tz); if (d < this.since) return; this.work.set(d, [...(this.work.get(d) ?? []), [from, to]]); this.seen++; }
  done(): Preview {
    const rows: Row[] = [...this.sums.values()].map((o) => ({ day: o.day, metric: o.m.key, unit: o.m.unit, source: o.source, value: Math.round((o.m.agg === 'sum' ? o.total : o.m.agg === 'mean' ? o.total / o.n : o.last) * 100) / 100 }));
    // the watch and the phone often log the same workout: overlapping times are joined before counting minutes
    for (const [day, iv] of this.work) rows.push({ day, metric: 'workout_min', unit: 'min', source: 'Apple Health', value: Math.round(union(iv).reduce((n, [a, b]) => n + b - a, 0) / 6e4) });
    return { rows, segs: this.segs, skipped: this.skipped, errors: [] };
  }
}
export async function readAppleHealth(file: Blob & { name?: string }, tz: string, since?: Day, on?: (p: number) => void): Promise<Preview> {
  const h = new AppleHealth(tz, since), dec = new TextDecoder(), zip = (await file.slice(0, 2).text()) === 'PK'; let found = !zip, fail: Error | null = null;
  const uz = new Unzip((f) => { if (!/(^|\/)export\.xml$/i.test(f.name)) return; found = true; f.ondata = (e, d, fin) => { if (e) { fail = e; return; } h.push(dec.decode(d, { stream: !fin })); }; f.start(); }); uz.register(UnzipInflate);
  const size = 1 << 20;
  for (let i = 0; i < file.size; i += size) { const b = new Uint8Array(await file.slice(i, i + size).arrayBuffer()), last = i + size >= file.size; if (zip) uz.push(b, last); else h.push(dec.decode(b, { stream: !last })); if (fail) throw fail; on?.(Math.min(1, (i + size) / file.size)); }
  if (!found) throw Error('no-export-xml');
  return h.done();
}
export function parseCSV(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false; const t = text.replace(/^\uFEFF/, ''), sep = (t.split('\n')[0] ?? '').includes(';') && !(t.split('\n')[0] ?? '').includes(',') ? ';' : ',';
  for (let i = 0; i < t.length; i++) { const c = t[i]!; if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
const day8 = (s: string): Day | null => { const t = s.trim(), m = t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/); const d = m ? `${m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}` : ''; return isDay(d) ? d : null; };
const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace('٫', '.');
export const num = (s: unknown) => { const t = latin(String(s ?? '')).trim(); return /^-?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN; };
/** Accepts either one column per metric (date, weight, waist...) or long rows (date, metric, value, unit). */
export function fromTable(table: string[][], source: string): Preview {
  const head = (table[0] ?? []).map((h) => h.trim().toLowerCase()), errors: string[] = [], rows: Row[] = []; let skipped = 0;
  const di = head.findIndex((h) => ['date', 'day', 'التاريخ', 'اليوم'].includes(h)); if (di < 0) return { rows, segs: [], skipped: table.length, errors: ['date'] };
  const find = (h: string) => { const [n, u] = [h.replace(/\s*[([].*/, '').replace(/ /g, '_'), h.match(/[([]([^)\]]+)[)\]]/)?.[1]]; const m = METRICS.find((x) => x.key === n || x.en.toLowerCase().replace(/ /g, '_') === n || x.ar === n.replace(/_/g, ' ')); return m ? { m, u } : null; };
  const mi = head.indexOf('metric'), vi = head.indexOf('value'), ui = head.indexOf('unit'), si = head.indexOf('source'), cols = head.map((h, i) => (i === di ? null : find(h)));
  const add = (day: Day | null, m: Metric | undefined, raw: string, unit?: string, src?: string) => { if (!raw?.trim()) return; const v = m && day ? convert(m, num(raw), unit) : null; if (v === null || !day || !m) skipped++; else rows.push({ day, metric: m.key, value: v, unit: m.unit, source: src?.trim() || source }); };
  for (const r of table.slice(1)) { const d = day8(r[di] ?? ''); if (mi >= 0 && vi >= 0) add(d, metric((r[mi] ?? '').trim()), r[vi] ?? '', r[ui], r[si]); else cols.forEach((c, i) => c && add(d, c.m, r[i] ?? '', c.u)); }
  if (!rows.length) errors.push('empty'); return { rows, segs: [], skipped, errors };
}
export function fromJSON(text: string, source: string): Preview {
  let j: unknown; try { j = JSON.parse(text); } catch { return { rows: [], segs: [], skipped: 0, errors: ['json'] }; }
  const list = Array.isArray(j) ? j : Array.isArray((j as { measures?: unknown })?.measures) ? (j as { measures: unknown[] }).measures : null; if (!list) return { rows: [], segs: [], skipped: 0, errors: ['json'] };
  const o = list.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object'), keys = [...new Set(o.flatMap((x) => Object.keys(x)))];
  return fromTable([keys.map((k) => (k === 'day' ? 'date' : k)), ...o.map((x) => keys.map((k) => String(x[k] ?? '')))], source);
}
/** One source per metric and day when reading: the user's order first, then typed values, then the largest total. */
export function resolve<T extends { day: Day; metric: string; value: number; source: string; updatedAt?: number }>(rows: T[], priority: string[] = ['manual']): T[] {
  const best = new Map<string, T>(), rank = (s: string) => { const i = priority.indexOf(s); return i < 0 ? 99 : i; };
  for (const r of rows) { const k = r.metric + r.day, b = best.get(k); if (!b || rank(r.source) < rank(b.source) || (rank(r.source) === rank(b.source) && (metric(r.metric)?.agg === 'sum' ? r.value > b.value : (r.updatedAt ?? 0) > (b.updatedAt ?? 0)))) best.set(k, r); }
  return [...best.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
}
export const toCSV = (rows: (string | number | null | undefined)[][]) => '\uFEFF' + rows.map((r) => r.map((c) => { let s = String(c ?? ''); if (/^[=+\-@\t]/.test(s) && typeof c === 'string') s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
