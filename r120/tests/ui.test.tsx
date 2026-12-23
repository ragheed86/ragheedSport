import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppCtx, Danger, NumIn, Step, type Ctx } from '@/components/ui';
import { caption, blockedMove, fits, nextFree, schedule } from '@/lib/content';
import { db, defaults, stamp } from '@/lib/db';
import { returned, toSegs, validId, ready } from '@/lib/google';
import { ingest } from '@/lib/ingest';
import { cut } from '@/lib/story';
import type { Content } from '@/lib/types';
const ctx = (ar = true): Ctx => ({ s: defaults('2026-01-01'), ar, today: '2026-01-10', now: 0, L: (a, e) => (ar ? a : e), toast: () => {} });
const wrap = (x: React.ReactNode, ar = true) => render(<AppCtx.Provider value={ctx(ar)}>{x}</AppCtx.Provider>);
afterEach(cleanup); beforeEach(async () => { await db.delete(); await db.open(); });
describe('controls', () => {
  it('number box takes Arabic digits, refuses out-of-range values and says why', async () => { const seen: (number | null)[] = []; const X = () => { const [v, s] = useState<number | null>(null); return <NumIn label="الوزن" value={v} min={30} max={300} onChange={(x) => { seen.push(x); s(x); }} />; }; wrap(<X />); const i = screen.getByLabelText('الوزن'); await userEvent.type(i, '٨٥٫٥'); expect(seen.at(-1)).toBe(85.5); await userEvent.clear(i); await userEvent.type(i, '5'); expect(seen.at(-1)).toBeNull(); expect(i.getAttribute('aria-invalid')).toBe('true'); expect(screen.getByText(/بين 30 و300/)).toBeTruthy(); });
  it('stepper stays inside its limits', async () => { const f = vi.fn(); wrap(<Step label="Reps" value={0} onChange={f} />, false); await userEvent.click(screen.getByLabelText('Less Reps')); expect(f).toHaveBeenCalledWith(0); await userEvent.click(screen.getByLabelText('More Reps')); expect(f).toHaveBeenLastCalledWith(1); });
  it('deleting always asks first', async () => { const f = vi.fn(); wrap(<Danger ask="Delete?" onYes={f}>Remove</Danger>, false); await userEvent.click(screen.getByText('Remove')); expect(f).not.toHaveBeenCalled(); await userEvent.click(screen.getByText('Yes, delete')); expect(f).toHaveBeenCalledOnce(); });
});
describe('content', () => {
  const c = (p: Partial<Content>): Content => ({ ...stamp(), day: '2026-01-01', kind: 'rope', title: 't', clip: null, duration: 1, result: '100', record: false, quality: 3, tags: [], notes: '', state: 'scheduled', scheduled: '2026-01-10', caption: '', destination: '', approvedAt: null, ...p });
  it('allows two fitness clips a day, comedy on top', () => { const all = [c({}), c({ kind: 'bar' })]; expect(fits(all, c({}), '2026-01-10')).toBe(false); expect(nextFree(all, c({}), '2026-01-10')).toBe('2026-01-11'); expect(fits(all, c({ kind: 'comedy' }), '2026-01-10')).toBe(true); expect(fits(all, all[0]!, '2026-01-10')).toBe(true); });
  it('publishing needs destination, then approval', () => { expect(blockedMove(c({}), 'published')).toBe('destination'); expect(blockedMove(c({ destination: 'x' }), 'published')).toBe('approval'); expect(blockedMove(c({ destination: 'x', approvedAt: 1 }), 'published')).toBeNull(); });
  it('counts gaps and late clips', () => { const r = schedule([c({}), c({ scheduled: '2026-01-05' })], '2026-01-10'); expect(r.gaps).toBe(29); expect(r.late).toHaveLength(1); });
  it('captions use the real result', () => { expect(caption({ kind: 'rope', result: '100' }, 5, 0, true)).toContain('100'); });
});
describe('health import', () => {
  const seg = (h: number, m: number, stage: 'light' | 'deep' = 'light') => ({ from: Date.UTC(2026, 0, 1, h), to: Date.UTC(2026, 0, 1, h) + m * 6e4, stage, source: 'Band' });
  it('is idempotent, updates corrections, and never replaces a typed night', async () => {
    const p = { rows: [{ day: '2026-01-02', metric: 'weight', value: 80, unit: 'kg', source: 'Band' }], segs: [seg(20, 200), seg(23, 180, 'deep')] }; await ingest(p, 'Asia/Riyadh'); const again = await ingest(p, 'Asia/Riyadh'); expect(again).toMatchObject({ added: 0, same: 1 }); expect(await db.sleeps.count()).toBe(1); await ingest({ rows: [{ ...p.rows[0]!, value: 79.8 }], segs: [] }, 'Asia/Riyadh'); expect((await db.measures.toArray()).map((x) => x.value)).toEqual([79.8]);
    const day = (await db.sleeps.toArray())[0]!.day; await db.sleeps.clear(); await db.sleeps.add({ ...stamp(), day, nap: false, from: 1, to: 2, segs: [], source: 'manual', asleep: 400, awakenings: 0, awake: 0 }); expect((await ingest(p, 'Asia/Riyadh')).keptManual).toBe(1); expect((await db.sleeps.toArray()).map((x) => x.source)).toEqual(['manual']);
  });
  it('reads Google sleep with and without stages', () => { const i = { startTime: '2026-01-01T20:00:00Z', endTime: '2026-01-02T03:00:00Z' }; expect(toSegs([{ sleep: { interval: i } }])[0]!.stage).toBe('asleep'); expect(toSegs([{ sleep: { interval: i, stages: [{ ...i, type: 'REM' }, { ...i, type: 'SOMETHING_NEW' }] } }]).map((x) => x.stage)).toEqual(['rem']); });
  it('refuses a sign-in reply it did not ask for, and clears it from the address', () => { localStorage.setItem('r120-gh-state', 'mine'); location.hash = '#state=other&access_token=x'; expect(returned()).toBe(false); expect(ready()).toBe(false); expect(location.hash).toBe(''); expect(validId('https://evil')).toBe(false); });
});
describe('documentary', () => {
  it('leaves out revoked, unapproved, hidden and deleted footage at export time', async () => {
    const m = { type: 'image/jpeg', buf: new ArrayBuffer(4) }, ph = (id: string, day: string, hidden = false) => ({ ...stamp(), id, day, pose: 'front' as const, media: m, w: 1, h: 1, hidden }), sc = (kind: 'photo' | 'journal' | 'text', ref: string | null, p = {}) => ({ ...stamp(), chapter: 1 as const, order: 0, kind, ref, day: '2026-01-01', text: ref ?? 'intro', revoked: false, hideNumbers: false, trailer: false, ...p });
    await db.photos.bulkAdd([ph('a', '2026-01-01'), ph('b', '2026-01-02', true), ph('c', '2026-01-03')]); await db.journals.add({ ...stamp(), id: 'j', day: '2026-01-01', audio: null, seconds: 1, text: 'private words', tags: [], session: null, excerpt: 'x', approved: false, transcript: 'none' }); await db.scenes.bulkAdd([sc('photo', 'a'), sc('photo', 'b'), sc('photo', 'c', { revoked: true }), sc('photo', 'gone'), sc('journal', 'j'), sc('text', null)]);
    const o = { ar: false, numbers: () => ['80 kg'], subtitles: false }, shots = await cut('full', () => 1, o); expect(shots.filter((s) => s.image)).toHaveLength(1); expect(shots.filter((s) => s.title).map((s) => s.title)).toEqual(['The decision', 'intro']); await db.scenes.where('id').above('').modify({ hideNumbers: true }); expect((await cut('full', () => 1, o)).find((s) => s.image)!.lines).toEqual([]); expect(await cut('trailer', () => 1, o)).toEqual([]);
  });
});
