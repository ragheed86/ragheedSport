'use client';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Comeback, DaySheet, Filmstrip, lightToday, STATUS } from '@/components/days';
import { Btn, fmt, Go, Num, Row, signed, Stat, useApp } from '@/components/ui';
import { Icon } from '@/components/icons';
import { fmtDay } from '@/lib/dates';
import { nextAssessment, phaseOf } from '@/lib/challenge';
import { disciplineFor, habitState, pts, useMeasures, useWorld } from '@/lib/data';
import { addDays, saveSettings, setHabit } from '@/lib/db';
import { DAILY, dailyFor } from '@/lib/daily';
import { planFor, TEMPLATES, adapt } from '@/lib/plan';
import { trailing } from '@/lib/stats';
export default function Today() {
  const { s, today, L, ar } = useApp(), w = useWorld(s, today), m = useMeasures(), [sel, setSel] = useState(today), [edit, setEdit] = useState<string | null>(null), [more, setMore] = useState(false);
  if (!w || !m) return null;
  const cur = w.byDay.get(today), view = w.byDay.get(sel), n = cur?.n ?? null, c = s.challenge, light = lightToday(today), kb = s.dailyKb ? dailyFor(s, today, light) : null, planned = light ? adapt(TEMPLATES.find((t) => t.id === 'light')!, s.restrictions) : cur?.scheduled ? planFor(s, today, [...w.moved]) : null;
  // the daily kettlebell takes the place of a planned kettlebell session or a light one; rope and bar days keep theirs beside it
  const plan = kb && planned && (light || planned.id.startsWith('kb-') || planned.id === 'light') ? null : planned, now = w.sessions.filter((x) => x.day === today && x.done), kbDone = cur?.log?.status === 'complete' || now.some((x) => x.template === DAILY), planDone = kb ? cur?.log?.status === 'complete' || now.some((x) => x.template !== DAILY) : cur?.status === 'complete', kbName = kb ? `${L('كيتل بيل', 'Kettlebell')}: ${ar ? kb.ar : kb.en}` : '';
  const weight = pts(m, 'weight'), last = weight.at(-1), avg = trailing(weight, today), night = w.sleeps.find((x) => x.day === today && !x.nap), steps = pts(m, 'steps').find((x) => x.day === today), sc = disciplineFor(s, w, addDays(today, -6), today), doneA = new Set(w.days.filter((d) => d.log?.assessment).map((d) => d.n)), na = n ? nextAssessment(c, n, doneA) : null;
  const habit = w.habits.find((h) => { const x = habitState(h, w.habitLogs, today); return x.applies && !x.done && h.cadence !== 'weekly'; }) ?? null;
  const pri: { t: string; done: boolean; href?: string; act?: () => void }[] = [
    { t: L('سلفي اليوم', "Today's selfie"), done: w.selfieDays.has(today), href: '/transformation/?cam=face' },
    ...(kb ? [{ t: `${kbName}، ${L(`${kb.rounds.length} راوندات`, `${kb.rounds.length} rounds`)}`, done: kbDone, href: '/rounds/' }] : []),
    ...(plan ? [{ t: ar ? plan.nameAr : plan.nameEn, done: planDone, href: `/play/?t=${plan.id}` }] : kb ? [] : [{ t: L('راحة مخططة، وبتنحسبلك', 'Planned rest, and it counts'), done: true }]),
    habit ? { t: ar ? habit.nameAr : habit.nameEn, done: false, act: () => void setHabit(habit.id, today, habit.goal) } : weight.some((x) => x.day === today) ? { t: L('سجّل نومك', 'Log your sleep'), done: !!night, href: '/sleep/' } : { t: L('سجّل وزنك', 'Log your weight'), done: false, href: '/body/' }];
  const mins = night && `${Math.floor(night.asleep / 60)}:${String(night.asleep % 60).padStart(2, '0')}`;
  return <>
    <header className="relative overflow-hidden pt-[env(safe-area-inset-top)]"><div className="flex items-start justify-between px-5 pt-4 lg:px-10"><div><p className="font-bold">{fmtDay(today, ar)}</p><p className="text-dim">{n ? (ar ? phaseOf(c, n).ar : phaseOf(c, n).en) : today < c.start ? L(`البداية ${fmtDay(c.start, true)}`, `Starts ${fmtDay(c.start, false)}`) : cur || c.pauses.some((p) => p.to === null) ? L('التحدي موقّف', 'Paused') : L('خلص التحدي', 'Challenge finished')}</p></div><Btn kind="text" onClick={() => saveSettings({ focus: !s.focus })}>{s.focus ? L('اعرض الكل', 'Show all') : L('وضع التركيز', 'Focus')}</Btn></div>
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }} className="-ms-2 -mb-[0.05em] flex items-end justify-between px-3 text-[min(74vw,330px)] lg:px-8"><h1 aria-label={n ? L(`اليوم ${n} من ${c.total}`, `Day ${n} of ${c.total}`) : 'R120'}><Num className="tracking-[-0.045em]">{n ?? '120'}</Num></h1>
        {n && <dl className="mb-[0.7em] pe-3 text-end text-base leading-tight">{[[c.total - n, L('يوم باقي', 'days left')], [w.streak, L('يوم متتالي', 'day streak')], [`${Math.round((w.done / Math.max(1, w.past)) * 100)}%`, L('إنجاز', 'kept')]].map(([v, t]) => <div key={t} className="mb-2"><dd><Num className="text-3xl">{v}</Num></dd><dt className="text-sm text-dim">{t}</dt></div>)}</dl>}</motion.div></header>
    <Filmstrip days={w.days} sel={sel} onSel={setSel} />
    {view && sel !== today && <div className="flex items-center justify-between gap-3 bg-raise px-5 py-1 lg:px-10"><p>{L('اليوم', 'Day')} {view.n}: {ar ? STATUS[view.status][0] : STATUS[view.status][1]}{view.log?.note && `، ${view.log.note}`}</p><Btn kind="text" onClick={() => setEdit(sel)}>{L('عدّل', 'Edit')}</Btn></div>}
    <Comeback w={w} />
    <div className="lg:grid lg:grid-cols-[3fr_2fr] lg:gap-10 lg:px-10"><div>
      <ol className="px-5 pt-3 lg:px-0">{pri.map((p) => <li key={p.t}><Row href={p.done ? undefined : p.href} onClick={p.done ? undefined : p.act} className="min-h-16 text-lg"><span className={p.done ? 'text-dim line-through decoration-2' : 'font-medium'}>{p.t}</span>{p.done ? <span className="text-good"><Icon name="check" /><span className="sr-only">{L('تم', 'Done')}</span></span> : <span className="size-6 border-2 border-fg" />}</Row></li>)}</ol>
      {kb && !kbDone ? <Go kind="slab" href="/rounds/" className="mt-5 flex w-full justify-between! px-5! py-6 text-3xl"><span>{L('ابدأ تمرين اليوم', 'Start today’s workout')}</span><span className="rtl:-scale-x-100"><Icon name="play" size={34} on /></span></Go> : plan && !planDone ? <Go kind="slab" href={`/play/?t=${plan.id}`} className="mt-5 flex w-full justify-between! px-5! py-6 text-3xl"><span>{L('ابدأ تمرين اليوم', 'Start today’s workout')}</span><span className="rtl:-scale-x-100"><Icon name="play" size={34} on /></span></Go> : <div className="px-5 pt-5 lg:px-0"><Go href="/workout/">{L('تمرين إضافي أو حصة', 'Extra session or class')}</Go></div>}
      <div className="flex justify-between px-5 pt-3 lg:px-0"><Btn kind="text" onClick={() => setEdit(today)}>{L('كيفك اليوم؟', 'How is today?')}</Btn>{na && <Btn kind="text" onClick={() => setEdit(w.days[na - 1]!.day)}>{na === n ? L('اليوم يوم اختبار', 'Assessment today') : L(`الاختبار الجاي: اليوم ${na}`, `Next assessment: day ${na}`)}</Btn>}</div></div>
      {!s.focus && <div className="mt-6 px-5 lg:mt-3 lg:px-0"><div className="grid grid-cols-2 gap-x-6 border-t-2 border-fg"><Stat href="/body/" label={L('الوزن', 'Weight')} value={last ? fmt(last.value) : '–'} unit={L('كغ', 'kg')} sub={last && weight.length > 1 ? `${signed(last.value - weight[0]!.value)} ${L('من البداية', 'since start')}` : L('سجّل أول قياس', 'Log the first one')} /><Stat href="/sleep/" label={L('النوم', 'Sleep')} value={mins || '–'} sub={night ? (night.awakenings === null ? L('الاستيقاظ غير معروف', 'Awakenings unknown') : L(`استيقاظ: ${night.awakenings}`, `Awakenings: ${night.awakenings}`)) : L('ما في بيانات اليوم', 'No data today')} /></div>
        {more ? <div className="grid grid-cols-2 gap-x-6 border-t border-line"><Stat label={L('متوسط الأسبوع', 'Weekly average')} value={fmt(avg)} unit={L('كغ', 'kg')} /><Stat href="/health/" label={L('الخطوات', 'Steps')} value={steps ? fmt(steps.value, 0) : '–'} sub={L(`الهدف ${fmt(s.stepsGoal, 0)}`, `Goal ${fmt(s.stepsGoal, 0)}`)} /><Stat href="/analytics/" label={L('درجة الانضباط', 'Discipline')} value={sc.score ?? '–'} sub={sc.score === null ? L('غير متوفرة', 'Unavailable') : L(`تغطية ${Math.round(sc.coverage * 100)}%`, `${Math.round(sc.coverage * 100)}% coverage`)} /><Stat href="/skills/" label={L('الأرقام القياسية', 'Records')} value={<Icon name="star" size={40} />} /></div> : <Btn kind="text" onClick={() => setMore(true)}>{L('أرقام أكتر', 'More numbers')}</Btn>}</div>}</div>
    <DaySheet day={edit} view={edit ? w.byDay.get(edit) : undefined} onClose={() => setEdit(null)} />
  </>;
}
