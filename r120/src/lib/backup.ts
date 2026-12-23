import { db, TABLES, getSettings, saveSettings, stamp, uid, type TableName } from './db';
import { DAY_RE, isDay, type Day } from './dates';
import type { Media } from './types';

/* File layout: "R120" + version byte + salt(16) + then records, each: 4-byte length, iv(12), AES-GCM ciphertext.
   Record 0 is the JSON of every table, with media replaced by an index; the following records are the media in order.
   Records are bound to their position (additional data), so a cut or reordered file fails instead of restoring quietly. */
const MAGIC = new TextEncoder().encode('R120'), ITER = 600_000;
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const ad = (i: number, n: number) => new Uint8Array(new Uint32Array([i, n]).buffer);
const isMedia = (v: unknown): v is Media => !!v && typeof v === 'object' && 'buf' in v && Object.prototype.toString.call((v as Media).buf) === '[object ArrayBuffer]';
export async function pack(pass: string): Promise<Blob> {
  if (pass.length < 8) throw Error('short-pass');
  const media: ArrayBuffer[] = [], tables: Record<string, unknown[]> = {};
  await db.transaction('r', TABLES.map((t) => db[t]), async () => { for (const t of TABLES) tables[t] = (await db[t].toArray()).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => (isMedia(v) ? [k, { $media: media.push(v.buf) - 1, type: v.type }] : [k, v])))); });
  const salt = bytes(16), k = await key(pass, salt), n = media.length + 1, parts: BlobPart[] = [MAGIC, new Uint8Array([1]), salt];
  const seal = async (i: number, data: BufferSource) => { const iv = bytes(12), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: ad(i, i ? n : 0) }, k, data), len = new DataView(new ArrayBuffer(4)); len.setUint32(0, c.byteLength); parts.push(len.buffer as ArrayBuffer, iv, c); };
  await seal(0, new TextEncoder().encode(JSON.stringify({ v: 1, at: Date.now(), media: media.length, tables })));
  for (let i = 0; i < media.length; i++) await seal(i + 1, media[i]!);
  return new Blob(parts, { type: 'application/octet-stream' });
}
export interface Opened { at: number; tables: Partial<Record<TableName, Record<string, unknown>[]>>; counts: Record<string, number> }
/** Decrypts and checks the whole file before anything is written. */
export async function open(file: Blob, pass: string): Promise<Opened> {
  const buf = await file.arrayBuffer(), u = new Uint8Array(buf);
  if (u.length < 40 || MAGIC.some((b, i) => u[i] !== b) || u[4] !== 1) throw Error('not-backup');
  const k = await key(pass, u.slice(5, 21)), dv = new DataView(buf); let at = 21;
  const next = async (i: number, n: number) => { if (at + 16 > u.length) throw Error('damaged'); const len = dv.getUint32(at), iv = u.slice(at + 4, at + 16), c = u.slice(at + 16, at + 16 + len); at += 16 + len; if (c.length !== len) throw Error('damaged'); try { return await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: ad(i, n) }, k, c); } catch { throw Error(i ? 'damaged' : 'wrong-pass'); } };
  const j = JSON.parse(new TextDecoder().decode(await next(0, 0))) as { v: number; at: number; media: number; tables: Record<string, Record<string, unknown>[]> }, media: ArrayBuffer[] = [];
  for (let i = 0; i < j.media; i++) media.push(await next(i + 1, j.media + 1));
  if (at !== u.length) throw Error('damaged');
  const tables: Opened['tables'] = {};
  for (const t of TABLES) tables[t] = (j.tables[t] ?? []).map((r) => Object.fromEntries(Object.entries(r).map(([f, v]) => { const m = v as { $media?: number; type?: string } | null; return m && typeof m === 'object' && typeof m.$media === 'number' ? [f, { type: String(m.type), buf: media[m.$media]! }] : [f, v]; })));
  return { at: j.at, tables, counts: Object.fromEntries(TABLES.map((t) => [t, tables[t]!.length])) };
}
/** Merge by id, newest wins, in one transaction: restoring the same file twice changes nothing. Natural keys (one photo per day and pose...) are respected. */
export async function restore(o: Opened): Promise<{ added: number; updated: number; kept: number }> {
  const res = { added: 0, updated: 0, kept: 0 }, unique: Partial<Record<TableName, string[]>> = { days: ['day'], photos: ['day', 'pose'], habitLogs: ['habit', 'day'], expLogs: ['exp', 'day'], rounds: ['session', 'index'] };
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    for (const t of TABLES) for (const r of o.tables[t] ?? []) {
      const tb = db[t] as unknown as { get(k: unknown): Promise<Record<string, unknown> | undefined>; put(v: unknown): Promise<unknown>; delete(k: unknown): Promise<void> };
      const u = unique[t], mine = (await tb.get(r.id)) ?? (u ? await tb.get(Object.fromEntries(u.map((f) => [f, r[f]]))) : undefined);
      if (!mine) { await tb.put(r); res.added++; } else if (t === 'settings' ? !mine.onboarded : Number(r.updatedAt) > Number(mine.updatedAt)) { if (mine.id !== r.id) await tb.delete(mine.id); await tb.put(r); res.updated++; } else res.kept++;
    }
  });
  return res;
}
export async function wipe() { await db.delete(); await db.open(); }

