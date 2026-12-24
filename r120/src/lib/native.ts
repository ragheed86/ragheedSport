/* The iPhone app: the same screens inside an Xcode project (r120/ios). On the web NATIVE is false and none of this runs. */
import { at, addDays, dayIn, type Day } from './dates';
import { db } from './db';
import type { Row } from './imports';
import { ingest } from './ingest';
import { ex } from './library';
import { convert, metric } from './metrics';
import type { Measure, Photo, Session, Settings, SleepSeg } from './types';

export const NATIVE = process.env.NEXT_PUBLIC_NATIVE === '1';
/** Source name for Apple's own daily totals. Sleep keeps the name of the band or app that recorded it. */
export const APPLE = 'Apple Health';
interface Bridge { nativePromise<T>(plugin: string, method: string, options?: object): Promise<T> }
export function phone<T = void>(method: string, options: object = {}, plugin = 'R120'): Promise<T> {
  const c = (globalThis as { Capacitor?: Bridge }).Capacitor;
  return c?.nativePromise ? c.nativePromise<T>(plugin, method, options) : Promise.reject(Error('no-bridge'));
}

// ---- Apple Health ----
export interface HealthLog { at: number; ok: boolean; rows: number; nights: number; found: Record<string, number>; failed: string[]; wrote: number; writeError?: boolean }
const LOG = 'r120-ah', WROTE = 'r120-ahw', DAY_MS = 864e5;
export const healthLog = (): HealthLog | null => { try { return JSON.parse(localStorage.getItem(LOG) ?? 'null') as HealthLog | null; } catch { return null; } };
interface Raw { rows: { day: Day; metric: string; value: number; unit: string }[]; sleep: SleepSeg[]; failed: string[] }
/** Bounds and rounding are the same as for imported files, so a broken reading is dropped, not saved. */
export function toRows(raw: Raw['rows']): Row[] { return raw.flatMap((r) => { const m = metric(r.metric), v = m && convert(m, r.value, r.unit); return m && v !== null && v !== undefined ? [{ day: r.day, metric: m.key, value: v, unit: m.unit, source: APPLE }] : []; }); }

let running: Promise<HealthLog> | null = null;
/** Two-way sync. The first run goes back to 60 days before the challenge; later runs re-read two weeks, because bands deliver late. */
export function syncHealth(s: Settings): Promise<HealthLog> {
  return (running ??= (async () => {
    const now = Date.now(), prev = healthLog(), start = at(addDays(s.challenge.start, -60), '00:00', s.tz), from = prev?.ok ? Math.max(now - 14 * DAY_MS, start) : Math.max(Math.min(start, now - 60 * DAY_MS), now - 400 * DAY_MS);
    let log: HealthLog = { at: now, ok: false, rows: 0, nights: 0, found: prev?.found ?? {}, failed: [], wrote: 0 };
    try {
      const write = !!s.consent.healthWrite; await phone('healthAuthorize', { write });
      const raw = await phone<Raw>('healthRead', { from, to: now, tz: s.tz }), rows = toRows(raw.rows), segs = raw.sleep.filter((x) => x.to > x.from), r = await ingest({ rows, segs }, s.tz, { from, to: now });
      const found: Record<string, number> = {}; for (const x of rows) found[x.metric] = (found[x.metric] ?? 0) + 1; if (r.sleeps) found.sleep = r.sleeps;
      log = { ...log, ok: !raw.failed.length, rows: r.added + r.updated, nights: r.sleeps, found: { ...(prev?.ok && prev.found), ...found }, failed: raw.failed };
      if (write) try { log.wrote = await writeHealth(s); } catch { log.writeError = true; }
    } catch { /* recorded below as a failed try */ }
    localStorage.setItem(LOG, JSON.stringify(log)); dispatchEvent(new Event('r120-health')); return log;
  })().finally(() => { running = null; }));
}

