'use client';
import { Sections, Ticks } from '@/components/brand';
import { fmt, Num, Page, signed, Stat, useApp } from '@/components/ui';
import { addDays, fmtDay } from '@/lib/dates';
import { disciplineFor, pts, useMeasures, useWorld } from '@/lib/data';
import { trailing } from '@/lib/stats';
/** The body's numbers in one place. Everything here is read from the records; a dash means there is none. */
export default function Me() {
  const { s, today, L, ar } = useApp(), w = useWorld(s, today), m = useMeasures(); if (!w || !m) return null;
  const weight = pts(m, 'weight'), last = weight.at(-1), avg = trailing(weight, today), waist = pts(m, 'waist').at(-1), steps = pts(m, 'steps').find((x) => x.day === today), rhr = pts(m, 'rhr').at(-1), night = w.sleeps.filter((x) => !x.nap).sort((a, b) => (a.day < b.day ? 1 : -1))[0], sc = disciplineFor(s, w, addDays(today, -6), today), from = (weight.filter((x) => x.day <= s.challenge.start).at(-1) ?? weight[0])?.value, way = last && from && s.goalWeight && from !== s.goalWeight ? (from - last.value) / (from - s.goalWeight) : null;
  return <Page title={L('صحتي', 'My health')}>
    <section className="mb-8"><p className="font-medium">{L('الوزن', 'Weight')}{last && <span className="text-dim">، {fmtDay(last.day, ar, { day: 'numeric', month: 'long' })}</span>}</p><p className="mt-3 flex items-baseline gap-3"><Num className="text-[128px] text-hotx">{last ? fmt(last.value) : '–'}</Num>{last && <span className="text-2xl font-bold">{L('كغ', 'kg')}</span>}</p>
      <p className="mt-4 text-lg">{last && weight.length > 1 ? <><b>{signed(last.value - from!)}</b> {L('من البداية', 'since the start')}{avg !== null && <>{L('، ', ', ')}{L('متوسط 7 أيام', '7-day average')} <b>{fmt(avg)}</b></>}</> : last ? L('قياس كمان وبيبلش الاتجاه يبين.', 'One more reading and a trend starts.') : L('سجّل أول قياس من الجسم والقياسات.', 'Log the first reading in Body.')}</p>
      {way !== null && <div className="mt-5"><Ticks value={way} label={L(`${Math.round(Math.max(0, way) * 100)}% من الطريق للهدف`, `${Math.round(Math.max(0, way) * 100)}% of the way to the goal`)} /><p className="mt-1 flex justify-between text-sm text-dim"><span>{fmt(from)}</span><span>{L('الهدف', 'Goal')} {fmt(s.goalWeight)}</span></p></div>}</section>
    <div className="mb-10 grid grid-cols-2 gap-x-6 border-y border-line py-2 lg:grid-cols-5"><Stat href="/sleep/" label={L('آخر نوم', 'Last sleep')} value={night ? `${Math.floor(night.asleep / 60)}:${String(night.asleep % 60).padStart(2, '0')}` : '–'} sub={night ? (night.awakenings === null ? L('الاستيقاظ غير معروف', 'Awakenings unknown') : L(`صحيت ${night.awakenings} مرات`, `Woke ${night.awakenings} times`)) : L('ما في نوم مسجل', 'No sleep yet')} /><Stat href="/health/" label={L('خطوات اليوم', 'Steps today')} value={steps ? fmt(steps.value, 0) : '–'} sub={L(`الهدف ${fmt(s.stepsGoal, 0)}`, `Goal ${fmt(s.stepsGoal, 0)}`)} /><Stat href="/body/" label={L('الخصر', 'Waist')} value={waist ? fmt(waist.value) : '–'} unit={waist ? L('سم', 'cm') : undefined} /><Stat href="/health/" label={L('نبض الراحة', 'Resting pulse')} value={rhr ? fmt(rhr.value, 0) : '–'} /><Stat href="/analytics/" label={L('الانضباط', 'Discipline')} value={sc.score ?? '–'} sub={L('من 100', 'out of 100')} /></div>
    <Sections tab="/me/" /></Page>;
}
