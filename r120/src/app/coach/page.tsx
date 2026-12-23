'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Btn, Num, NumIn, Page, Row, Sec, Seg, useApp } from '@/components/ui';
import { ask, type Answer } from '@/lib/coach';
import { diff, fmtDay } from '@/lib/dates';
import { useMeasures } from '@/lib/data';
import { db } from '@/lib/db';
export default function CoachPage() {
  const { s, L, ar, today } = useApp(), m = useMeasures(), d = useLiveQuery(async () => ({ rounds: await db.rounds.toArray(), sleeps: await db.sleeps.toArray(), content: await db.content.toArray() }), []), [q, setQ] = useState(''), [days, setDays] = useState(30), [cus, setCus] = useState<number | null>(45), [log, setLog] = useState<{ q: string; a: Answer; days: number }[]>([]); if (!m || !d) return null;
  const eff = days < 0 ? cus ?? 30 : days, go = (t: string) => { if (!t.trim()) return; setLog([{ q: t, days: eff, a: ask(t, { ...d, measures: m, today, start: s.challenge.start }, eff, ar) }, ...log].slice(0, 12)); setQ(''); }, sug = [L('هل تحسّن نط الحبل عندي؟', 'Has my rope improved?'), L('كم باقيلي لعشر عقلات؟', 'How far to ten pull-ups?'), L('ليش الوزن ثابت والخصر عم ينزل؟', 'Why is weight steady while waist shrinks?'), L('أي فيديو جاهز؟', 'Which video is ready?')];
  return <Page title={L('اسأل المدرب', 'Ask the coach')} lead={L('بيجاوب من سجلاتك على هالجهاز بس، وبيقلك شو ناقصه.', 'Answers only from the records on this device, and says what is missing.')}>
    <Seg label={L('الفترة', 'Range')} value={days} onChange={setDays} options={[[0, L('اليوم', 'Today')], ...[7, 14, 30, 60, 90, 120].map((x) => [x, String(x)] as const), [-1, L('غيرها', 'Custom')]]} />{days < 0 && <NumIn label={L('كم يوم لورا', 'Days back')} value={cus} min={1} max={Math.max(120, diff(s.challenge.start, today) + 1)} onChange={setCus} />}
    <form className="flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); go(q); }}><label className="flex-1"><span className="sr-only">{L('سؤالك', 'Your question')}</span><input value={q} placeholder={L('اكتب سؤالك', 'Type a question')} onChange={(e) => setQ(e.target.value)} /></label><Btn kind="slab" type="submit">{L('اسأل', 'Ask')}</Btn></form>
    <div className="mt-3 mb-6 flex flex-wrap gap-x-5">{sug.map((x) => <Btn key={x} kind="text" onClick={() => go(x)}>{x}</Btn>)}</div>
    <div aria-live="polite">{log.map((x, i) => <Sec key={log.length - i} title={x.q} side={<span className="text-sm text-dim">{x.days ? `${x.days} ${L('يوم', 'days')}` : L('اليوم', 'today')}</span>}><p className="mb-3 text-xl leading-relaxed">{x.a.text}</p>{x.a.facts.map((f, k) => <Row key={k} className="min-h-11"><span>{f.label}{f.day && <span className="block text-sm text-dim">{fmtDay(f.day, ar)}</span>}</span><Num className="text-2xl">{f.value}</Num></Row>)}{x.a.gaps.map((g) => <p key={g} className="mt-2 text-warn">{L('ناقص', 'Missing')}: {g}</p>)}</Sec>)}</div></Page>;
}