const KIND = { kettlebell: 'kettlebell', rope: 'rope', bar: 'bar', support: 'strength' } as const;
/** What R120 may add to Health: finished workouts and typed weights made after the switch was turned on. */
export async function pendingWrites(since: number, consent: number, tz: string) {
  const fresh = (x: { createdAt: number; updatedAt: number }) => x.createdAt >= consent && x.updatedAt > since;
  const sessions = (await db.sessions.toArray()).filter((x): x is Session & { end: number } => x.done && !!x.end && x.name !== 'v1' && x.end - x.start >= 6e4 && x.end - x.start <= 6 * 36e5 && fresh(x));
  const workouts = await Promise.all(sessions.map(async (x) => {
    const n: Record<string, number> = {}; for (const r of await db.rounds.where({ session: x.id }).toArray()) { const k = ex(r.ex)?.skill; if (k) n[k] = (n[k] ?? 0) + 1; }
    const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] as keyof typeof KIND | undefined;
    return { id: x.id, start: x.start, end: x.end, kind: x.type === 'class' ? 'class' : top ? KIND[top] : 'strength', version: x.updatedAt };
  }));
  const weights = (await db.measures.where({ metric: 'weight' }).toArray()).filter((m: Measure) => m.source === 'manual' && fresh(m)).map((m) => ({ id: m.id, value: m.value, at: dayIn(m.createdAt, tz) === m.day ? m.createdAt : at(m.day, '08:00', tz), version: m.updatedAt }));
  return { workouts, weights };
}
export async function writeHealth(s: Settings): Promise<number> {
  const mark = Date.now(), p = await pendingWrites(Number(localStorage.getItem(WROTE) ?? 0), s.consent.healthWrite ?? Infinity, s.tz); if (!p.workouts.length && !p.weights.length) return 0;
  const { saved } = await phone<{ saved: number }>('healthWrite', p); localStorage.setItem(WROTE, String(mark)); return saved;
}

// ---- Files, printing, screen, lock ----
const base64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).replace(/^[^,]*,/, '')); r.onerror = () => no(r.error); r.readAsDataURL(b); });
export async function sendFile(blob: Blob, name: string) { const step = 768 * 1024; for (let i = 0; i === 0 || i < blob.size; i += step) await phone('fileWrite', { name, first: i === 0, data: await base64(blob.slice(i, i + step)) }); }
export async function share(blob: Blob, name: string) { await sendFile(blob, name); return (await phone<{ done: boolean }>('fileShare', { name })).done; }
// ---- The iPhone's Photos app ----
const LIB = 'r120-lib', libKey = (p: Photo) => `${p.id}:${p.media.buf.byteLength}`, library = (): string[] => { try { return JSON.parse(localStorage.getItem(LIB) ?? '[]') as string[]; } catch { return []; } };
export const inLibrary = (p: Photo) => library().includes(libKey(p));
export const markLibrary = (p: Photo) => { if (inLibrary(p)) return; localStorage.setItem(LIB, JSON.stringify([...library(), libKey(p)])); dispatchEvent(new Event('r120-lib')); };
/** Adds a copy with the date it was taken, so it sits on the right day in Photos. The app may only add: it cannot see the library. */
export async function toLibrary(p: Photo, tz: string) {
  const name = `r120-${p.day}-${p.pose}.jpg`; await sendFile(new Blob([p.media.buf], { type: p.media.type }), name);
  await phone('photoSave', { name, at: dayIn(p.updatedAt, tz) === p.day ? p.updatedAt : at(p.day, '08:00', tz) }); markLibrary(p);
}
export const libraryError = (e: unknown, L: (ar: string, en: string) => string) => ((e as { code?: string })?.code === 'denied' ? L('ألبوم الصور مقفول لهالتطبيق. افتحه من إعدادات الآيفون، والصورة محفوظة هون.', 'Photos access is off for this app. Turn it on in iPhone Settings; the photo is safe here.') : L('ما انحفظت بألبوم الآيفون، بس محفوظة هون.', 'Not added to Photos, but it is safe here.'));
export const unlock = async (reason: string) => (await phone<{ ok: boolean }>('authenticate', { reason })).ok;
export async function transcribe(blob: Blob, lang: string) { const name = `note-${Date.now()}.${blob.type.includes('mp4') ? 'm4a' : 'webm'}`; await sendFile(blob, name); return (await phone<{ text: string }>('transcribe', { name, lang })).text; }
/** Keeps the screen on; the result is released the same way on the web and in the app. */
export async function screenOn(): Promise<{ release(): Promise<void> }> {
  if (!NATIVE) { if (!navigator.wakeLock) throw Error('unsupported'); return navigator.wakeLock.request('screen'); }
  await phone('keepAwake', { on: true }); return { release: () => phone('keepAwake', { on: false }) };
}
export interface RemindState { permission: 'ask' | 'granted' | 'denied'; waiting: number; next: number }
