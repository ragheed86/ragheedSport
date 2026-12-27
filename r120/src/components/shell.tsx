'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { db, getSettings, saveSettings, todayOf } from '@/lib/db';
import { fmtTime } from '@/lib/dates';
import { NATIVE, unlock as faceId } from '@/lib/native';
import { REMINDERS, ROUTE, due, lineFor, titleOf } from '@/lib/remind';
import { NativeHost } from './native';
import { useMeasures, useWorld } from '@/lib/data';
import { inRounds } from '@/lib/today';
import { AppCtx, Btn, cx, useApp, type Ctx } from './ui';
import { MODULES, SETTINGS, TABS, tabOf } from '@/lib/nav';
import { Logo } from './brand';
import { Icon } from './icons';

export function App({ children }: { children: ReactNode }) {
  const s = useLiveQuery(getSettings, []), [now, setNow] = useState(0), [msg, setMsg] = useState(''), t = useRef<ReturnType<typeof setTimeout>>(undefined), path = usePathname(), router = useRouter();
  useEffect(() => { const f = () => setNow(Date.now()); f(); const i = setInterval(f, 20000); document.addEventListener('visibilitychange', f); return () => { clearInterval(i); document.removeEventListener('visibilitychange', f); }; }, []);
  const toast = useCallback((m: string) => { setMsg(m); clearTimeout(t.current); t.current = setTimeout(() => setMsg(''), 4500); }, []);
  const today = s && now ? todayOf(s) : '';
  const ctx = useMemo<Ctx | null>(() => (s && today ? { s, ar: s.lang === 'ar', today, now, toast, L: (a, e) => (s.lang === 'ar' ? a : e) } : null), [s, today, now, toast]);
  useEffect(() => { if (!s) return; const h = document.documentElement, mq = matchMedia('(prefers-color-scheme: light)'); const f = () => { h.dataset.theme = s.theme === 'system' ? (mq.matches ? 'light' : 'dark') : s.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', h.dataset.theme === 'light' ? '#f5f2ea' : '#101211'); }; h.lang = s.lang; h.dir = s.lang === 'ar' ? 'rtl' : 'ltr'; h.classList.toggle('rm', s.reduceMotion); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [s]);
  useEffect(() => { const f = () => document.documentElement.classList.toggle('privacy', document.hidden); document.addEventListener('visibilitychange', f); const h = () => document.documentElement.classList.add('privacy'); addEventListener('pagehide', h); addEventListener('pageshow', f); return () => { document.removeEventListener('visibilitychange', f); removeEventListener('pagehide', h); removeEventListener('pageshow', f); }; }, []);
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}); if (process.env.NODE_ENV === 'production' && !NATIVE) navigator.serviceWorker?.register(`${process.env.NEXT_PUBLIC_BASE}/sw.js`).catch(() => {}); }, []);
  // Only the stored state decides which side of the first run is shown. Moving from the form itself could arrive before the state did, and bounce back.
  useEffect(() => { if (!s) return; if (!s.onboarded && path !== '/onboarding/') router.replace('/onboarding/' + location.hash); if (s.onboarded && path === '/onboarding/') router.replace('/'); }, [s, path, router]);
  if (!ctx || (!s!.onboarded && path !== '/onboarding/')) return <div className="grid min-h-dvh place-items-center"><Logo className="text-[64px]" /></div>;
  const bare = path === '/onboarding/' || path.startsWith('/play') || path.startsWith('/rounds') || path.startsWith('/coach-cam');
  return <AppCtx.Provider value={ctx}><MotionConfig reducedMotion={s!.reduceMotion ? 'always' : 'user'}><Lock><div className={bare ? '' : 'lg:ps-60'}>{!bare && <Nav path={path} />}<main className={bare ? '' : 'mx-auto max-w-6xl pb-[calc(env(safe-area-inset-bottom)+150px)] lg:pb-16'}>{children}</main>{!bare && <Bars path={path} />}</div></Lock>{NATIVE && s!.onboarded && <NativeHost />}
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+168px)] z-50 lg:start-auto lg:w-96">{msg && <p className="rounded-2xl bg-fg p-4 font-medium text-bg">{msg}</p>}</div></MotionConfig></AppCtx.Provider>;
}
function Nav({ path }: { path: string }) {
  const { L, ar } = useApp(), cur = tabOf(path);
  return <nav aria-label={L('التنقل', 'Navigation')} className="fixed z-40 border-line bg-bg max-lg:inset-x-0 max-lg:bottom-0 max-lg:rounded-t-[22px] max-lg:border-t max-lg:pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:start-0 lg:w-60 lg:overflow-y-auto lg:border-e lg:p-5">
    <Logo className="mb-6 hidden! text-5xl lg:inline-flex!" />
    <ul className="flex lg:block">{TABS.map((t) => { const on = cur === t.href; return <li key={t.href} className="flex-1"><Link href={t.href} aria-current={on ? 'page' : undefined} className={cx('flex min-h-[70px] flex-col items-center justify-center gap-1 text-[13px] lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:text-base', on ? 'font-bold text-hotx' : 'text-fg')}><Icon name={t.icon} on={on} size={27} />{ar ? t.ar : t.en}</Link></li>; })}</ul>
    <ul className="mt-6 hidden border-t border-line pt-4 lg:block">{[...MODULES, SETTINGS].map((m) => <li key={m.href}><Link href={m.href} aria-current={path === m.href ? 'page' : undefined} className={cx('block py-1.5 text-[15px]', path === m.href ? 'font-bold text-hotx' : 'text-dim')}>{ar ? m.ar : m.en}</Link></li>)}</ul></nav>;
}
/** What floats above the tabs: a workout left open, seen from anywhere, and the reminder that is due. */
function Bars({ path }: { path: string }) {
  const { L } = useApp(), live = useLiveQuery(async () => (await db.sessions.toArray()).find((x) => x.end === null) ?? null, []);
  return <div className="noprint pointer-events-none fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+78px)] z-30 grid gap-2 lg:inset-x-auto lg:end-6 lg:bottom-6 lg:w-96">{live && path !== '/' && path !== '/workout/' && <Link href={inRounds(live.template) ? '/rounds/' : '/play/'} className="pointer-events-auto flex min-h-14 items-center gap-3 rounded-2xl border-[1.5px] border-hot bg-bg px-4 font-bold"><Icon name="play" on size={20} className="text-hotx rtl:-scale-x-100" />{L('كمّل التمرين المفتوح', 'Resume the open workout')}</Link>}<Reminders /></div>;
}
/** A screen cover, not encryption: the phone's own passcode does the real protecting. Uses Face ID through a passkey kept on this device. */
function Lock({ children }: { children: ReactNode }) {
  const { s, L, toast } = useApp(), [open, setOpen] = useState(!s.lock), away = useRef(0);
  useEffect(() => { if (!s.lock) { setOpen(true); return; } const f = () => { if (document.hidden) away.current = Date.now(); else if (away.current && Date.now() - away.current > 60000) setOpen(false); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [s.lock]);
  const ask = useRef(() => {}); useEffect(() => { if (NATIVE && !open && !document.hidden) ask.current(); }, [open]);
  if (open) return children;
  const unlock = async () => { try { if (NATIVE) { if (!(await faceId(L('افتح سجلاتك', 'Open your records')))) throw Error('no'); setOpen(true); return; } const id = localStorage.getItem('r120-key'); if (!id) throw Error('key'); await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: Uint8Array.from(atob(id), (c) => c.charCodeAt(0)), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } }); setOpen(true); } catch { toast(L('ما انفتح القفل. جرّب مرة تانية.', 'Not unlocked. Try again.')); } };
  ask.current = () => void unlock();
  return <div className="grid min-h-dvh place-items-center p-6 text-center"><div><Logo className="text-[84px]" /><Btn kind="slab" className="mt-8 w-full" onClick={unlock}>{L('افتح ببصمة الوجه', 'Unlock')}</Btn></div></div>;
}
export async function makeLock(reason: string) {
  if (NATIVE) { if (!(await faceId(reason))) throw Error('none'); await saveSettings({ lock: true }); return; }
  const c = (await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'R120' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'R120', displayName: 'R120' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } })) as PublicKeyCredential | null;
  if (!c) throw Error('none'); localStorage.setItem('r120-key', btoa(String.fromCharCode(...new Uint8Array(c.rawId)))); await saveSettings({ lock: true });
}
/** Reminders inside the app. A web app can't wake a closed phone without a server, so the phone's calendar does that part (Settings). */
function Reminders() {
  const { s, today, now, L, ar } = useApp(), w = useWorld(s, today), walked = useMeasures('steps')?.find((x) => x.day === today)?.value ?? 0, [st, setSt] = useState<{ fired: string[]; snoozed: Record<string, number> }>({ fired: [], snoozed: {} });
  useEffect(() => { try { setSt({ fired: [], snoozed: {}, ...JSON.parse(localStorage.getItem('r120-rem') ?? '{}') }); } catch {} }, []);
  const save = (n: typeof st) => { setSt(n); localStorage.setItem('r120-rem', JSON.stringify({ fired: n.fired.slice(-20), snoozed: Object.fromEntries(Object.entries(n.snoozed).slice(-10)) })); };
  if (!w) return null; const d = w.byDay.get(today), done = new Set<string>(); if (w.selfieDays.has(today)) done.add('photo'); if (d?.status === 'complete') { done.add('workout'); done.add('prep'); } if (d?.log?.mood) done.add('review'); if (walked >= s.stepsGoal) done.add('steps');
  const x = due(s, today, now, { done, fired: new Set(st.fired), snoozed: st.snoozed, training: !!d?.scheduled && d.status !== 'paused', clock: fmtTime(now, s.tz) }).at(-1); if (!x) return null;
  const r = REMINDERS.find((q) => q.key === x.key)!, k = `${x.day}:${x.key}`, href = ROUTE[r.key]!(today);
  return <aside aria-label={L('تذكير', 'Reminder')} className="pointer-events-auto flex items-center gap-1 rounded-2xl bg-fg px-4 text-bg"><Link href={href} onClick={() => save({ ...st, fired: [...st.fired, k] })} className="flex min-h-14 flex-1 flex-col justify-center py-2 leading-snug"><b>{titleOf(r, ar)}</b><span className="text-[15px]">{lineFor(r.key, x.day, ar)}</span></Link><button type="button" className="min-h-14 px-3 underline" onClick={() => save({ ...st, snoozed: { ...st.snoozed, [k]: Date.now() + 15 * 6e4 } })}>{L('بعد ربع ساعة', 'In 15 min')}</button><button type="button" className="min-h-14 px-3 underline" onClick={() => save({ ...st, fired: [...st.fired, k] })}>{L('تم', 'Done')}</button></aside>;
}
