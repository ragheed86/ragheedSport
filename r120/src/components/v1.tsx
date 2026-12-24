'use client';
import { useEffect, useState } from 'react';
import { findV1, migrateV1, readV1File, v1Summary, type V1Data } from '@/lib/backup';
import { fmtDay } from '@/lib/dates';
import { Btn, Field, FilePick, Note, Row, useApp } from './ui';
/** Previewed move from version 1, only after a clear yes. The old data stays where it is. */
export function MoveV1({ onDone }: { onDone?: () => void }) {
  const { L, ar, s, toast } = useApp(), [d, set] = useState<V1Data | null>(null), [busy, setBusy] = useState(false), [res, setRes] = useState<{ added: number; kept: number } | null>(null);
  useEffect(() => { if (!s.migratedV1) findV1().then(set).catch(() => {}); }, [s.migratedV1]);
  const file = async (f?: File) => { if (!f) return; try { set(await readV1File(f)); } catch { toast(L('هاد مو ملف نسخة من الإصدار الأول.', 'Not a version 1 backup file.')); } }, sm = d && v1Summary(d);
  if (res) return <Note tone="good">{L(`انتقل ${res.added} سجل. ${res.kept ? `${res.kept} كانوا موجودين وبقيوا متل ما هنن.` : ''}`, `${res.added} records moved. ${res.kept} already here were kept.`)}</Note>;
  return sm ? <div className="my-4 border-2 border-fg p-4"><h3 className="text-lg font-bold">{L('لقينا بيانات من الإصدار الأول', 'Version 1 data found')}</h3>{([[L('بداية التحدي', 'Start'), fmtDay(sm.start, ar)], [L('أوزان', 'Weights'), sm.weights], [L('قياسات خصر', 'Waists'), sm.waists], [L('ليالي نوم', 'Nights'), sm.sleeps], [L('أيام خطوات', 'Step days'), sm.steps], [L('تمارين مكتملة', 'Workouts'), sm.days], [L('صور', 'Photos'), sm.photos]] as const).map(([a, b]) => <Row key={a} className="min-h-10"><span>{a}</span><b>{b}</b></Row>)}<p className="my-3 text-sm text-dim">{L('بننسخهم لهون بدون تكرار، والقديم بيضل مكانه.', 'They are copied without duplicates; the old data stays.')}</p><Btn kind="acid" disabled={busy} onClick={async () => { setBusy(true); try { setRes(await migrateV1(d!)); onDone?.(); } catch { toast(L('ما كمل النقل، وما تغيّر شي.', 'Not moved; nothing changed.')); } setBusy(false); }}>{L('انقلهم', 'Move them')}</Btn></div>
    : <Field label={L('عندك ملف نسخة من الإصدار الأول؟', 'Have a version 1 backup file?')}><FilePick onChange={(e) => file(e.target.files?.[0])} /></Field>;
}
