import { beforeEach, expect, test } from 'vitest';
import { Blob as NodeBlob } from 'node:buffer';
globalThis.Blob = NodeBlob as unknown as typeof Blob;
const { db, saveMeasure, saveSettings, stamp, setHabit, getSettings } = await import('@/lib/db');
const { pack, open, restore, migrateV1, readV1File, v1Summary, findV1 } = await import('@/lib/backup');
beforeEach(async () => { await db.delete(); await db.open(); localStorage.clear(); });
const seed = async () => { await saveSettings({ onboarded: true, height: 180 }); await saveMeasure({ day: '2027-01-03', metric: 'weight', value: 90, unit: 'kg' }); await db.photos.add({ ...stamp(), day: '2027-01-03', pose: 'front', media: { type: 'image/jpeg', buf: new Uint8Array([1, 2, 3]).buffer }, w: 3, h: 4, hidden: false }); };
test('encrypted backup restores everything, twice without copies', async () => {
  await seed(); const f = await pack('long enough'); const raw = new TextDecoder('latin1').decode(await f.arrayBuffer()); expect(raw).not.toContain('weight');
  await db.delete(); await db.open(); const o = await open(f, 'long enough'); expect(o.counts).toMatchObject({ measures: 1, photos: 1 }); expect(await restore(o)).toMatchObject({ added: 3 }); expect(await restore(o)).toMatchObject({ added: 0, updated: 0, kept: 3 });
  expect([...new Uint8Array((await db.photos.toArray())[0]!.media.buf)]).toEqual([1, 2, 3]); expect((await getSettings()).height).toBe(180);
});
test('wrong password, damage and foreign files change nothing', async () => {
  await seed(); const f = await pack('long enough'), u = new Uint8Array(await f.arrayBuffer()); await expect(open(f, 'other password')).rejects.toThrow('wrong-pass'); await expect(open(new Blob([u.slice(0, -5)]), 'long enough')).rejects.toThrow('damaged'); const bad = u.slice(); bad[bad.length - 1]! ^= 1; await expect(open(new Blob([bad]), 'long enough')).rejects.toThrow('damaged'); await expect(open(new Blob(['hello']), 'long enough')).rejects.toThrow('not-backup'); await expect(pack('short')).rejects.toThrow('short-pass'); expect(await db.measures.count()).toBe(1);
});
test('a newer local value wins over an older backup', async () => { await saveMeasure({ day: '2027-01-03', metric: 'weight', value: 90, unit: 'kg' }); const f = await pack('long enough'); await new Promise((r) => setTimeout(r, 5)); await saveMeasure({ day: '2027-01-03', metric: 'weight', value: 89, unit: 'kg' }); await restore(await open(f, 'long enough')); expect((await db.measures.toArray()).map((m) => m.value)).toEqual([89]); });
test('writing a day twice corrects it', async () => { await setHabit('h', '2027-01-03', 1); await setHabit('h', '2027-01-03', 2); expect((await db.habitLogs.toArray()).map((x) => x.value)).toEqual([2]); });
const v1 = { start: '2027-01-01', w0: 95, goal: 85, weight: { '2027-01-01': 95, bad: 3 }, waist: {}, steps: { '2027-01-02': 8000 }, sleep: { '2027-01-02': { from: 1e12, to: 1e12 + 8 * 36e5, min: 420, wakes: 1, awake: 60, gaps: [[1e12 + 36e5, 1e12 + 72e5]] } }, days: { 1: { fin: true } } };
test('version 1: preview, move once, never overwrite', async () => {
  localStorage.setItem('habl120', JSON.stringify(v1)); const d = (await findV1())!; expect(v1Summary(d)).toMatchObject({ weights: 1, steps: 1, sleeps: 1, days: 1 });
  await saveMeasure({ day: '2027-01-02', metric: 'steps', value: 9000, unit: '' }); expect(await migrateV1(d)).toEqual({ added: 3, kept: 1 }); expect(await migrateV1(d)).toEqual({ added: 0, kept: 4 }); expect((await getSettings()).challenge.start).toBe('2027-01-01'); expect((await db.sleeps.toArray())[0]!.segs).toHaveLength(2); expect(localStorage.getItem('habl120')).toBeTruthy();
});
test('version 1 backup file', async () => {
  const head = new TextEncoder().encode(JSON.stringify({ state: v1, files: [{ k: '2027-01-01:body', size: 3 }] })), len = new DataView(new ArrayBuffer(4)); len.setUint32(0, head.length); const d = await readV1File(new Blob(['HABL1', len.buffer as ArrayBuffer, head, new Uint8Array([7, 8, 9])])); expect(d.photos).toMatchObject([{ day: '2027-01-01', pose: 'front' }]); await expect(readV1File(new Blob(['HABL1', len.buffer as ArrayBuffer, head]))).rejects.toThrow('damaged');
});
