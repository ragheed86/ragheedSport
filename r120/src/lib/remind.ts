import { addDays, at, type Day } from './dates';
import type { Settings } from './types';
export const REMINDERS = [{ key: 'photo', ar: 'سلفي اليوم والوزن', en: 'Daily selfie and weigh-in' }, { key: 'prep', ar: 'جهّز حالك للتمرين', en: 'Get ready' }, { key: 'workout', ar: 'تمرين اليوم', en: 'Workout' }, { key: 'review', ar: 'مراجعة المسا', en: 'Evening review' }, { key: 'bed', ar: 'وقت النوم', en: 'Bedtime' }] as const;
export const inQuiet = (t: string, q: { from: string; to: string }) => (q.from === q.to ? false : q.from < q.to ? t >= q.from && t < q.to : t >= q.from || t < q.to);
export interface Due { key: string; day: Day; at: number; late: boolean }
/** Reminders whose time has come today, minus finished, snoozed and quiet ones. One entry per kind and day, however often this runs. */
export function due(s: Settings, day: Day, now: number, o: { done: ReadonlySet<string>; fired: ReadonlySet<string>; snoozed: Record<string, number>; training: boolean; clock: string }): Due[] {
  if (inQuiet(o.clock, s.quiet)) return [];
  return REMINDERS.flatMap(({ key }) => { const r = s.reminders[key]; if (!r?.on || o.done.has(key) || o.fired.has(`${day}:${key}`) || (!o.training && (key === 'workout' || key === 'prep'))) return []; const t = Math.max(at(day, r.time, s.tz), o.snoozed[`${day}:${key}`] ?? 0); return now >= t ? [{ key, day, at: t, late: now - t > 36e5 }] : []; }).sort((a, b) => a.at - b.at);
}
export const ROUTE: Record<string, (d: Day) => string> = { photo: () => '/transformation/?cam=face', prep: () => '/workout/', workout: () => '/', review: (d) => '/plan/?day=' + d, bed: () => '/sleep/' };
export interface Ring { key: string; day: Day; title: string; at: number; route: string }
/** Notifications for the iPhone app, for the days ahead. One that falls in quiet hours waits until they end; a bedtime one there is dropped, since it would only ring in the morning. */
export function rings(s: Settings, days: { day: Day; training: boolean; off: boolean }[], now: number, done: ReadonlySet<string>, ar = true): Ring[] {
  return days.flatMap(({ day, training, off }) => (off ? [] : REMINDERS.flatMap((r) => {
    const c = s.reminders[r.key]; if (!c?.on || done.has(`${day}.${r.key}`) || (!training && (r.key === 'workout' || r.key === 'prep'))) return [];
    let t = at(day, c.time, s.tz); if (inQuiet(c.time, s.quiet)) { if (r.key === 'bed') return []; t = at(c.time < s.quiet.to ? day : addDays(day, 1), s.quiet.to, s.tz); }
    return t > now ? [{ key: r.key, day, title: ar ? r.ar : r.en, at: t, route: ROUTE[r.key]!(day) }] : [];
  }))).sort((a, b) => a.at - b.at);
}
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
const fold = (l: string) => { const out: string[] = []; let cur = '', n = 0; for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; } return [...out, cur].join('\r\n'); };
/** Calendar file for the phone's own calendar. Stable UIDs, so importing again replaces the events. */
export function ics(s: Settings, today: Day, last: Day, url: string, ar = true): string {
  const z = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''), days = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//R120//AR', 'CALSCALE:GREGORIAN'];
  for (const r of REMINDERS) { const c = s.reminders[r.key]; if (!c?.on) continue; const train = !s.dailyKb && (r.key === 'workout' || r.key === 'prep'); let first = today; if (train) { if (!s.trainDays.length) continue; while (!s.trainDays.includes(new Date(first + 'T00:00:00Z').getUTCDay())) first = addDays(first, 1); }
    // Asia/Riyadh has no clock changes, so UTC repeats stay right; BYDAY is only used when the UTC day is the same as the local one
    const t = at(first, c.time, s.tz), same = new Date(t).toISOString().slice(0, 10) === first;
    const shift = same ? 0 : new Date(t).toISOString().slice(0, 10) < first ? 6 : 1, by = train ? `;BYDAY=${s.trainDays.map((d) => days[(d + shift) % 7]).join(',')}` : '';
    out.push('BEGIN:VEVENT', `UID:r120-${r.key}@r120`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(t)}`, 'DURATION:PT10M', `RRULE:FREQ=${train ? 'WEEKLY' : 'DAILY'}${by};UNTIL=${z(at(last, '23:59', s.tz))}`, `SUMMARY:${esc(ar ? r.ar : r.en)}`, `URL:${url}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(ar ? r.ar : r.en)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'); }
  return [...out, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
export const DAYS: [number, string, string][] = [[0, 'أحد', 'Sun'], [1, 'إثنين', 'Mon'], [2, 'ثلاثا', 'Tue'], [3, 'أربعا', 'Wed'], [4, 'خميس', 'Thu'], [5, 'جمعة', 'Fri'], [6, 'سبت', 'Sat']];
