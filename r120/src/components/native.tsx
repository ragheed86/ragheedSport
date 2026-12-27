'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dayIn, fmtDay, fmtTime } from '@/lib/dates';
import { useMeasures, useWorld } from '@/lib/data';
import { db, saveSettings } from '@/lib/db';
import { metric } from '@/lib/metrics';
import { inLibrary, libraryError, toLibrary, healthLog, NATIVE, phone, syncHealth, writeHealth, type HealthLog, type RemindState } from '@/lib/native';
import { rings } from '@/lib/remind';
import { landmarker, recMime } from '@/lib/vision';
import { Btn, Check, Note, Num, Row, Sec, Seg, useApp } from './ui';

/** Runs behind every screen of the iPhone app: opens the screen a reminder points to, keeps the ringing schedule current and syncs Apple Health. */
export function NativeHost() {
  const { s, today, now, ar, L } = useApp(), w = useWorld(s, today), steps = useMeasures('steps'), walked = steps?.find((x) => x.day === today)?.value ?? 0, router = useRouter(), last = useRef(''), [again, setAgain] = useState(0), hour = Math.floor(now / 36e5);
  useEffect(() => { const go = () => { void phone<{ route: string }>('launchRoute').then((r) => { if (r.route.startsWith('/')) router.push(r.route); }).catch(() => {}); }; go(); addEventListener('r120-open', go); return () => removeEventListener('r120-open', go); }, [router]);
  useEffect(() => { const f = () => { const light = document.documentElement.dataset.theme === 'light'; void phone('setStyle', { style: light ? 'LIGHT' : 'DARK' }, 'SystemBars').catch(() => {}); }; f(); const o = new MutationObserver(f); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect(); }, []);
  // allowed just now, here or in iPhone Settings: iOS refused the earlier schedule, so send it again
  useEffect(() => { const f = () => { if (document.hidden) return; last.current = ''; setAgain((n) => n + 1); }; addEventListener('r120-allowed', f); document.addEventListener('visibilitychange', f); return () => { removeEventListener('r120-allowed', f); document.removeEventListener('visibilitychange', f); }; }, []);
  // Health: when the app opens or comes back, at most every five minutes
  useEffect(() => { if (!s.consent.health) return; const f = () => { if (!document.hidden && Date.now() - (healthLog()?.at ?? 0) > 3e5) void syncHealth(s); }; f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [s]);
  const edits = useLiveQuery(async () => `${(await db.sessions.toArray()).reduce((n, x) => (x.done ? Math.max(n, x.updatedAt) : n), 0)}|${(await db.measures.where({ metric: 'weight' }).toArray()).reduce((n, x) => (x.source === 'manual' ? Math.max(n, x.updatedAt) : n), 0)}`, []);
  useEffect(() => { if (!s.consent.healthWrite || !edits) return; const t = setTimeout(() => void writeHealth(s).catch(() => {}), 1500); return () => clearTimeout(t); }, [edits, s]);
  useEffect(() => {
    if (!w || !steps) return; const d = w.byDay.get(today), done: string[] = []; if (w.selfieDays.has(today)) done.push(`${today}.photo`); if (d?.status === 'complete') done.push(`${today}.workout`, `${today}.prep`); if (d?.log?.mood) done.push(`${today}.review`); if (walked >= s.stepsGoal) done.push(`${today}.steps`);
    const items = rings(s, w.days.filter((x) => x.day >= today).slice(0, 45).map((x) => ({ day: x.day, training: x.scheduled, off: x.status === 'paused' })), Date.now(), new Set(done), ar).slice(0, 58), key = JSON.stringify([items, done, s.stepsGoal, !!s.consent.health]); if (key === last.current) return;
    const t = setTimeout(() => { last.current = key; void phone<{ scheduled: number }>('remindersSet', { items, done, steps: s.consent.health && s.reminders.steps?.on ? s.stepsGoal : 0, tz: s.tz, snooze: L('ذكّرني بعد ربع ساعة', 'Remind me in 15 min') }).then((r) => { if (r.scheduled < items.length) last.current = ''; dispatchEvent(new Event('r120-rings')); }).catch(() => { last.current = ''; }); }, 800); return () => clearTimeout(t);
  }, [w, s, today, hour, ar, L, again, steps, walked]);
  return null;
}

export function AppleHealth() {
  const { s, L, ar, toast } = useApp(), [log, setLog] = useState<HealthLog | null>(null), [busy, setBusy] = useState(false), [ok, setOk] = useState(true);
  useEffect(() => { const f = () => setLog(healthLog()); f(); addEventListener('r120-health', f); void phone<{ available: boolean }>('healthState').then((x) => setOk(x.available)).catch(() => setOk(false)); return () => removeEventListener('r120-health', f); }, []);
  const consent = async (k: 'health' | 'healthWrite', on: boolean) => { const { [k]: _, ...rest } = s.consent, c = on ? { ...rest, [k]: Date.now() } : rest; await saveSettings({ consent: c }); return { ...s, consent: c }; };
  const run = async (x = s) => { setBusy(true); const r = await syncHealth(x); setBusy(false); toast(!r.ok ? L('ما كملت المزامنة. جرّب مرة تانية.', 'The sync did not finish. Try again.') : r.rows || r.nights ? L(`وصل: ${r.rows} قراءة و${r.nights} نوم.`, `Arrived: ${r.rows} readings, ${r.nights} sleeps.`) : L('ما في شي جديد.', 'Nothing new.')); };
  if (!ok) return <Sec title={L('صحة أبل', 'Apple Health')}><Note tone="warn">{L('صحة أبل مو متوفرة على هالجهاز.', 'Apple Health is not available on this device.')}</Note></Sec>;
  const on = !!s.consent.health, found = Object.entries(log?.found ?? {});
  return <Sec title={L('صحة أبل', 'Apple Health')}><p className="mb-3 text-dim">{L('النوم ومراحله ومرات الاستيقاظ، الوزن، الخطوات، النبض، التنفس، الأكسجين، والتمارين. بينقروا من جوالك وبيضلوا عليه.', 'Sleep with stages and awakenings, weight, steps, heart, breathing, oxygen and workouts. Read on this phone and kept on it.')}</p>
    {on && log && <Row><span>{log.ok ? L('آخر مزامنة ناجحة', 'Last sync worked') : L('آخر محاولة ما كملت', 'Last try did not finish')}<span className="block text-sm text-dim">{L(`جديد أو معدّل: ${log.rows}، نوم: ${log.nights}`, `New or changed: ${log.rows}, sleeps: ${log.nights}`)}</span></span><span className="text-sm">{fmtDay(dayIn(log.at, s.tz), ar, { day: 'numeric', month: 'short' })} {fmtTime(log.at, s.tz)}</span></Row>}
    <Btn kind="slab" className="my-3" disabled={busy} onClick={async () => run(on ? s : await consent('health', true))}>{busy ? L('عم نقرا', 'Reading') : on ? L('زامن هلق', 'Sync now') : L('اربط صحة أبل', 'Connect Apple Health')}</Btn>
    {on && <>{found.length > 0 ? <details><summary className="min-h-11 py-2 underline underline-offset-4">{L('شو وصل لحد الآن؟', 'What has arrived?')}</summary>{found.map(([k, n]) => { const m = metric(k); return <Row key={k} className="min-h-11"><span>{k === 'sleep' ? L('النوم', 'Sleep') : m ? (ar ? m.ar : m.en) : k}</span><span className="text-sm">{n} {k === 'sleep' ? L('ليالي', 'nights') : L('يوم', 'days')}</span></Row>; })}</details>
      : log && <Note tone="warn">{L('ما وصلت ولا قراءة. الآيفون ما بيخبرنا إذا الإذن مقفول. افتح تطبيق صحة، صورتك فوق، التطبيقات، هالتطبيق، وشغّل الكل.', 'Nothing arrived. iPhone does not tell apps when reading is off. Open Health, your picture, Apps, R120, and turn all on.')}</Note>}
      <Check checked={!!s.consent.healthWrite} onChange={async (v) => { const x = await consent('healthWrite', v); if (v) await run(x); }}>{L('اكتب تماريني ووزني بصحة أبل', 'Add my workouts and weight to Apple Health')}<span className="block text-sm text-dim">{L('من هلق ورايح. اللي بتكتبه بإيدك بس، بدون سعرات مخمّنة.', 'From now on. Only what you log yourself, with no guessed calories.')}</span></Check>{log?.writeError && <Note tone="warn">{L('ما انكتبت بصحة أبل. تأكد من إذن الكتابة بتطبيق صحة.', 'Not written. Check the write permission in Health.')}</Note>}
      <Btn kind="text" onClick={() => void consent('health', false)}>{L('وقّف المزامنة', 'Stop syncing')}</Btn></>}
    <h3 className="mt-6 text-lg font-bold">{L('سوار فيتبيت', 'Fitbit band')}</h3><p className="text-dim">{L('السوار بيوصل عن طريق صحة أبل، ومرة وحدة بس:', 'The band arrives through Apple Health. Once only:')}</p><ol className="my-2 list-inside list-decimal leading-loose"><li>{L('افتح تطبيق صحة جوجل على جوالك.', 'Open the Google Health app.')}</li><li>{L('الروابط، بعدها التطبيقات والخدمات.', 'Connections, then Apps and services.')}</li><li>{L('اختار صحة أبل، ابدأ، ووافق.', 'Choose Apple Health, Get started, Agree.')}</li><li>{L('شغّل كل الفئات، وارجع لهون وزامن.', 'Turn on all categories, then come back and sync.')}</li></ol>
    <Note>{L('المزامنة بتصير لما تفتح التطبيق. تغيّر النبض ما بيبعته تطبيق جوجل لصحة أبل.', 'Syncing happens when you open the app. Google does not send HRV to Apple Health.')}</Note></Sec>;
}

/** The daily selfie reminder where the selfie is taken: on or off, its time, and the permission if the phone has not been asked yet. */
export function SelfieReminder() {
  const { s, L } = useApp(), [ask, setAsk] = useState<RemindState['permission']>('granted'), r = s.reminders.photo!, load = useCallback(() => { if (NATIVE) void phone<RemindState>('remindersState').then((x) => setAsk(x.permission)).catch(() => {}); }, []);
  useEffect(() => { load(); document.addEventListener('visibilitychange', load); return () => document.removeEventListener('visibilitychange', load); }, [load]);
  const set = (p: Partial<typeof r>) => saveSettings({ reminders: { ...s.reminders, photo: { ...r, ...p } } }), allow = async () => { if (!NATIVE) return; setAsk((await phone<RemindState>('remindersAsk')).permission); dispatchEvent(new Event('r120-allowed')); };
  return <div className="mb-8 border-y border-line"><div className="flex items-center gap-3"><div className="flex-1"><Check checked={r.on} onChange={async (on) => { await set({ on }); if (on && ask === 'ask') await allow(); }}>{L('ذكّرني بالسلفي كل يوم', 'Remind me every day')}</Check></div><input type="time" aria-label={L('ساعة تذكير السلفي', 'Selfie reminder time')} className="w-32!" value={r.time} onChange={(e) => e.target.value && set({ time: e.target.value })} /></div>
    {r.on && ask === 'ask' && <Btn kind="acid" className="mb-3 w-full" onClick={allow}>{L('اسمح بالتنبيهات حتى يرن', 'Allow notifications so it rings')}</Btn>}{r.on && ask === 'denied' && <><Note tone="warn">{L('التنبيهات مقفولة من إعدادات الآيفون، فما رح يرن.', 'Notifications are off in iPhone Settings, so it will not ring.')}</Note><Btn className="mb-3" onClick={() => void phone('openSettings')}>{L('افتح الإعدادات', 'Open Settings')}</Btn></>}</div>;
}
/** Which photos get a copy in the iPhone's Photos app, and a way to add the ones taken before. */
export function PhotoCopies() {
  const { s, L, toast } = useApp(), [busy, setBusy] = useState(false), [done, setDone] = useState(0), [copied, setCopied] = useState(0);
  useEffect(() => { const f = () => setCopied((n) => n + 1); addEventListener('r120-lib', f); return () => removeEventListener('r120-lib', f); }, []);
  // one photo in memory at a time: only what is needed to find it again is kept
  const left = useLiveQuery(async () => { const l: { id: string; day: string }[] = []; if (s.toPhotos !== 'none') await (s.toPhotos === 'face' ? db.photos.where({ pose: 'face' }) : db.photos.toCollection()).each((p) => { if (!inLibrary(p)) l.push({ id: p.id, day: p.day }); }); return l.sort((a, b) => a.day.localeCompare(b.day)); }, [s.toPhotos, copied]) ?? [];
  const run = async () => { setBusy(true); setDone(0); let n = 0; try { for (const { id } of [...left]) { const p = await db.photos.get(id); if (p) await toLibrary(p, s.tz); setDone(++n); } toast(L(`انحفظت ${n} صورة بألبوم الآيفون.`, `${n} saved to Photos.`)); } catch (e) { toast(libraryError(e, L)); } setBusy(false); };
  return <Sec title={L('ألبوم صور الآيفون', 'iPhone Photos')}><Seg label={L('احفظ نسخة بالألبوم من', 'Also save to Photos')} value={s.toPhotos} onChange={(toPhotos) => saveSettings({ toPhotos })} options={[['face', L('السلفي', 'Selfies')], ['all', L('كل الصور', 'All photos')], ['none', L('ولا شي', 'None')]]} />
    {left.length > 0 && <Btn disabled={busy} onClick={run}>{busy ? L(`عم نضيف: ${done}`, `Adding: ${done}`) : L(`ضيف صورك السابقة للألبوم: ${left.length}`, `Add earlier photos: ${left.length}`)}</Btn>}
    <Note>{L('النسخة اللي بالألبوم بتصير متل أي صورة على جوالك: إذا صور آي كلاود شغّالة عندك، بتنرفع معها. وإذا حذفتها من هون، ما بتنحذف من الألبوم.', 'A copy in Photos is like any other picture: if iCloud Photos is on, it is uploaded too. Deleting it here does not delete it there.')}</Note></Sec>;
}
export function PhoneReminders() {
  const { s, L, ar, toast } = useApp(), [st, setSt] = useState<RemindState | null>(null), load = useCallback(() => void phone<RemindState>('remindersState').then(setSt).catch(() => {}), []);
  useEffect(() => { load(); addEventListener('r120-rings', load); document.addEventListener('visibilitychange', load); return () => { removeEventListener('r120-rings', load); document.removeEventListener('visibilitychange', load); }; }, [load]);
  if (!st) return null;
  return <div className="mt-4">{st.permission === 'ask' && <Btn kind="slab" onClick={async () => { setSt(await phone<RemindState>('remindersAsk')); dispatchEvent(new Event('r120-allowed')); }}>{L('فعّل التنبيهات', 'Turn on notifications')}</Btn>}
    {st.permission === 'denied' && <><Note tone="warn">{L('التنبيهات مقفولة لهالتطبيق من إعدادات الآيفون.', 'Notifications are off for this app in iPhone Settings.')}</Note><Btn onClick={() => void phone('openSettings')}>{L('افتح الإعدادات', 'Open Settings')}</Btn></>}
    {st.permission === 'granted' && <><Row><span>{L('تنبيهات مجدولة على جوالك', 'Scheduled on this phone')}{st.next > 0 && <span className="block text-sm text-dim">{L('الجاي', 'Next')}: {fmtDay(dayIn(st.next, s.tz), ar, { weekday: 'long' })} {fmtTime(st.next, s.tz)}</span>}</span><Num className="text-3xl">{st.waiting}</Num></Row><Btn onClick={async () => { await phone('remindersTest', { title: L('التنبيهات شغّالة', 'Notifications work'), seconds: 5 }); toast(L('اطلع من التطبيق، رح يرن بعد 5 ثواني.', 'Leave the app; it rings in 5 seconds.')); }}>{L('جرّب التنبيه', 'Try one')}</Btn></>}
    <Note>{L('بترن والتطبيق مسكّر، بدون نت. إذا خلصت الشي قبل موعده، بينلغى تنبيهه لحاله. واللي بيوقع بساعات الهدوء بينتظر لآخرها.', 'They ring while the app is closed, without internet. Finish something early and its reminder is cancelled. One inside quiet hours waits until they end.')}</Note>{s.reminders.steps?.on && <Note>{L('تنبيه الخطوات بينلغى لحاله إذا وصلت هدفك. والتطبيق مسكّر، الآيفون بيقرر إيمتا يعطينا الخطوات، والسوار ممكن يتأخر، فممكن يرن وإنت خالص.', 'The steps reminder is cancelled once you reach the goal. While the app is closed iPhone decides when it shares steps, and the band can be late, so it may still ring.')}</Note>}</div>;
}
/** A self-check the person can run on their own phone: the parts a simulator or a browser can't vouch for. */
export function PhoneCheck() {
  const { L } = useApp(), [res, setRes] = useState<[string, boolean][] | null>(null), [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true); const out: [string, boolean][] = [], t = async (n: string, f: () => unknown) => { let ok = false; try { ok = !!(await f()); } catch { /* shown as not working */ } out.push([n, ok]); setRes([...out]); };
    await t(L('محرّك تصحيح الحركة', 'Form engine'), async () => { const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d')!.fillRect(0, 0, 256, 256); const r = (await landmarker('IMAGE')).detect(c), ok = r.landmarks.length === 0; r.close?.(); return ok; });
    await t(L('تسجيل الفيديو', 'Video recording'), () => recMime()?.startsWith('video/mp4') && HTMLCanvasElement.prototype.captureStream);
    await t(L('تسجيل الصوت', 'Voice recording'), () => recMime(true)); await t(L('الكاميرا متاحة', 'Camera present'), async () => (await navigator.mediaDevices.enumerateDevices()).some((d) => d.kind === 'videoinput'));
    await t(L('النسخة المشفّرة', 'Encrypted backup'), () => crypto.subtle && isSecureContext); await t(L('صحة أبل', 'Apple Health'), async () => (await phone<{ available: boolean }>('healthState')).available); await t(L('التنبيهات', 'Notifications'), async () => (await phone<RemindState>('remindersState')).permission === 'granted'); setBusy(false);
  };
  return <Sec title={L('فحص الجهاز', 'Device check')}><p className="mb-3 text-dim">{L('بيتأكد إن كل شي شغّال على جوالك. ما بيفتح الكاميرا وما بيحفظ شي.', 'Checks that everything works on this phone. It opens no camera and saves nothing.')}</p><Btn disabled={busy} onClick={run}>{busy ? L('عم نفحص', 'Checking') : L('افحص جوالي', 'Check my phone')}</Btn>{res?.map(([n, ok]) => <Row key={n} className="min-h-11"><span>{n}</span><b className={ok ? 'text-good' : 'text-hotx'}>{ok ? L('شغّال', 'Works') : L('مو شغّال', 'Not working')}</b></Row>)}{res && !busy && <p className="mt-3 text-sm text-dim" role="status">{L('خلص الفحص.', 'Check finished.')}</p>}</Sec>;
}
export { NATIVE };
