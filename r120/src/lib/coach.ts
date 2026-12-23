import { addDays, diff, fmtDay, type Day } from './dates';
import { fit, mean, trailing, type Point } from './stats';
import { exName, norm } from './library';
import type { Content, Measure, Round, Sleep } from './types';
/* R120 COACH: answers from the records on this device, with dates, sample size and gaps. No model and no network. */
export interface Data { today: Day; rounds: Round[]; measures: Measure[]; sleeps: Sleep[]; content: Content[]; start: Day }
export interface Answer { text: string; facts: { label: string; value: string; day?: Day }[]; gaps: string[]; topic: Topic }
export type Topic = 'rope' | 'pullups' | 'recomp' | 'video' | 'sleep' | 'weight' | 'kettlebell' | 'unknown';
const n1 = (x: number) => String(Math.round(x * 10) / 10);
export function topicOf(q: string): Topic {
  const t = norm(q), has = (...w: string[]) => w.some((x) => t.includes(norm(x)));
  if (has('فيديو', 'مقطع', 'مونتاج', 'video', 'clip')) return 'video';
  if (has('خصر', 'waist') && has('وزن', 'weight')) return 'recomp';
  if (has('حبل', 'نط', 'rope', 'jump')) return 'rope';
  if (has('عقله', 'عقلات', 'pull')) return 'pullups';
  if (has('نوم', 'نمت', 'sleep', 'استيقاظ')) return 'sleep';
  if (has('وزن', 'weight', 'نزلت')) return 'weight';
  if (has('كيتل', 'kettlebell', 'سوينغ', 'ارجحه')) return 'kettlebell';
  return 'unknown';
}
const L = { ar: true };
export function ask(q: string, d: Data, days: number, ar = L.ar): Answer {
  const topic = topicOf(q), from = days === 0 ? d.today : addDays(d.today, -days + 1), f = (x: Day) => fmtDay(x, ar, { day: 'numeric', month: 'short' }), t = (a: string, e: string) => (ar ? a : e), facts: Answer['facts'] = [], gaps: string[] = [];
  const pts = (m: string): Point[] => d.measures.filter((x) => x.metric === m && x.day >= from && x.day <= d.today).map(({ day, value }) => ({ day, value })).sort((a, b) => (a.day < b.day ? -1 : 1));
  const none = (a: string, e: string): Answer => ({ topic, text: t('ما في بيانات كافية لجاوبك.', 'Not enough records to answer.'), facts, gaps: [t(a, e)] });
  const halves = (skill: (r: Round) => boolean, val: (r: Round) => number) => { const rs = d.rounds.filter((r) => r.day >= from && r.day <= d.today && skill(r)).sort((a, b) => (a.day < b.day ? -1 : 1)), dates = [...new Set(rs.map((r) => r.day))]; if (dates.length < 2) return { rs, dates, a: null, b: null }; const cut = dates[Math.ceil(dates.length / 2)]!, best = (x: Round[]) => x.reduce((m, r) => (val(r) > val(m) ? r : m)); return { rs, dates, a: best(rs.filter((r) => r.day < cut)), b: best(rs.filter((r) => r.day >= cut)) }; };
  if (topic === 'rope') {
    // the same movement on both sides, otherwise a harder skill would look like a drop
    const by = new Map<string, number>(); for (const r of d.rounds) if (r.counting === 'jumps' && r.day >= from) by.set(r.ex, (by.get(r.ex) ?? 0) + 1); const main = [...by].sort((a, b) => b[1] - a[1])[0]?.[0];
    const h = halves((r) => r.ex === main && r.counting === 'jumps', (r) => r.best ?? r.value); if (!h.a || !h.b) return none(`عندي ${h.dates.length} يوم حبل مسجل بهالفترة، وبدي يومين على الأقل.`, `${h.dates.length} rope day(s) in this range; two are needed.`);
    const x = h.a.best ?? h.a.value, y = h.b.best ?? h.b.value, name = exName(main!, ar); facts.push({ label: t('أفضل سلسلة بالبداية', 'Best streak early'), value: String(x), day: h.a.day }, { label: t('أفضل سلسلة بعدها', 'Best streak later'), value: String(y), day: h.b.day }, { label: t('أيام مسجلة', 'Days recorded'), value: String(h.dates.length) });
    return { topic, facts, gaps, text: y > x ? t(`إي، تحسّن. أفضل سلسلة بحركة "${name}" طلعت من ${x} لـ ${y}.`, `Yes. Your best ${name} streak went from ${x} to ${y}.`) : y === x ? t(`ثابت على ${x} بحركة "${name}".`, `Steady at ${x} for ${name}.`) : t(`مو بهالفترة. أفضل سلسلة بحركة "${name}" كانت ${x}، وبعدها ${y}.`, `Not in this range: best ${name} streak was ${x}, then ${y}.`) };
  }
  if (topic === 'pullups') {
    const rs = d.rounds.filter((r) => ['pull-ups', 'chin-ups', 'neutral-grip-pull-up'].includes(r.ex) && r.counting === 'reps' && r.day <= d.today), st = rs.filter((r) => !r.assist && !r.band).sort((a, b) => b.value - a.value)[0], as = d.rounds.filter((r) => r.day <= d.today && (r.ex === 'band-assisted-pull-up' || r.ex === 'machine-assisted-pull-up' || r.assist > 0 || r.band)).sort((a, b) => b.value - a.value)[0], hang = d.rounds.filter((r) => /hang/.test(r.ex) && r.counting === 'time').sort((a, b) => b.value - a.value)[0];
    if (!st && !as && !hang) return none('ما في أي عقلة أو تعلّق مسجل لهلق.', 'No pull-up or hang recorded yet.');
    const best = st?.value ?? 0; if (st) facts.push({ label: t('أفضل عقلات بدون مساعدة', 'Best strict set'), value: String(best), day: st.day }); if (as) facts.push({ label: t('مع مساعدة (منفصلة)', 'Assisted (separate)'), value: String(as.value), day: as.day }); if (hang) facts.push({ label: t('أطول تعلّق', 'Longest hang'), value: `${hang.value} ${t('ثانية', 's')}`, day: hang.day });
    if (!st) gaps.push(t('ما في عقلة بدون مساعدة مسجلة.', 'No strict rep recorded.'));
    const next = [1, 3, 5, 8, 10].find((x) => x > best);
    return { topic, facts, gaps, text: best >= 10 ? t('وصلت للعشرة وعدّيتها.', 'You are already at ten.') : t(`باقيلك ${10 - best} لتوصل لعشر عقلات. المحطة الجاية ${next}.`, `${10 - best} to go. The next milestone is ${next}.`) };
  }
  if (topic === 'recomp') {
    const w = pts('weight'), c = pts('waist'), fw = fit(w), fc = fit(c); if (!fw || !fc || w.length < 4 || c.length < 2) return none(`عندي ${w.length} قياس وزن و${c.length} قياس خصر. بدي 4 أوزان وقياسين خصر على الأقل.`, `${w.length} weights and ${c.length} waists; at least 4 and 2 are needed.`);
    const a = fw.slope * 7, b = fc.slope * 7; facts.push({ label: t('تغيّر الوزن بالأسبوع', 'Weight per week'), value: `${n1(a)} ${t('كغ', 'kg')}` }, { label: t('تغيّر الخصر بالأسبوع', 'Waist per week'), value: `${n1(b)} ${t('سم', 'cm')}` }, { label: t('قياسات الوزن', 'Weights'), value: String(w.length), day: w.at(-1)!.day }, { label: t('قياسات الخصر', 'Waists'), value: String(c.length), day: c.at(-1)!.day });
    const flat = Math.abs(a) < 0.2, down = b < -0.1; if (!pts('muscle').length && !pts('fat').length) gaps.push(t('ما في قياس عضلات أو دهون ليأكد السبب.', 'No muscle or fat reading to confirm why.'));
    return { topic, facts, gaps, text: flat && down ? t('الأرقام بتأكد: الوزن شبه ثابت والخصر عم ينزل. هالشي ممكن يصير لما تنزل الدهون وتزيد العضلات أو الماء، بس الوزن والخصر لحالهم ما بيثبتوا السبب.', 'The records agree: weight is about flat while waist is falling. Losing fat while gaining muscle or water can look like this, but these two numbers alone cannot prove it.') : t(`الأرقام بهالفترة ما بتقول هيك: الوزن ${n1(a)} كغ والخصر ${n1(b)} سم بالأسبوع.`, `The records don't show that here: weight ${n1(a)} kg and waist ${n1(b)} cm a week.`) };
  }
  if (topic === 'video') {
    const r = d.content.filter((x) => x.state === 'ready').sort((a, b) => (a.day < b.day ? -1 : 1)), near = d.content.filter((x) => x.state === 'editing' || x.state === 'selected'); for (const x of r) facts.push({ label: x.title, value: t('جاهز', 'Ready'), day: x.day }); if (!r.length && near.length) for (const x of near.slice(0, 3)) facts.push({ label: x.title, value: t('لسا بالتجهيز', 'In progress'), day: x.day });
    return { topic, facts, gaps: r.some((x) => !x.approvedAt) ? [t('الجاهز لسا بدو موافقتك النهائية قبل النشر.', 'Ready items still need your final approval.')] : [], text: r.length ? t(`عندك ${r.length} جاهز، أقدمهم "${r[0]!.title}".`, `${r.length} ready; the oldest is "${r[0]!.title}".`) : t('ما في فيديو جاهز هلق.', 'No video is ready right now.') };
  }
  if (topic === 'sleep') {
    const s = d.sleeps.filter((x) => !x.nap && x.day >= from && x.day <= d.today); if (!s.length) return none('ما في نوم مسجل بهالفترة.', 'No sleep recorded in this range.');
    const known = s.filter((x) => x.awakenings !== null), span = Math.max(1, diff(from > d.start ? from : d.start, d.today) + 1), avg = mean(s.map((x) => x.asleep))!; facts.push({ label: t('ليالي مسجلة', 'Nights recorded'), value: `${s.length} / ${Math.max(span, s.length)}` }); if (known.length) facts.push({ label: t('متوسط الاستيقاظ', 'Average awakenings'), value: n1(mean(known.map((x) => x.awakenings!))!) }); if (known.length < s.length) gaps.push(t(`${s.length - known.length} ليلة بدون معلومات عن الاستيقاظ.`, `${s.length - known.length} night(s) without awakening data.`));
    return { topic, facts, gaps, text: t(`متوسط نومك ${Math.floor(avg / 60)} ساعة و${Math.round(avg % 60)} دقيقة.`, `You sleep ${Math.floor(avg / 60)} h ${Math.round(avg % 60)} min on average.`) };
  }
  if (topic === 'weight') {
    const w = pts('weight'); if (w.length < 2) return none(`عندي ${w.length} قياس وزن بهالفترة.`, `${w.length} weight reading(s) in this range.`);
    const a = w[0]!, b = w.at(-1)!, avg = trailing(w, d.today, 7), dlt = b.value - a.value; facts.push({ label: t('أول قياس', 'First'), value: n1(a.value), day: a.day }, { label: t('آخر قياس', 'Latest'), value: n1(b.value), day: b.day }); if (avg !== null) facts.push({ label: t('متوسط 7 أيام', '7-day average'), value: n1(avg) }); else gaps.push(t('ما في وزن بآخر 7 أيام.', 'No weight in the last 7 days.'));
    return { topic, facts, gaps, text: Math.abs(dlt) < 0.05 ? t('الوزن ثابت بهالفترة.', 'Weight is unchanged.') : t(`${dlt < 0 ? 'نزلت' : 'زدت'} ${n1(Math.abs(dlt))} كغ بين القياسين.`, `${dlt < 0 ? 'Down' : 'Up'} ${n1(Math.abs(dlt))} kg between the two readings.`) };
  }
  if (topic === 'kettlebell') {
    const h = halves((r) => r.ex === 'kettlebell-swing' && r.counting === 'reps', (r) => r.value); if (!h.rs.length) return none('ما في أرجحة مسجلة بهالفترة.', 'No swings recorded in this range.');
    const loads = [...new Set(h.rs.map((r) => r.load))].sort((a, b) => a - b); for (const l of loads) { const b = h.rs.filter((r) => r.load === l).sort((x, y) => y.value - x.value)[0]!; facts.push({ label: `${l} ${t('كغ', 'kg')}`, value: `${b.value}`, day: b.day }); }
    return { topic, facts, gaps, text: t('هي أفضل جولة أرجحة لكل وزن. كل وزن إلو سجل لحاله.', 'Your best swing set at each load. Every load has its own record.') };
  }
  return { topic, facts, gaps, text: t('بقدر جاوبك عن الحبل، العقلة، الكيتل بيل، الوزن، الخصر، النوم، والفيديوهات. جرّب سؤال عن وحدة منهم.', 'I can answer about rope, pull-ups, kettlebell, weight, waist, sleep and videos. Try one of those.') };
}
