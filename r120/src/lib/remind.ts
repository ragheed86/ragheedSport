import { addDays, at, type Day } from './dates';
import type { Settings } from './types';
export const REMINDERS = [{ key: 'photo', ar: 'سلفي اليوم والوزن', en: 'Daily selfie and weigh-in' }, { key: 'prep', ar: 'جهّز حالك للتمرين', en: 'Get ready' }, { key: 'workout', ar: 'تمرين اليوم', en: 'Workout' }, { key: 'steps', ar: 'إذا ما كملت خطواتي', en: 'Steps goal not reached' }, { key: 'review', ar: 'مراجعة المسا', en: 'Evening review' }, { key: 'bed', ar: 'وقت النوم', en: 'Bedtime' }] as const;
/** One line under the title, a different one each day. A nudge, never a scolding, and no numbers: the lock screen is not private. */
const LINES: Record<string, [ar: string, en: string][]> = {
  photo: [['نفس المكان ونفس الضو. ثواني وبتخلص.', 'Same spot, same light. It takes seconds.'], ['صورة وحدة كل يوم، والفيلم بيطلع لحاله.', 'One photo a day, and the film makes itself.'], ['اوقف جوّا صورة مبارح واضغط.', "Line up with yesterday's photo and tap."]],
  prep: [['المي والمنشفة والحذاء. الباقي علينا.', 'Water, towel, shoes. We have the rest.'], ['البس وجهّز الوزن، والتمرين ناطرك.', 'Get dressed and set out the weight.'], ['خمس دقايق تجهيز بتوفّر عليك كتير.', 'Five minutes of prep goes a long way.']],
  workout: [['أول جولة هي الأصعب. ابدأ فيها بس.', 'The first round is the hardest. Just start it.'], ['لو مزاجك خفيف اليوم، خفف الوزن وكمّل.', 'Low on energy? Go lighter and carry on.'], ['كل شي جاهز. اضغط وابدأ.', 'Everything is ready. Tap and start.']],
  steps: [['لسا في وقت. مشوار ربع ساعة بيفرق.', 'There is still time. A fifteen-minute walk helps.'], ['إذا لسا ما وصلت هدفك، البس حذاءك واطلع شوي.', 'Not there yet? Shoes on, and out for a bit.'], ['امشي وإنت عم تحكي بالتلفون، والعداد بيمشي معك.', 'Walk while you talk on the phone, and the count walks too.']],
  review: [['كيف كان يومك؟ أربع لمسات وخلصنا.', 'How was today? Four taps and done.'], ['سجّل طاقتك ومزاجك، وبكرا أوضح.', 'Log energy and mood, and tomorrow is clearer.'], ['حتى يوم الراحة بينحسب. سجّله.', 'A rest day counts too. Log it.']],
  bed: [['الجسم بيبني وهو نايم. تصبح على خير.', 'The body builds while it sleeps. Good night.'], ['سكّر الشاشة، والباقي على النوم.', 'Screen off, and let sleep do the rest.'], ['ليلة منيحة اليوم يعني تمرين أحلى بكرا.', 'A good night makes a better workout tomorrow.']],
};
/** What the notification itself is called, where the name in Settings would read oddly. */
export const titleOf = (r: (typeof REMINDERS)[number], ar = true) => (r.key === 'steps' ? (ar ? 'كيف خطواتك اليوم؟' : 'How are your steps today?') : ar ? r.ar : r.en);
export const lineFor = (key: string, day: Day, ar = true): string => { const l = LINES[key]; return l ? l[Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5) % l.length]![ar ? 0 : 1] : ''; };
export const inQuiet = (t: string, q: { from: string; to: string }) => (q.from === q.to ? false : q.from < q.to ? t >= q.from && t < q.to : t >= q.from || t < q.to);
export interface Due { key: string; day: Day; at: number; late: boolean }
/** Reminders whose time has come today, minus finished, snoozed and quiet ones. One entry per kind and day, however often this runs. */
export function due(s: Settings, day: Day, now: number, o: { done: ReadonlySet<string>; fired: ReadonlySet<string>; snoozed: Record<string, number>; training: boolean; clock: string }): Due[] {
  if (inQuiet(o.clock, s.quiet)) return [];
  return REMINDERS.flatMap(({ key }) => { const r = s.reminders[key]; if (!r?.on || o.done.has(key) || o.fired.has(`${day}:${key}`) || (!o.training && (key === 'workout' || key === 'prep'))) return []; const t = Math.max(at(day, r.time, s.tz), o.snoozed[`${day}:${key}`] ?? 0); return now >= t ? [{ key, day, at: t, late: now - t > 36e5 }] : []; }).sort((a, b) => a.at - b.at);
}
export const ROUTE: Record<string, (d: Day) => string> = { photo: () => '/transformation/?cam=face', prep: () => '/workout/', workout: () => '/', review: (d) => '/plan/?day=' + d, bed: () => '/sleep/', steps: () => '/health/' };
export interface Ring { key: string; day: Day; title: string; body: string; at: number; route: string }
/** Notifications for the iPhone app, for the days ahead. One that falls in quiet hours waits until they end; a bedtime one there is dropped, since it would only ring in the morning. */
export function rings(s: Settings, days: { day: Day; training: boolean; off: boolean }[], now: number, done: ReadonlySet<string>, ar = true): Ring[] {
  return days.flatMap(({ day, training, off }) => (off ? [] : REMINDERS.flatMap((r) => {
    const c = s.reminders[r.key]; if (!c?.on || done.has(`${day}.${r.key}`) || (!training && (r.key === 'workout' || r.key === 'prep'))) return [];
    let t = at(day, c.time, s.tz); if (inQuiet(c.time, s.quiet)) { if (r.key === 'bed') return []; t = at(c.time < s.quiet.to ? day : addDays(day, 1), s.quiet.to, s.tz); }
    return t > now ? [{ key: r.key, day, title: titleOf(r, ar), body: lineFor(r.key, day, ar), at: t, route: ROUTE[r.key]!(day) }] : [];
  }))).sort((a, b) => a.at - b.at);
}
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
const fold = (l: string) => { const out: string[] = []; let cur = '', n = 0; for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; } return [...out, cur].join('\r\n'); };
/** Calendar file for the phone's own calendar. Stable UIDs, so importing again replaces the events. */
export function ics(s: Settings, today: Day, last: Day, url: string, ar = true): string {
  const z = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''), days = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//R120//AR', 'CALSCALE:GREGORIAN'];
  for (const r of REMINDERS) { const c = s.reminders[r.key]; if (!c?.on) continue; const train = (r.key === 'workout' || r.key === 'prep'); let first = today; if (train) { if (!s.trainDays.length) continue; while (!s.trainDays.includes(new Date(first + 'T00:00:00Z').getUTCDay())) first = addDays(first, 1); }
    // Asia/Riyadh has no clock changes, so UTC repeats stay right; BYDAY is only used when the UTC day is the same as the local one
    const t = at(first, c.time, s.tz), same = new Date(t).toISOString().slice(0, 10) === first;
    const shift = same ? 0 : new Date(t).toISOString().slice(0, 10) < first ? 6 : 1, by = train ? `;BYDAY=${s.trainDays.map((d) => days[(d + shift) % 7]).join(',')}` : '';
    out.push('BEGIN:VEVENT', `UID:r120-${r.key}@r120`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(t)}`, 'DURATION:PT10M', `RRULE:FREQ=${train ? 'WEEKLY' : 'DAILY'}${by};UNTIL=${z(at(last, '23:59', s.tz))}`, `SUMMARY:${esc(titleOf(r, ar))}`, `URL:${url}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${titleOf(r, ar)}. ${lineFor(r.key, first, ar)}`)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'); }
  return [...out, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
export const DAYS: [number, string, string][] = [[0, 'أحد', 'Sun'], [1, 'إثنين', 'Mon'], [2, 'ثلاثا', 'Tue'], [3, 'أربعا', 'Wed'], [4, 'خميس', 'Thu'], [5, 'جمعة', 'Fri'], [6, 'سبت', 'Sat']];
