'use client';
import { NATIVE, share } from '@/lib/native';
import Link from 'next/link';
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import type { Settings } from '@/lib/types';
import type { Day } from '@/lib/dates';
import { num } from '@/lib/imports';
import { toBlob } from '@/lib/db';
import type { Media } from '@/lib/types';

export interface Ctx { s: Settings; ar: boolean; today: Day; now: number; L: (ar: string, en: string) => string; toast: (m: string) => void }
export const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppCtx)!;
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

type Kind = 'slab' | 'line' | 'text' | 'acid';
const K: Record<Kind, string> = { slab: 'bg-hot text-ink font-bold px-5 min-h-14', acid: 'bg-acid text-ink font-bold px-5 min-h-14', line: 'border-2 border-fg px-4 min-h-12 font-medium', text: 'underline underline-offset-4 decoration-2 decoration-hot min-h-11 px-1' };
export const Btn = ({ kind = 'line', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind }) => <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-2 text-start transition-transform active:translate-y-0.5 disabled:opacity-45', K[kind], className)} />;
export const Go = ({ href, kind = 'line', className, children }: { href: string; kind?: Kind; className?: string; children: ReactNode }) => <Link href={href} className={cx('inline-flex items-center justify-center gap-2 transition-transform active:translate-y-0.5', K[kind], className)}>{children}</Link>;

export const Page = ({ title, lead, children, side }: { title: string; lead?: ReactNode; children: ReactNode; side?: ReactNode }) => (
  <div className="px-5 pt-[calc(env(safe-area-inset-top)+20px)] lg:px-10 lg:pt-10"><header className="mb-6 flex items-end justify-between gap-4 max-sm:flex-wrap"><div className="max-w-full max-sm:flex-1"><h1 className="text-[34px] leading-tight font-bold lg:text-5xl">{title}</h1>{lead && <p className="mt-1 max-w-[60ch] text-dim">{lead}</p>}</div>{side}</header>{children}</div>);
export const Sec = ({ title, side, children, className, id }: { title: string; side?: ReactNode; children: ReactNode; className?: string; id?: string }) => (
  <section id={id} className={cx('mb-10 border-t-2 border-fg pt-3', className)}><div className="mb-3 flex min-h-11 items-center justify-between gap-3"><h2 className="text-xl font-bold">{title}</h2>{side}</div>{children}</section>);
export const Row = ({ children, className, onClick, href }: { children: ReactNode; className?: string; onClick?: () => void; href?: string }) => {
  const c = cx('flex min-h-14 w-full items-center justify-between gap-3 border-b border-line py-2.5 text-start', className);
  return href ? <Link className={c} href={href}>{children}</Link> : onClick ? <button type="button" className={c} onClick={onClick}>{children}</button> : <div className={c}>{children}</div>;
};
export const Num = ({ children, className }: { children: ReactNode; className?: string }) => <span className={cx('num', className)}>{children}</span>;
export const Stat = ({ label, value, unit, sub, href }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode; href?: string }) => {
  const b = <><span className="block text-sm text-dim">{label}</span><span className="mt-1 flex items-baseline gap-1.5"><Num className="text-5xl">{value ?? '–'}</Num>{unit && value != null && <span className="text-sm text-dim">{unit}</span>}</span>{sub && <span className="mt-1 block text-sm text-dim">{sub}</span>}</>;
  return href ? <Link href={href} className="block py-3">{b}</Link> : <div className="py-3">{b}</div>;
};
export const Note = ({ children, tone = 'dim' }: { children: ReactNode; tone?: 'dim' | 'warn' | 'bad' | 'good' }) => <p className={cx('my-3 border-s-4 ps-3 text-[15px]', { dim: 'border-dim text-dim', warn: 'border-warn', bad: 'border-bad', good: 'border-good' }[tone])}>{children}</p>;
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => <div className="border border-dashed border-dim p-5 text-dim"><p>{children}</p>{action && <div className="mt-3 text-fg">{action}</div>}</div>;

