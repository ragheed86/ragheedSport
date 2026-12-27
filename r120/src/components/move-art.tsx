'use client';
import { useState } from 'react';
import path from '@/data/art.json';
import { exName } from '@/lib/library';
import { cx, useApp } from './ui';
const PATH = path as unknown as Record<string, [number, number][]>, BASE = process.env.NEXT_PUBLIC_BASE ?? '';
/** The movement in two or three positions, in black and white, with the way the weight travels as a dashed line. Drawn for this app from its own 3D athlete: scripts/art. */
export function MoveArt({ ex, className, trail = true }: { ex: string; className?: string; trail?: boolean }) {
  const { L, ar } = useApp(), [bad, setBad] = useState(''), p = trail ? PATH[ex] : undefined;
  if (bad === ex) return null;
  let d = ''; if (p && p.length > 1) { const q = p.map(([x, y]) => [x * 400, y * 300] as const), low = Math.max(...q.map((z) => z[1])); d = q.length === 2 ? `M${q[0]!.join(' ')} Q${(q[0]![0] + q[1]![0]) / 2} ${Math.min(285, low + 26)} ${q[1]!.join(' ')}` : `M${q[0]!.join(' ')} Q${2 * q[1]![0] - (q[0]![0] + q[2]![0]) / 2} ${2 * q[1]![1] - (q[0]![1] + q[2]![1]) / 2} ${q[2]!.join(' ')}`; }
  return <div className={cx('art relative aspect-[4/3]', className)}><img src={`${BASE}/moves/${ex}.webp`} alt={L(`وضعيات الحركة: ${exName(ex, true)}`, `Positions of the movement: ${exName(ex, false)}`)} draggable={false} onError={() => setBad(ex)} className="absolute inset-0 size-full object-contain [mask-image:linear-gradient(#000_86%,transparent)]" dir={ar ? 'rtl' : 'ltr'} />{d && <svg aria-hidden viewBox="0 0 400 300" className="absolute inset-0 size-full"><defs><marker id="tip" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1l8 4-8 4z" fill="#f5f2ea" /></marker></defs><path d={d} fill="none" stroke="#f5f2ea" strokeWidth="1.6" strokeDasharray="5 5" markerEnd="url(#tip)" /></svg>}</div>;
}
