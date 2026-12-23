import type { Day } from './dates';
import { db, stamp, toBlob } from './db';
import type { Scene as Shot } from './film';
import type { Clip, Journal, Photo, Scene } from './types';
export const CHAPTERS: [1 | 2 | 3 | 4, string, string][] = [[1, 'قرار البداية', 'The decision'], [2, 'أيام الصعوبة', 'The hard days'], [3, 'الإتقان', 'Mastery'], [4, 'اليوم ١٢٠', 'Day 120']];
export const chapterOf = (n: number): 1 | 2 | 3 | 4 => (n <= 30 ? 1 : n <= 60 ? 2 : n <= 100 ? 3 : 4);
/** Suggested scenes: first and spaced photos, the best approved clip per chapter, approved journal lines. Never adds something twice. */
export async function suggest(nOf: (d: Day) => number | undefined): Promise<number> {
  const [have, photos, clips, js] = await Promise.all([db.scenes.toArray(), db.photos.where({ pose: 'front' }).sortBy('day'), db.clips.toArray(), db.journals.toArray()]), used = new Set(have.map((s) => s.ref)), add: Scene[] = [];
  const push = (kind: Scene['kind'], ref: string, day: Day, text = '') => { const n = nOf(day); if (!n || used.has(ref)) return; used.add(ref); add.push({ ...stamp(), chapter: chapterOf(n), order: n * 10 + (kind === 'photo' ? 0 : kind === 'clip' ? 1 : 2), kind, ref, day, text, revoked: false, hideNumbers: false, trailer: false }); };
  photos.filter((p, i) => !p.hidden && (i === 0 || i === photos.length - 1 || i % 7 === 0)).forEach((p) => push('photo', p.id, p.day)); for (const ch of [1, 2, 3, 4]) { const best = clips.filter((c) => c.approved && c.media && chapterOf(nOf(c.day) ?? 0) === ch).sort((a, b) => b.clean - a.clean)[0]; if (best) push('clip', best.id, best.day); } js.filter((j) => j.approved && j.excerpt.trim()).forEach((j) => push('journal', j.id, j.day, j.excerpt));
  await db.scenes.bulkAdd(add); return add.length;
}
/** Reads footage again at export time, so anything revoked, unapproved or deleted since is gone from the new film. */
export async function cut(kind: 'full' | 'trailer', nOf: (d: Day) => number | undefined, o: { ar: boolean; numbers: (d: Day) => string[]; subtitles: boolean }): Promise<Shot[]> {
  const all = (await db.scenes.toArray()).filter((s) => !s.revoked && (kind === 'full' || s.trailer)).sort((a, b) => a.chapter - b.chapter || a.order - b.order), out: Shot[] = []; let ch = 0;
  for (const s of all) {
    const media = s.kind === 'photo' ? await db.photos.get(s.ref!) : s.kind === 'clip' ? await db.clips.get(s.ref!) : s.kind === 'journal' ? await db.journals.get(s.ref!) : null;
    if (['photo', 'clip', 'journal'].includes(s.kind) && !media) continue; if ((s.kind === 'clip' || s.kind === 'journal') && !(media as Clip | Journal).approved) continue; if (s.kind === 'photo' && (media as Photo).hidden) continue; if (s.kind === 'clip' && !(media as Clip).media) continue;
    if (kind === 'full' && s.chapter !== ch) { ch = s.chapter; const c = CHAPTERS[ch - 1]!; out.push({ title: o.ar ? c[1] : c[2], seconds: 2 }); }
    const n = nOf(s.day), lines = [...(o.subtitles && s.text ? [s.text] : []), ...(s.hideNumbers ? [] : o.numbers(s.day))], len = kind === 'trailer' ? 1.6 : 3;
    if (s.kind === 'photo') out.push({ image: toBlob((media as Photo).media), seconds: len, lines, ...(n && { big: String(n) }) }); else if (s.kind === 'clip') out.push({ video: toBlob((media as Clip).media!), seconds: kind === 'trailer' ? 3 : 10, lines, ...(n && { big: String(n) }) }); else if (s.kind === 'journal') { const j = media as Journal; out.push({ title: s.text, seconds: kind === 'trailer' ? 2.5 : 4, ...(kind === 'full' && j.audio && { audio: toBlob(j.audio) }) }); } else out.push({ title: s.text, seconds: kind === 'trailer' ? 2 : 3 });
  }
  return out;
}
