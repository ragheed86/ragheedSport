/* Google Health API v4 from the browser: the band's sleep, weight and steps go from Google straight to this device.
   The sign-in returns a one-hour, read-only token in the address after "#"; it is kept for this visit only. */
import { addDays, dayIn, type Day } from './dates';
import type { Row } from './imports';
import type { SleepSeg, Stage } from './types';
const API = 'https://health.googleapis.com/v4/users/me/dataTypes/', SC = 'https://www.googleapis.com/auth/googlehealth.', K = 'r120-gh', SRC = 'Google Health';
export const SCOPES = { sleep: 'sleep', body: 'health_metrics_and_measurements', activity: 'activity_and_fitness' } as const;
export type Scope = keyof typeof SCOPES;
export const here = () => location.origin + (process.env.NEXT_PUBLIC_BASE ?? '') + '/health/';
export const validId = (s: string) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(s);
interface Tok { t: string; exp: number; scopes: Scope[] }
const tok = (): Tok | null => { try { const t = JSON.parse(sessionStorage.getItem(K) ?? 'null') as Tok | null; return t && t.exp > Date.now() ? t : null; } catch { return null; } };
export const ready = () => !!tok(); export const granted = () => tok()?.scopes ?? [];
export function signIn(clientId: string, scopes: Scope[]) { const state = crypto.randomUUID(); localStorage.setItem(K + '-state', state); location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: clientId, redirect_uri: here(), response_type: 'token', state, include_granted_scopes: 'false', scope: scopes.map((x) => SC + SCOPES[x] + '.readonly').join(' ') })); }
/** Call once on load: true after a good sign-in, false after a refused one, null otherwise. */
export function returned(): boolean | null {
  const h = new URLSearchParams(location.hash.slice(1)); if (!h.has('state')) return null; history.replaceState(null, '', location.pathname);
  const ok = h.get('state') === localStorage.getItem(K + '-state'); localStorage.removeItem(K + '-state'); const t = h.get('access_token'); if (!ok || !t) return false;
  const sc = h.get('scope') ?? ''; sessionStorage.setItem(K, JSON.stringify({ t, exp: Date.now() + (Number(h.get('expires_in')) || 3600) * 1000 - 60000, scopes: (Object.keys(SCOPES) as Scope[]).filter((x) => !sc || sc.includes(SCOPES[x])) } satisfies Tok)); return true;
}
/** Forgets the token here and asks Google to cancel it. */
export async function revoke() { sessionStorage.removeItem(K); }
async function call(path: string, body?: unknown): Promise<Record<string, unknown>> {
  const t = tok(); if (!t) throw Error('expired');
  for (let i = 0; ; i++) { const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + t.t, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); if (r.ok) return r.json() as Promise<Record<string, unknown>>; if (r.status === 401) { sessionStorage.removeItem(K); throw Error('expired'); } if ((r.status === 429 || r.status >= 500) && i < 3) { await new Promise((q) => setTimeout(q, 800 * 2 ** i)); continue; } throw Error(String(r.status)); }
}
async function pages(type: string, filter: string) { const out: Record<string, unknown>[] = []; let page = ''; for (let i = 0; i < 12; i++) { const j = await call(`${type}/dataPoints:reconcile?` + new URLSearchParams({ filter, ...(type === 'weight' && { pageSize: '1000' }), ...(page && { pageToken: page }) })); out.push(...((j.dataPoints as Record<string, unknown>[]) ?? [])); page = String(j.nextPageToken ?? ''); if (!page) break; } return out; }
const STAGE: Record<string, Stage> = { LIGHT: 'light', DEEP: 'deep', REM: 'rem', ASLEEP: 'asleep', RESTLESS: 'asleep', AWAKE: 'awake' };
interface SleepPt { sleep?: { interval?: { startTime: string; endTime: string }; stages?: { startTime: string; endTime: string; type: string }[] } }
export const toSegs = (p: SleepPt[]): SleepSeg[] => p.flatMap(({ sleep: s }) => { if (!s?.interval) return []; const st = (s.stages ?? []).flatMap((x) => (STAGE[x.type] ? [{ from: Date.parse(x.startTime), to: Date.parse(x.endTime), stage: STAGE[x.type]!, source: SRC }] : [])); return st.length ? st : [{ from: Date.parse(s.interval.startTime), to: Date.parse(s.interval.endTime), stage: 'asleep' as const, source: SRC }]; });
export async function pull(today: Day, days: number, tz: string): Promise<{ rows: Row[]; segs: SleepSeg[]; errors: Partial<Record<Scope, string>> }> {
  const from = addDays(today, -days), rows: Row[] = [], errors: Partial<Record<Scope, string>> = {}; let segs: SleepSeg[] = []; const g = granted(), d = (x: Day) => { const [year, month, day] = x.split('-').map(Number); return { date: { year, month, day } }; };
  const each = async (k: Scope, f: () => Promise<void>) => { if (!g.includes(k)) return; try { await f(); } catch (e) { errors[k] = (e as Error).message; } };
  await Promise.all([each('sleep', async () => { segs = toSegs((await pages('sleep', `sleep.interval.civil_end_time >= "${from}"`)) as SleepPt[]); }), each('body', async () => { for (const p of (await pages('weight', `weight.sample_time.civil_time >= "${from}"`)) as { weight?: { weightGrams?: number; sampleTime?: { physicalTime: string } } }[]) { const w = p.weight; if (w?.weightGrams && w.sampleTime) rows.push({ day: dayIn(Date.parse(w.sampleTime.physicalTime), tz), metric: 'weight', value: Math.round(w.weightGrams / 100) / 10, unit: 'kg', source: SRC }); } }),
    each('activity', async () => { const j = await call('steps/dataPoints:dailyRollUp', { range: { start: d(addDays(today, -Math.min(days, 88))), end: d(addDays(today, 1)) }, windowSizeDays: 1 }); for (const p of (j.rollupDataPoints as { civilStartTime?: { date?: { year: number; month: number; day: number } }; steps?: { countSum?: string } }[]) ?? []) { const c = p.civilStartTime?.date, n = Number(p.steps?.countSum); if (c && n) rows.push({ day: `${c.year}-${String(c.month).padStart(2, '0')}-${String(c.day).padStart(2, '0')}`, metric: 'steps', value: n, unit: '', source: SRC }); } })]);
  return { rows, segs, errors };
}
