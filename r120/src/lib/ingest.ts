import { db, stamp } from './db';
import type { Preview } from './imports';
import { buildSleeps } from './sleep';
import type { Measure, Sleep, SleepSeg } from './types';
/** Saves imported data once: same metric, day and source is updated, the same night is replaced, and typed values are never touched.
    `whole` marks a complete re-read of a time window: sleep the same sources no longer report there is dropped instead of kept beside the correction. */
export async function ingest(p: Pick<Preview, 'rows' | 'segs'>, tz: string, whole?: { from: number; to: number }) {
  const res = { added: 0, updated: 0, same: 0, sleeps: 0, keptManual: 0 }, now = Date.now();
  await db.transaction('rw', db.measures, db.sleeps, async () => {
    const have = new Map((await db.measures.toArray()).map((m) => [`${m.metric}|${m.day}|${m.source}`, m])), put = new Map<string, Measure>();
    for (const r of p.rows) { const k = `${r.metric}|${r.day}|${r.source}`, o = have.get(k); if (o?.value === r.value) { res.same++; continue; } if (o || put.has(k)) res.updated++; else res.added++; put.set(k, { ...stamp(), estimate: ['fat', 'lean', 'vo2'].includes(r.metric), note: '', ...o, ...r, updatedAt: now }); }
    await db.measures.bulkPut([...put.values()]);
    if (p.segs.length) {
      const old = await db.sleeps.toArray(), lo = Math.min(...p.segs.map((s) => s.from)) - 864e5, hi = Math.max(...p.segs.map((s) => s.to)) + 864e5, near = old.filter((s) => s.source !== 'manual' && s.source !== 'v1' && s.to >= lo && s.from <= hi), manual = old.filter((s) => s.source === 'manual');
      const seen = new Set<string>(), mine = new Set(p.segs.map((s) => s.source)), stale = (s: SleepSeg) => !!whole && mine.has(s.source) && s.to > whole.from && s.from < whole.to, segs = [...near.flatMap((s) => s.segs).filter((s) => !stale(s)), ...p.segs].filter((s) => { const k = `${s.from}|${s.to}|${s.stage}|${s.source}`; return !seen.has(k) && !!seen.add(k); }), nights = buildSleeps(segs, tz);
      const v1 = old.filter((s) => s.source === 'v1' && nights.some((n) => n.day === s.day && !n.nap)); await db.sleeps.bulkDelete([...near, ...v1].map((s) => s.id));
      const rows: Sleep[] = []; for (const n of nights) { if (!n.nap && manual.some((m) => m.day === n.day && !m.nap)) { res.keptManual++; continue; } rows.push({ ...stamp(), ...n }); } await db.sleeps.bulkPut(rows); res.sleeps = rows.length;
    }
  });
  return res;
}
