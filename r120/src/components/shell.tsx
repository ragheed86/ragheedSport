'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { db, getSettings, saveSettings, todayOf } from '@/lib/db';
import { fmtTime } from '@/lib/dates';
import { NATIVE, unlock as faceId } from '@/lib/native';
import { REMINDERS, ROUTE, due } from '@/lib/remind';
import { NativeHost } from './native';
import { useWorld } from '@/lib/data';
import { AppCtx, Btn, cx, useApp, type Ctx } from './ui';
import { Icon, type IconName } from './icons';

export const TABS: { href: string; ar: string; en: string; icon: IconName }[] = [{ href: '/', ar: 'اليوم', en: 'Today', icon: 'day' }, { href: '/workout/', ar: 'التمرين', en: 'Workout', icon: 'bell' }, { href: '/camera/', ar: 'الكاميرا', en: 'Camera', icon: 'eye' }, { href: '/transformation/', ar: 'التحوّل', en: 'Transformation', icon: 'film' }, { href: '/more/', ar: 'المزيد', en: 'More', icon: 'grid' }];
export const MODULES: { href: string; ar: string; en: string; hint: string; words: string }[] = [
  { href: '/skills/', ar: 'شجرة المهارات', en: 'Skill tree', hint: 'كيتل بيل، حبل، عقلة', words: 'skills rope pull-up kettlebell حبل عقلة' }, { href: '/library/', ar: 'مكتبة التمارين', en: 'Exercise library', hint: 'بحث وفلترة', words: 'movekit exercises تمرين' },
  { href: '/body/', ar: 'الجسم والقياسات', en: 'Body', hint: 'وزن، خصر، قياسات', words: 'weight waist measurements وزن خصر' }, { href: '/sleep/', ar: 'النوم', en: 'Sleep', hint: 'ساعات وتقطّع', words: 'sleep naps stages استيقاظ قيلولة' }, { href: '/health/', ar: 'ربط الصحة والاستيراد', en: 'Health data', hint: 'جوجل، أبل، ملفات', words: 'google apple fitbit whoop import csv steps خطوات استيراد' },
  { href: '/analytics/', ar: 'التحليل والتوقعات', en: 'Analytics', hint: 'أنا بعد شهر، والانضباط', words: 'future me discipline forecast توقع انضباط علاقات' }, { href: '/coach/', ar: 'اسأل المدرب', en: 'Coach', hint: 'جواب من سجلاتك', words: 'ask سؤال' }, { href: '/reports/', ar: 'التقارير', en: 'Reports', hint: 'أسبوعي وشهري', words: 'pdf csv json export تصدير' },
  { href: '/habits/', ar: 'العادات والمكافآت', en: 'Habits and rewards', hint: 'نقاط ومستويات', words: 'xp achievements إنجازات' }, { href: '/nutrition/', ar: 'التغذية', en: 'Nutrition', hint: 'وجبات، ماء، بروتين', words: 'meals water protein أكل' }, { href: '/experiments/', ar: 'تجربة اليوم', en: 'Daily experiment', hint: 'متغيّر واحد', words: 'experiment hypothesis' },
  { href: '/journal/', ar: 'المذكرات الصوتية', en: 'Voice journal', hint: 'بعد التمرين', words: 'audio voice صوت' }, { href: '/content/', ar: 'استوديو المحتوى', en: 'Content studio', hint: 'مقاطع وجدول', words: 'publish video caption نشر فيديو' }, { href: '/documentary/', ar: 'الفيلم الشخصي', en: 'Personal documentary', hint: 'أربع فصول', words: 'film story وثائقي' },
  { href: '/plan/', ar: 'خطة 120 يوم', en: '120-day plan', hint: 'مراحل، إيقاف، اختبارات', words: 'calendar pause phases assessment تقويم' }, { href: '/settings/', ar: 'الإعدادات والخصوصية', en: 'Settings and privacy', hint: 'لغة، تذكير، نسخة احتياطية', words: 'backup reminders theme language privacy lock قفل تذكير' }];

