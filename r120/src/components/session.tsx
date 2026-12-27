'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { exName } from '@/lib/library';
import type { Mode, SessionType } from '@/lib/types';
import { Btn, Row, useApp } from './ui';
export const MODES: Record<Mode, [string, string]> = { sets: ['مجموعات', 'Sets'], rounds: ['جولات', 'Rounds'], circuit: ['دائرة', 'Circuit'], intervals: ['فترات', 'Intervals'], emom: ['كل دقيقة', 'EMOM'], amrap: ['أكبر عدد جولات', 'AMRAP'] };
export const TYPES: Record<SessionType, [string, string]> = { main: ['تمرين', 'Workout'], class: ['حصة كروسفت', 'CrossFit class'], post: ['بعد الحصة', 'After class'], skill: ['مهارة', 'Skill'], assessment: ['اختبار', 'Assessment'] };
/** Saved rounds, each one correctable. */
export function RoundsTable({ session }: { session: string }) {
  const rs = useLiveQuery(() => db.rounds.where({ session }).sortBy('index'), [session]), { L, ar } = useApp();
  return <div className="mb-4">{rs?.map((r) => <Row key={r.id} className="min-h-12"><span className="flex-1">{exName(r.ex, ar)}<span className="block text-sm text-dim">{[r.load ? `${r.implements > 1 ? r.implements + '×' : ''}${r.load} ${L('كغ', 'kg')}` : '', r.assist ? L(`مساعدة ${r.assist} كغ`, `${r.assist} kg assist`) : '', r.band, r.sides === 2 ? L('لكل جهة', 'each side') : '', r.counting === 'jumps' ? L('نطات', 'jumps') : r.counting === 'time' ? L('ثواني', 'seconds') : ''].filter(Boolean).join(L('، ', ', '))}</span></span><input aria-label={L('القيمة', 'Value')} inputMode="numeric" dir="ltr" className="w-20! text-center font-num text-3xl font-bold" defaultValue={r.value} onBlur={(e) => { const v = Number(e.target.value); if (v >= 0 && v !== r.value) void db.rounds.update(r.id, { value: v, updatedAt: Date.now() }); }} /><Btn kind="text" aria-label={L('احذف الجولة', 'Delete round')} onClick={() => db.rounds.delete(r.id)}>×</Btn></Row>)}</div>;
}
