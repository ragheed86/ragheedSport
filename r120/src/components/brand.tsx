'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MODULES } from '@/lib/nav';
import { Icon, type IconName } from './icons';
import { cx, Num, useApp } from './ui';
/** R120 and the slash that runs through the whole app. */
export const Logo = ({ className }: { className?: string }) => <span aria-label="R120" role="img" dir="ltr" className={cx('inline-flex items-center gap-[0.12em] text-[27px] leading-none', className)}><span aria-hidden className="num -skew-x-10">R120</span><i aria-hidden className="block h-[1.12em] w-[0.11em] -skew-x-[22deg] bg-hot" /></span>;
/** A measuring scale: one fine tick per step, a longer one every quarter, filled as far as the value goes. */
export function Ticks({ value, n = 40, major = 10, className, label }: { value: number; n?: number; major?: number; className?: string; label?: string }) {
  const on = Math.round(Math.min(1, Math.max(0, value)) * n);
  return <span role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cx('flex h-6 items-end justify-between', className)}>{Array.from({ length: n + 1 }, (_, i) => <i key={i} className={cx('block', i < on || (on === n && i === n) ? 'h-4 w-[3px] bg-hot' : i % major === 0 ? 'h-5 w-px bg-fg' : 'h-3 w-px bg-dim')} />)}</span>;
}
/** One mark per round or phase: done, current, or still to come. Shape and words carry it as well as colour. */
export const Marks = ({ n, at, label, className }: { n: number; at: number; label: string; className?: string }) => <span role="img" aria-label={label} className={cx('flex gap-2', className)}>{Array.from({ length: n }, (_, i) => <i key={i} className={cx('block flex-1 rounded-full', i <= at ? 'bg-hot' : 'bg-dim/60', i === at ? 'h-1.5' : 'h-1')} />)}</span>;
/** The weight written inside an outlined kettlebell. */
export const BellMark = ({ children, className }: { children: ReactNode; className?: string }) => <span className={cx('relative block aspect-[90/112] w-24', className)}><svg aria-hidden viewBox="0 0 90 112" fill="none" stroke="currentColor" strokeWidth="3" className="absolute inset-0 size-full"><path d="M22 38 17 20C15 9 21 2 32 2h26c11 0 17 7 15 18l-5 18" /><path d="M22 36h46c11 0 20 10 20 26v22c0 16-9 26-24 26H26C11 110 2 100 2 84V62c0-16 9-26 20-26Z" /></svg><span className="absolute inset-x-0 top-[34%] bottom-0 grid place-items-center">{children}</span></span>;
/** A round control with a line icon; the words are for VoiceOver. */
export const Round = ({ icon, label, onClick, className, size = 'size-14', disabled, pressed }: { icon: IconName; label: string; onClick: () => void; className?: string; size?: string; disabled?: boolean; pressed?: boolean }) => <button type="button" aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className={cx('grid shrink-0 place-items-center rounded-full border-2 border-current active:scale-95 disabled:opacity-40', size, className)}><Icon name={icon} size={26} /></button>;
/** The sections that live under a tab. */
export function Sections({ tab }: { tab: string }) {
  const { ar } = useApp(); return <ul className="mb-10 grid gap-x-8 lg:grid-cols-2">{MODULES.filter((m) => m.tab === tab).map((m) => <li key={m.href}><Link href={m.href} className="flex min-h-18 items-center gap-4 border-b border-line py-3"><Icon name={m.icon} size={26} className="text-hotx" /><span className="flex-1"><b className="block text-lg leading-snug font-bold">{ar ? m.ar : m.en}</b><span className="text-[15px] text-dim">{ar ? m.hint : m.hintEn}</span></span><Icon name="back" size={20} className="text-dim rtl:-scale-x-100" /></Link></li>)}</ul>;
}
export const BigNum = ({ children, className }: { children: ReactNode; className?: string }) => <Num className={cx('text-hotx', className)}>{children}</Num>;
