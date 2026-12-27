'use client';
import type { Badge } from '@/lib/game';
import { Icon, type IconName } from './icons';
import { cx, Num, useApp } from './ui';
/** What stands in the middle of each of the nine: a mark for the kind, and the number that earns it. */
const FACE: Record<string, [icon: IconName, n: string]> = { first: ['lift', '1'], week: ['day', '7'], j100: ['rope', '100'], p1: ['bar', '1'], p5: ['bar', '5'], p10: ['bar', '10'], film: ['reel', '30'], w100: ['lift', '100'], d120: ['star', '120'] }, N = 40;
/** A weight plate with a measuring scale round its rim. The scale fills towards the goal; an earned plate turns solid yellow. */
export function Medal({ badge: b }: { badge: Badge }) {
  const { L, ar } = useApp(), won = b.now >= b.goal, part = Math.min(1, b.now / b.goal), [icon, n] = FACE[b.key] ?? ['star', ''], state = won ? L('معك', 'Earned') : b.goal > 1 ? L(`${Math.floor(b.now)} من ${b.goal}`, `${Math.floor(b.now)} of ${b.goal}`) : L('لسا', 'Not yet');
  return <div className="text-center"><div className={cx('relative mx-auto aspect-square w-full max-w-32', won ? 'text-ink' : 'text-dim')}><svg aria-hidden viewBox="0 0 120 120" className="absolute inset-0 size-full">
    {Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2 - Math.PI / 2, on = i < Math.round(part * N), big = i % 10 === 0, r = big ? 50 : 52.5; return <line key={i} x1={60 + Math.cos(a) * r} y1={60 + Math.sin(a) * r} x2={60 + Math.cos(a) * 59} y2={60 + Math.sin(a) * 59} stroke={on ? 'var(--hot)' : 'var(--line)'} strokeWidth={on ? 3 : 2} />; })}
    <circle cx="60" cy="60" r="45" fill={won ? 'var(--acid)' : 'none'} stroke={won ? 'var(--acid)' : 'var(--line)'} strokeWidth="2" /></svg>
    <span className="absolute inset-0 grid place-content-center justify-items-center gap-0.5"><Icon name={icon} size={22} /><Num className="text-[34px]">{n}</Num></span>{won && <span className="absolute end-1 bottom-1 grid size-7 place-items-center rounded-full border-2 border-bg bg-fg text-bg"><Icon name="check" size={16} /></span>}</div>
    <p className={cx('mt-2 leading-snug', won ? 'font-bold' : 'text-dim')}>{ar ? b.ar : b.en}</p><p className="text-[15px] text-dim">{state}</p></div>;
}
