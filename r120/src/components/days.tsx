'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db, saveDay, getSettings, saveSettings } from '@/lib/db';
import { addDays, fmtDay, range, type Day } from '@/lib/dates';
import { missedInARow } from '@/lib/challenge';
import type { DayView, World } from '@/lib/data';
import type { DayLog, DayStatus } from '@/lib/types';
import { Btn, Check, cx, Field, Img, Input, Note, Num, Seg, Sheet, useApp } from './ui';
export const STATUS: Record<DayStatus, [string, string, string]> = { complete: ['مكتمل', 'Complete', 'bg-good'], partial: ['جزئي', 'Partial', 'bg-warn'], rest: ['راحة', 'Rest', 'bg-dim'], missed: ['فائت', 'Missed', 'bg-bad'], upcoming: ['جاي', 'Upcoming', 'bg-transparent'], paused: ['إيقاف', 'Paused', 'bg-transparent'], open: ['اليوم', 'Today', 'bg-fg'] };
/** The 120 days as one strip of film. Frames show that day's front photo; the bar below is the day's state, the thick frame is only the selection. */
export function Filmstrip({ days, sel, onSel }: { days: DayView[]; sel: Day; onSel: (d: Day) => void }) {
  const { today, ar, L, s } = useApp(), box = useRef<HTMLDivElement>(null), [win, setWin] = useState<[number, number]>([0, 0]);
  useEffect(() => { const el = box.current?.querySelector<HTMLElement>(`[data-day="${sel}"]`), b = box.current; if (el && b) b.scrollBy({ left: el.getBoundingClientRect().left + el.offsetWidth / 2 - (b.getBoundingClientRect().left + b.clientWidth / 2), behavior: 'instant' as ScrollBehavior }); }, [sel, days.length]);
  useEffect(() => { const b = box.current; if (!b) return; const f = () => { const i = Math.floor(Math.abs(b.scrollLeft) / 68); setWin([Math.max(0, i - 4), i + Math.ceil(b.clientWidth / 68) + 4]); }; f(); b.addEventListener('scroll', f, { passive: true }); return () => b.removeEventListener('scroll', f); }, [days.length]);
  const from = days[win[0]]?.day ?? '', to = days[Math.min(win[1], days.length - 1)]?.day ?? '', photos = useLiveQuery(async () => new Map((await db.photos.where('day').between(from, to, true, true).toArray()).sort((a) => (a.pose === 'front' ? 1 : -1)).map((p) => [p.day, p])), [from, to]);
  return <div ref={box} className="noscroll flex gap-2 overflow-x-auto px-5 py-3 lg:px-10" role="listbox" aria-label={L('أيام التحدي', 'Challenge days')}>{days.map((d) => { const p = photos?.get(d.day), on = d.day === sel, st = STATUS[d.status];
    return <button key={d.day} data-day={d.day} type="button" role="option" aria-selected={on} aria-label={`${L('اليوم', 'Day')} ${d.n}${L('، ', ', ')}${fmtDay(d.day, ar)}${L('، ', ', ')}${ar ? st[0] : st[1]}`} onClick={() => onSel(d.day)} className={cx('relative h-24 w-15 shrink-0 overflow-hidden rounded-xl bg-raise', p && 'text-[#f5f2ea]', on ? 'outline-3 outline-offset-1 outline-hot' : '', d.day > today && 'opacity-60')}>
      {p && <Img media={p.media} alt="" hidden={s.hidePhotos || p.hidden} className="absolute inset-0 size-full object-cover grayscale" />}<Num className={cx('absolute start-2 top-2 text-2xl', p && '[text-shadow:0_0_6px_#000]')}>{d.n}</Num>{s.challenge.assessments.includes(d.n) && <span className="absolute end-1.5 top-2 size-2 rounded-full bg-hot" />}<span className={cx('absolute inset-x-2 bottom-2 h-1.5 rounded-full', st[2])} /></button>; })}</div>;
}
/** Everything about one day can be corrected here. */
export function DaySheet({ day, onClose, view }: { day: Day | null; onClose: () => void; view?: DayView }) {
  const { L, ar, s, today, toast } = useApp(), log = useLiveQuery(async () => (day ? ((await db.days.get({ day })) ?? null) : null), [day]), set = (p: Partial<DayLog>) => day && void saveDay(day, p), scale = (k: 'energy' | 'soreness' | 'stress' | 'mood', a: string, e: string) => <Seg label={L(a, e)} value={log?.[k] ?? 0} onChange={(v) => set({ [k]: v || undefined })} options={[[0, L(a, e) + ':'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]} />;
  const test = view && s.challenge.assessments.includes(view.n);
  return <Sheet open={!!day} onClose={onClose} title={day ? fmtDay(day, ar) : ''}>{day && log !== undefined && <>
    <Seg wrap label={L('حالة اليوم', 'Day state')} value={log?.status ?? 'auto'} onChange={(v) => set({ status: v === 'auto' ? null : v })} options={[['auto', L('تلقائي', 'Automatic')], ['complete', L('مكتمل', 'Complete')], ['partial', L('جزئي', 'Partial')], ['rest', L('راحة', 'Planned rest')], ['missed', L('فائت', 'Missed')], ...(day > today ? [['upcoming', L('جاي', 'Upcoming')] as const] : [])]} />
    {scale('energy', 'الطاقة', 'Energy')}{scale('mood', 'المزاج', 'Mood')}{scale('soreness', 'وجع العضلات', 'Soreness')}{scale('stress', 'الضغط', 'Stress')}
    <Field label={L('ملاحظة', 'Note')}><textarea rows={2} defaultValue={log?.note} onBlur={(e) => set({ note: e.target.value })} /></Field>
    <Check checked={!!log?.rest} onChange={(rest) => set({ rest })}>{L('يوم راحة مخطط', 'Planned rest day')}</Check>
    {view?.scheduled && day >= today && <Field label={L('انقل التمرين ليوم تاني', 'Move the workout')}><input type="date" min={today} defaultValue={log?.movedTo} onChange={(e) => { set({ movedTo: e.target.value || undefined }); toast(L('انتقل التمرين.', 'Workout moved.')); }} /></Field>}
    {test && <div className="mt-5 border-t border-line pt-4"><b>{L(`اختبار اليوم ${view.n}`, `Day ${view.n} assessment`)}</b><Seg label={L('الاختبار', 'Assessment')} value={log?.assessment ?? 'open'} onChange={(v) => set({ assessment: v === 'open' ? undefined : v })} options={[['open', L('لسا', 'Open')], ['done', L('عملته', 'Done')], ['deferred', L('أجّلته', 'Deferred')]]} />{log?.assessment === 'deferred' && <Input label={L('السبب، إذا بدك', 'Reason, optional')} defaultValue={log.reason} onBlur={(e) => set({ reason: e.target.value })} />}</div>}
  </>}</Sheet>;
}
/** The Comeback. Shows what was last achieved, and changes nothing until an option is picked and confirmed. */
export function Comeback({ w }: { w: World }) {
  const { s, L, ar, today, toast } = useApp(), [pick, set] = useState<'light' | 'move' | 'go' | null>(null), [hide, setHide] = useState(''); useEffect(() => setHide(localStorage.getItem('r120-cb') ?? ''), []);
  const past = w.days.filter((d) => d.day < today), n = missedInARow(past), last = [...w.sessions].filter((x) => x.done).sort((a, b) => (a.day < b.day ? 1 : -1))[0], end = () => { localStorage.setItem('r120-cb', today); setHide(today); };
  if (n < s.comebackAfter || hide === today || w.byDay.get(today)?.status === 'complete') return null;
  const yes = async () => { if (pick === 'light') { localStorage.setItem('r120-light', today); toast(L('تمرين اليوم صار خفيف.', 'Today is a lighter session.')); } if (pick === 'move') { let d = addDays(today, 1); while (w.byDay.get(d)?.scheduled) d = addDays(d, 1); await saveDay(today, { movedTo: d }); toast(L(`انتقل تمرين اليوم إلى ${fmtDay(d, true)}.`, `Moved to ${fmtDay(d, false)}.`)); } end(); };
  return <section className="mx-5 my-6 rounded-3xl border-[1.5px] border-hot p-5 lg:mx-10"><h2 className="text-2xl font-bold">{L('رجعتك محسوبة', 'Welcome back')}</h2><p className="mt-1">{last ? L(`آخر تمرين كان ${fmtDay(last.day, ar)}. كل سجلك مكانه، وما في تمارين متراكمة عليك.`, `Your last workout was ${fmtDay(last.day, false)}. Your history is intact and nothing has piled up.`) : L('كل شي مكانه، وما في تمارين متراكمة عليك.', 'Everything is in place and nothing has piled up.')}</p>
    <Seg wrap label={L('كيف بدك ترجع', 'How to return')} value={pick ?? ('' as never)} onChange={set} options={[['light', L('تمرين خفيف اليوم', 'Lighter today')], ['move', L('انقله لأقرب يوم فاضي', 'Reschedule')], ['go', L('كمّل متل الخطة', 'Continue as planned')]]} />{pick && <Btn kind="acid" onClick={yes}>{L('ثبّت الاختيار', 'Confirm')}</Btn>}</section>;
}
export const lightToday = (today: Day) => typeof localStorage !== 'undefined' && localStorage.getItem('r120-light') === today;
export { getSettings, saveSettings, range, Note };
