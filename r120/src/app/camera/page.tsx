'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { CoachCam } from '@/components/coach-cam';
import { MoveArt } from '@/components/move-art';
import { ClipView } from '@/components/clip-view';
import { Btn, Check, Empty, Field, FilePick, Note, Num, Page, Row, Sec, Seg, useApp } from '@/components/ui';
import { fmtDay } from '@/lib/dates';
import { db } from '@/lib/db';
import { DRILLS, type DrillKey } from '@/lib/pose';
import { recMime } from '@/lib/vision';
import type { Clip } from '@/lib/types';
const KS = Object.keys(DRILLS) as DrillKey[];
export default function Camera() {
  const { L, ar } = useApp(), [k, setK] = useState<DrillKey>('squat'), clips = useLiveQuery(async () => (await db.clips.where({ drill: k }).sortBy('createdAt')).reverse(), [k]), [rec, setRec] = useState(true), [mic, setMic] = useState(false), [skel, setSkel] = useState(true), [voice, setVoice] = useState(true), [guide, setGuide] = useState(true), [ghost, setGhost] = useState<string>(''), [run, setRun] = useState<{ file?: File } | null>(null), [view, setView] = useState<Clip | null>(null);
  useEffect(() => { const x = new URLSearchParams(location.search).get('ex'); const d = KS.find((q) => DRILLS[q].ex === x) ?? (x?.startsWith('rope') || x === 'jump-rope' ? 'rope' : x?.includes('pull-up') || x === 'chin-ups' ? 'pullup' : x?.includes('hang') ? 'hang' : x?.includes('swing') ? 'swing' : x?.includes('deadlift') ? 'hinge' : x?.includes('press') ? 'press' : null); if (d) setK(d); }, []);
  useEffect(() => setGhost(''), [k]); const d = DRILLS[k], g = clips?.find((c) => c.id === ghost) ?? null, can = !!recMime();
  if (run) return <CoachCam drill={k} file={run.file} record={rec && can && !run.file} audio={mic} skeleton={skel} voice={voice} guide={guide} ghost={g} onClose={(c) => { setRun(null); if (c) setView(c); }} />;
  return <Page title={L('الكاميرا', 'Camera')}>
    <MoveArt ex={d.ex} trail={false} className="-mx-5 -mt-6 lg:mx-0 lg:max-w-2xl" /><h2 className="mt-1 mb-3 text-[32px] leading-tight font-bold">{ar ? d.ar : d.en}</h2>
    <Seg label={L('الحركة', 'Movement')} value={k} onChange={setK} options={KS.map((x) => [x, ar ? DRILLS[x].ar : DRILLS[x].en] as const)} />
    <p className="text-lg font-bold">{d.view === 'side' ? L('حط الجوال على جنبك، على ارتفاع الورك.', 'Put the phone at your side, at hip height.') : L('حط الجوال قدامك، على ارتفاع الصدر.', 'Put the phone in front of you, at chest height.')}</p><p className="text-dim">{L('ابعد مترين أو تلاتة لحد ما يبين جسمك كامل.', 'Step back two or three metres until your whole body shows.')}</p>
    <Btn kind="slab" className="mt-5 min-h-[82px] w-full text-[28px]" onClick={() => setRun({})}>{L('افتح الكاميرا', 'Open the camera')}</Btn><p className="mt-3 mb-6 text-center text-dim">{L('التحليل كله على جوالك. ما في صورة بتطلع لبرّا.', 'All analysis runs on this device. No picture leaves it.')}</p>
    <Check checked={guide} onChange={setGuide}>{L('ظل شفاف لوضعية البداية', 'See-through shadow of the starting pose')}<span className="block text-[15px] text-dim">{L('اوقف جوّا الظل، ولما تطابقه بيبلّش العد لحاله.', 'Stand inside it. When you match, the count starts by itself.')}</span></Check><Check checked={skel} onChange={setSkel}>{L('ارسم الهيكل والزاوية', 'Show skeleton and angle')}</Check><Check checked={voice} onChange={setVoice}>{L('التصحيح بالصوت', 'Spoken corrections')}</Check><Check checked={rec && can} onChange={setRec}>{L('سجّل المجموعة على الجوال', 'Record the set on this device')}{!can && <span className="block text-[15px] text-dim">{L('هالمتصفح ما بيدعم التسجيل.', 'This browser cannot record.')}</span>}</Check>{rec && can && <Check checked={mic} onChange={setMic}>{L('مع صوت المايك (إذن منفصل)', 'With microphone (separate permission)')}</Check>}
    <div className="mt-6">{!!clips?.some((c) => c.track.length) && <Field label={L('شبح تسجيل سابق فوق صورتك', 'Ghost of an earlier recording')}><select value={ghost} onChange={(e) => setGhost(e.target.value)}><option value="">{L('بدون', 'None')}</option>{clips.filter((c) => c.track.length).map((c) => <option key={c.id} value={c.id}>{fmtDay(c.day, ar, { day: 'numeric', month: 'short' })}: {c.held ? `${c.held}″` : c.clean}</option>)}</select></Field>}
    <Field label={L('أو حلّل فيديو من جوالك', 'Or analyse a video you have')}><FilePick accept="video/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) setRun({ file }); }} /></Field></div>
    <Note tone="warn">{ar ? d.limits.ar : d.limits.en} {L('الكاميرا بتساعدك تراجع حركتك، وما بتضمن إنها آمنة. وقّف إذا حسيت بوجع.', 'The camera helps you review; it cannot promise a movement is safe. Stop if something hurts.')}</Note>
    <Sec title={L('جلسات الكاميرا', 'Camera sessions')}>{clips?.length ? clips.map((c) => <Row key={c.id} onClick={() => setView(c)}><span>{fmtDay(c.day, ar)}<span className="block text-sm text-dim">{c.media ? L('مع فيديو', 'With video') : L('أرقام بس', 'Numbers only')}{c.marks.length > 0 && `${L('، ', ', ')}${c.marks.length} ${L('ملاحظة', 'notes')}`}</span></span><Num className="text-4xl">{c.held ? `${c.held}″` : `${c.clean}/${c.reps}`}</Num></Row>) : <Empty>{L('أول مجموعة قدام الكاميرا بتنحفظ هون.', 'Your first camera set is kept here.')}</Empty>}</Sec>
    {view && <ClipView clip={view} onClose={() => setView(null)} />}</Page>;
}