/* ---- Version 1 ("حبل ١٢٠"): same address, so its data can be read directly; its backup file (HABL1) works too. ---- */
interface V1 { start?: string; w0?: number; goal?: number; protein?: number; weight?: Record<string, number>; waist?: Record<string, number>; steps?: Record<string, number>; eaten?: Record<string, number>; sleep?: Record<string, { from: number; to: number; min: number; wakes: number; awake: number; gaps?: [number, number][]; src?: string }>; days?: Record<string, { fin?: boolean; sets?: Record<string, number> }>; best?: Record<string, number>; gid?: string }
export interface V1Data { state: V1; photos: { day: Day; pose: 'face' | 'front'; media: Media }[] }
const nums = (o: unknown) => Object.entries((o ?? {}) as Record<string, unknown>).filter((e): e is [Day, number] => isDay(e[0]) && Number.isFinite(e[1]));
export async function findV1(): Promise<V1Data | null> {
  let state: V1; try { const raw = localStorage.getItem('habl120'); if (!raw) return null; state = JSON.parse(raw) as V1; } catch { return null; }
  if (!isDay(state.start)) return null;
  const known = await indexedDB.databases?.().catch(() => null); if (known && !known.some((d) => d.name === 'habl120')) return { state, photos: [] };
  const old = await new Promise<IDBDatabase | null>((r) => { const q = indexedDB.open('habl120'); q.onupgradeneeded = () => q.transaction?.abort(); q.onsuccess = () => r(q.result); q.onerror = () => r(null); });
  if (!old?.objectStoreNames.contains('photo')) { old?.close(); return { state, photos: [] }; }
  const rows = await new Promise<[string, Media][]>((r) => { const st = old.transaction('photo').objectStore('photo'), a = st.getAllKeys(), b = st.getAll(); b.onsuccess = () => r(a.result.map((k, i) => [String(k), b.result[i] as Media])); b.onerror = () => r([]); });
  old.close(); return { state, photos: rows.flatMap(([k, m]) => photoRow(k, m)) };
}
const photoRow = (k: string, m: Media): V1Data['photos'] => { const [day, t] = k.split(':'); return isDay(day) && (t === 'face' || t === 'body') && m?.buf ? [{ day, pose: t === 'face' ? 'face' : 'front', media: { type: 'image/jpeg', buf: m.buf } }] : []; };
export async function readV1File(file: Blob): Promise<V1Data> {
  if ((await file.slice(0, 5).text()) !== 'HABL1') throw Error('not-backup');
  const n = new DataView(await file.slice(5, 9).arrayBuffer()).getUint32(0), j = JSON.parse(await file.slice(9, 9 + n).text()) as { state: V1; files?: { k: string; size: number }[] };
  if (!DAY_RE.test(j.state?.start ?? '')) throw Error('not-backup');
  let at = 9 + n; const photos: V1Data['photos'] = [];
  for (const f of j.files ?? []) { const size = Number(f.size); if (!(size > 0) || at + size > file.size) throw Error('damaged'); photos.push(...photoRow(String(f.k), { type: 'image/jpeg', buf: await file.slice(at, at + size).arrayBuffer() })); at += size; }
  return { state: j.state, photos };
}
export const v1Summary = (d: V1Data) => ({ start: d.state.start!, weights: nums(d.state.weight).length, waists: nums(d.state.waist).length, steps: nums(d.state.steps).length, sleeps: Object.keys(d.state.sleep ?? {}).filter(isDay).length, days: Object.values(d.state.days ?? {}).filter((x) => x?.fin).length, photos: d.photos.length });
/** Copies version 1 in. The old data is left untouched, and days that already have a value here are kept as they are. */
export async function migrateV1(d: V1Data) {
  const s = d.state, now = Date.now(); let added = 0, kept = 0;
  await db.transaction('rw', [db.settings, db.measures, db.sleeps, db.photos, db.sessions], async () => {
    for (const [metric, unit, src] of [['weight', 'kg', s.weight], ['waist', 'cm', s.waist], ['steps', '', s.steps]] as const) for (const [day, value] of nums(src)) {
      if (await db.measures.where({ metric, day }).count()) { kept++; continue; } await db.measures.add({ ...stamp(), day, metric, value, unit, source: 'v1', estimate: false, note: '' }); added++;
    }
    for (const [day, x] of Object.entries(s.sleep ?? {})) { if (!isDay(day) || !(x?.min > 0)) continue; if (await db.sleeps.where({ day }).count()) { kept++; continue; }
      const real = x.to > x.from, gaps = real ? (x.gaps ?? []) : []; let a = x.from; const segs = real ? [...gaps, [x.to, x.to] as [number, number]].map(([g0, g1]) => { const seg = { from: a, to: g0, stage: 'asleep' as const, source: 'v1' }; a = g1; return seg; }).filter((q) => q.to > q.from) : [];
      await db.sleeps.add({ ...stamp(), day, nap: false, from: x.from, to: x.to, segs, source: 'v1', asleep: x.min, awakenings: x.src === 'hand' && !x.wakes ? null : x.wakes, awake: x.awake }); added++; }
    for (const p of d.photos) { if (await db.photos.where({ day: p.day, pose: p.pose }).count()) { kept++; continue; } await db.photos.add({ ...stamp(), day: p.day, pose: p.pose, media: p.media, w: 0, h: 0, hidden: false }); added++; }
    for (const [n, x] of Object.entries(s.days ?? {})) { if (!x?.fin || !(+n >= 1 && +n <= 120)) continue; const t = Date.parse(s.start + 'T00:00:00Z') + (+n - 1) * 864e5, day = new Date(t).toISOString().slice(0, 10);
      if ((await db.sessions.where({ day }).toArray()).some((q) => q.name === 'v1')) { kept++; continue; } await db.sessions.add({ id: uid(), createdAt: now, updatedAt: now, day, type: 'main', template: null, name: 'v1', mode: 'sets', start: t, end: t, paused: 0, done: true, rpe: null, note: '' }); added++; }
    const cur = await getSettings();
    await saveSettings({ migratedV1: now, ...(!cur.onboarded && { challenge: { ...cur.challenge, start: s.start! }, startWeight: s.w0 || null, goalWeight: s.goal || null, proteinGoal: s.protein || null, googleId: s.gid ?? '' }) });
  });
  return { added, kept };
}