export function App({ children }: { children: ReactNode }) {
  const s = useLiveQuery(getSettings, []), [now, setNow] = useState(0), [msg, setMsg] = useState(''), t = useRef<ReturnType<typeof setTimeout>>(undefined), path = usePathname(), router = useRouter();
  useEffect(() => { const f = () => setNow(Date.now()); f(); const i = setInterval(f, 20000); document.addEventListener('visibilitychange', f); return () => { clearInterval(i); document.removeEventListener('visibilitychange', f); }; }, []);
  const toast = useCallback((m: string) => { setMsg(m); clearTimeout(t.current); t.current = setTimeout(() => setMsg(''), 4500); }, []);
  const today = s && now ? todayOf(s) : '';
  const ctx = useMemo<Ctx | null>(() => (s && today ? { s, ar: s.lang === 'ar', today, now, toast, L: (a, e) => (s.lang === 'ar' ? a : e) } : null), [s, today, now, toast]);
  useEffect(() => { if (!s) return; const h = document.documentElement, mq = matchMedia('(prefers-color-scheme: light)'); const f = () => { h.dataset.theme = s.theme === 'system' ? (mq.matches ? 'light' : 'dark') : s.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', h.dataset.theme === 'light' ? '#f4f1e8' : '#111211'); }; h.lang = s.lang; h.dir = s.lang === 'ar' ? 'rtl' : 'ltr'; h.classList.toggle('rm', s.reduceMotion); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [s]);
  useEffect(() => { const f = () => document.documentElement.classList.toggle('privacy', document.hidden); document.addEventListener('visibilitychange', f); const h = () => document.documentElement.classList.add('privacy'); addEventListener('pagehide', h); addEventListener('pageshow', f); return () => { document.removeEventListener('visibilitychange', f); removeEventListener('pagehide', h); removeEventListener('pageshow', f); }; }, []);
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}); if (process.env.NODE_ENV === 'production' && !NATIVE) navigator.serviceWorker?.register(`${process.env.NEXT_PUBLIC_BASE}/sw.js`).catch(() => {}); }, []);
  // Only the stored state decides which side of the first run is shown. Moving from the form itself could arrive before the state did, and bounce back.
  useEffect(() => { if (!s) return; if (!s.onboarded && path !== '/onboarding/') router.replace('/onboarding/' + location.hash); if (s.onboarded && path === '/onboarding/') router.replace('/'); }, [s, path, router]);
  if (!ctx || (!s!.onboarded && path !== '/onboarding/')) return <div className="grid min-h-dvh place-items-center"><span className="num text-[34vw] text-line">120</span></div>;
  const bare = path === '/onboarding/' || path.startsWith('/play') || path.startsWith('/rounds') || path.startsWith('/coach-cam');
  return <AppCtx.Provider value={ctx}><MotionConfig reducedMotion={s!.reduceMotion ? 'always' : 'user'}><Lock><div className={bare ? '' : 'lg:ps-60'}>{!bare && <Nav path={path} />}<main className={bare ? '' : 'mx-auto max-w-6xl pb-[calc(env(safe-area-inset-bottom)+104px)] lg:pb-16'}>{children}</main>{!bare && <Reminders />}</div></Lock>{NATIVE && s!.onboarded && <NativeHost />}
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+136px)] z-50 lg:start-auto lg:w-96">{msg && <p className="bg-fg p-4 font-medium text-bg">{msg}</p>}</div></MotionConfig></AppCtx.Provider>;
}
function Nav({ path }: { path: string }) {
  const { L, ar } = useApp(), on = (h: string) => (h === '/' ? path === '/' : h === '/more/' ? MODULES.some((m) => path.startsWith(m.href)) || path === h : path.startsWith(h));
  return <nav aria-label={L('التنقل', 'Navigation')} className="fixed z-40 border-line bg-bg max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:start-0 lg:w-60 lg:overflow-y-auto lg:border-e lg:p-5">
    <span className="num mb-6 hidden text-5xl lg:block">R120</span>
    <ul className="flex lg:block">{TABS.map((t) => <li key={t.href} className="flex-1"><Link href={t.href} aria-current={on(t.href) ? 'page' : undefined} className={cx('flex min-h-16 flex-col items-center justify-center gap-0.5 text-[13px] lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:text-base', on(t.href) ? 'font-bold text-fg' : 'text-dim')}><Icon name={t.icon} on={on(t.href)} />{ar ? t.ar : t.en}</Link></li>)}</ul>
    <ul className="mt-6 hidden border-t border-line pt-4 lg:block">{MODULES.map((m) => <li key={m.href}><Link href={m.href} aria-current={path === m.href ? 'page' : undefined} className={cx('block py-1.5 text-[15px]', path === m.href ? 'font-bold text-hotx' : 'text-dim')}>{ar ? m.ar : m.en}</Link></li>)}</ul></nav>;
}
/** A screen cover, not encryption: the phone's own passcode does the real protecting. Uses Face ID through a passkey kept on this device. */
function Lock({ children }: { children: ReactNode }) {
  const { s, L, toast } = useApp(), [open, setOpen] = useState(!s.lock), away = useRef(0);
  useEffect(() => { if (!s.lock) { setOpen(true); return; } const f = () => { if (document.hidden) away.current = Date.now(); else if (away.current && Date.now() - away.current > 60000) setOpen(false); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [s.lock]);
  const ask = useRef(() => {}); useEffect(() => { if (NATIVE && !open && !document.hidden) ask.current(); }, [open]);
  if (open) return children;
  const unlock = async () => { try { if (NATIVE) { if (!(await faceId(L('افتح سجلاتك', 'Open your records')))) throw Error('no'); setOpen(true); return; } const id = localStorage.getItem('r120-key'); if (!id) throw Error('key'); await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: Uint8Array.from(atob(id), (c) => c.charCodeAt(0)), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } }); setOpen(true); } catch { toast(L('ما انفتح القفل. جرّب مرة تانية.', 'Not unlocked. Try again.')); } };
  ask.current = () => void unlock();
  return <div className="grid min-h-dvh place-items-center p-6 text-center"><div><span className="num block text-[40vw] lg:text-[240px]">120</span><Btn kind="slab" className="mt-8 w-full" onClick={unlock}>{L('افتح ببصمة الوجه', 'Unlock')}</Btn></div></div>;
}
export async function makeLock(reason: string) {
  if (NATIVE) { if (!(await faceId(reason))) throw Error('none'); await saveSettings({ lock: true }); return; }
  const c = (await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'R120' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'R120', displayName: 'R120' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } })) as PublicKeyCredential | null;
  if (!c) throw Error('none'); localStorage.setItem('r120-key', btoa(String.fromCharCode(...new Uint8Array(c.rawId)))); await saveSettings({ lock: true });
}
/** Reminders inside the app. A web app can't wake a closed phone without a server, so the phone's calendar does that part (Settings). */
function Reminders() {
  const { s, today, now, L, ar } = useApp(), w = useWorld(s, today), [st, setSt] = useState<{ fired: string[]; snoozed: Record<string, number> }>({ fired: [], snoozed: {} });
  useEffect(() => { try { setSt({ fired: [], snoozed: {}, ...JSON.parse(localStorage.getItem('r120-rem') ?? '{}') }); } catch {} }, []);
  const save = (n: typeof st) => { setSt(n); localStorage.setItem('r120-rem', JSON.stringify({ fired: n.fired.slice(-20), snoozed: Object.fromEntries(Object.entries(n.snoozed).slice(-10)) })); };
  if (!w) return null; const d = w.byDay.get(today), done = new Set<string>(); if (w.selfieDays.has(today)) done.add('photo'); if (d?.status === 'complete') { done.add('workout'); done.add('prep'); } if (d?.log?.mood) done.add('review');
  const x = due(s, today, now, { done, fired: new Set(st.fired), snoozed: st.snoozed, training: !!d?.scheduled || (s.dailyKb && !!d && d.status !== 'paused'), clock: fmtTime(now, s.tz) }).at(-1); if (!x) return null;
  const r = REMINDERS.find((q) => q.key === x.key)!, k = `${x.day}:${x.key}`, href = ROUTE[r.key]!(today);
  return <aside aria-label={L('تذكير', 'Reminder')} className="noprint fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+64px)] z-30 flex items-center gap-1 bg-acid px-4 text-ink lg:inset-x-auto lg:end-6 lg:bottom-6"><Link href={href} onClick={() => save({ ...st, fired: [...st.fired, k] })} className="flex min-h-14 flex-1 items-center font-bold">{ar ? r.ar : r.en}</Link><button type="button" className="min-h-14 px-3 underline" onClick={() => save({ ...st, snoozed: { ...st.snoozed, [k]: Date.now() + 15 * 6e4 } })}>{L('بعد ربع ساعة', 'In 15 min')}</button><button type="button" className="min-h-14 px-3 underline" onClick={() => save({ ...st, fired: [...st.fired, k] })}>{L('تم', 'Done')}</button></aside>;
}