export const Field = ({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) => <label className="mb-4 block"><span className="block text-[15px] font-medium">{label}</span>{children}{hint && <span className="mt-1 block text-sm text-dim">{hint}</span>}</label>;
/** File box with our own words: the browser's own button follows the phone's language, not the app's. */
export function FilePick({ onChange, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  const { L } = useApp(), [n, setN] = useState<string[]>([]);
  return <span className="relative mt-2 flex min-h-14 items-center border-2 border-fg px-4 font-bold focus-within:outline-2 focus-within:outline-offset-2"><input type="file" {...p} className="absolute inset-0 size-full cursor-pointer opacity-0" onChange={(e) => { setN([...(e.target.files ?? [])].map((f) => f.name)); onChange?.(e); }} /><span className="truncate">{n.length > 1 ? L(`${n.length} ملفات`, `${n.length} files`) : n[0] ? <bdi>{n[0]}</bdi> : p.multiple ? L('اختار ملفات', 'Choose files') : L('اختار ملف', 'Choose a file')}</span></span>;
}
export const Input = ({ label, hint, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }) => <Field label={label} hint={hint}><input {...p} /></Field>;
/** Number box that accepts Arabic digits and a comma, and reports null while empty or out of range. */
export function NumIn({ label, value, onChange, min = 0, max = 1e6, hint, unit, placeholder }: { label: string; value: number | null; onChange: (v: number | null) => void; min?: number; max?: number; hint?: ReactNode; unit?: string; placeholder?: string }) {
  const [t, set] = useState(value === null ? '' : String(value)), last = useRef(value), { L } = useApp(), id = useId();
  useEffect(() => { if (value !== last.current) { last.current = value; set(value === null ? '' : String(value)); } }, [value]);
  const v = num(t), bad = t.trim() !== '' && !(v >= min && v <= max);
  return <div className="mb-4"><label htmlFor={id} className="block text-[15px] font-medium">{label}{unit && <span className="text-dim"> ({unit})</span>}</label><input id={id} inputMode="decimal" dir="ltr" className="text-start font-num text-3xl font-bold" placeholder={placeholder} aria-invalid={bad} value={t} onChange={(e) => { set(e.target.value); const x = num(e.target.value), r = x >= min && x <= max ? x : null; last.current = r; onChange(r); }} />{bad ? <span className="mt-1 block text-sm text-bad">{L(`الرقم لازم يكون بين ${min} و${max}.`, `Enter a number from ${min} to ${max}.`)}</span> : hint && <span className="mt-1 block text-sm text-dim">{hint}</span>}</div>;
}
export function Step({ label, value, onChange, step = 1, min = 0, max = 9999 }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number }) {
  const { L } = useApp(), set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return <div role="group" aria-label={label}><span className="block text-sm text-dim">{label}</span><div className="flex items-center border-2 border-fg"><button type="button" aria-label={L(`نقّص ${label}`, `Less ${label}`)} className="min-h-14 w-14 text-2xl" onClick={() => set(value - step)}>−</button><input aria-label={label} inputMode="decimal" dir="ltr" className="min-w-0 border-0 text-center font-num text-4xl font-bold" value={value} onFocus={(e) => e.target.select()} onChange={(e) => { const v = num(e.target.value || '0'); if (!Number.isNaN(v)) set(v); }} /><button type="button" aria-label={L(`زيد ${label}`, `More ${label}`)} className="min-h-14 w-14 text-2xl" onClick={() => set(value + step)}>+</button></div></div>;
}
export function Seg<V extends string | number>({ value, onChange, options, label, wrap }: { value: V; onChange: (v: V) => void; options: (readonly [V, string])[]; label: string; wrap?: boolean }) {
  return <div role="radiogroup" aria-label={label} className={cx('noscroll mb-4 flex gap-x-5 gap-y-1', wrap ? 'flex-wrap' : 'overflow-x-auto')}>{options.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)} className={cx('min-h-11 shrink-0 border-b-4 px-0.5', v === value ? 'border-hot font-bold' : 'border-transparent text-dim')}>{t}</button>)}</div>;
}
export const Multi = <V extends string | number>({ value, onChange, options, label }: { value: V[]; onChange: (v: V[]) => void; options: (readonly [V, string])[]; label: string }) => <div role="group" aria-label={label} className="mb-4 flex flex-wrap gap-2">{options.map(([v, t]) => { const on = value.includes(v); return <button key={v} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])} className={cx('min-h-11 border-2 px-3', on ? 'border-fg bg-fg font-bold text-bg' : 'border-dim')}>{t}</button>; })}</div>;
export const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) => <label className="flex min-h-14 items-center gap-3 border-b border-line py-2"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span className="flex-1">{children}</span></label>;

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null), { L } = useApp();
  useEffect(() => { const d = r.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={r} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === r.current) r.current?.close(); }} className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto border-t-4 border-hot bg-bg p-0 pb-[env(safe-area-inset-bottom)] lg:m-auto lg:max-w-xl lg:border-4">
    {open && <div className="p-5"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-2xl font-bold">{title}</h2><Btn kind="text" onClick={() => r.current?.close()}>{L('إغلاق', 'Close')}</Btn></div>{children}</div>}</dialog>;
}
/** Asks again on the same button before anything that cannot be undone. */
export function Danger({ children, ask, onYes, className }: { children: ReactNode; ask: string; onYes: () => void; className?: string }) {
  const [q, set] = useState(false), { L } = useApp();
  return q ? <span className={cx('flex flex-wrap items-center gap-2', className)} role="alert"><span>{ask}</span><Btn className="border-bad text-bad" onClick={() => { set(false); onYes(); }}>{L('إي، احذف', 'Yes, delete')}</Btn><Btn kind="text" onClick={() => set(false)}>{L('لا', 'No')}</Btn></span> : <Btn kind="text" className={cx('text-bad', className)} onClick={() => set(true)}>{children}</Btn>;
}
export function useUrl(m: Media | Blob | null | undefined) {
  const url = useMemo(() => (m ? URL.createObjectURL(m instanceof Blob ? m : toBlob(m)) : null), [m]);
  useEffect(() => () => { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }, [url]); return url;
}
export function Img({ media, alt, className, hidden }: { media: Media; alt: string; className?: string; hidden?: boolean }) { const u = useUrl(media); return u ? <img src={u} alt={alt} draggable={false} className={cx(className, hidden && 'blurred')} /> : null; }
export async function deliver(blob: Blob, name: string) {
  if (NATIVE) return share(blob, name);
  const f = new File([blob], name, { type: blob.type }); const touch = matchMedia('(pointer:coarse)').matches;
  if (touch && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
export const fmt = (v: number | null | undefined, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? '–' : v.toLocaleString('en-US', { maximumFractionDigits: d }));
/** Isolates keep a sign, a range or a fraction in reading order inside Arabic text. */
export const ltr = (x: string) => `\u2066${x}\u2069`;
export const signed = (v: number, d = 1, unit = '') => ltr((v > 0 ? '+' : '') + fmt(v, d) + unit);
const UNITS: Record<string, string> = { kg: 'كغ', cm: 'سم', ml: 'مل', min: 'دقيقة', bpm: 'نبضة', ms: 'ملّي ثانية', km: 'كم', kcal: 'سعرة', h: 'ساعة' };
export const unitIn = (u: string | undefined, ar: boolean) => (ar ? UNITS[u ?? ''] ?? u ?? '' : u ?? '');
