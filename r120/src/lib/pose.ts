/* Form coach: turns pose landmarks (MediaPipe order, in pixels) into reps and one correction at a time. No DOM, so it is tested on its own.
   Severity: `red` is a clear deviation, `yellow` asks for a look because the camera can only estimate it. */
export const J = { nose: 0, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28, heelL: 29, heelR: 30, toeL: 31, toeR: 32 } as const;
export type Joint = keyof typeof J; type Side = 'L' | 'R'; type P = { x: number; y: number; v: number }; type Pts = Record<Joint, P>;
export interface Lm { x: number; y: number; visibility?: number }
export type DrillKey = 'squat' | 'pullup' | 'rope' | 'hinge' | 'swing' | 'press' | 'hang' | 'deadlift' | 'row' | 'curl' | 'lunge' | 'clean';
const ang = (a: P, b: P, c: P) => { const u = [a.x - b.x, a.y - b.y] as const, v = [c.x - b.x, c.y - b.y] as const, d = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); return (Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI; };
const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });
const LEG: Joint[] = ['shL', 'shR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'], ARM: Joint[] = ['shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR'];
/** Drills judged by the elbow from the side. */
const PULL: readonly DrillKey[] = ['row', 'curl'];
export interface Drill { ar: string; en: string; ex: string; view: 'side' | 'front'; low: number; high: number; dip: number; hold?: boolean; need: Joint[]; checks: Fault[]; limits: { ar: string; en: string } }
export type Fault = 'depth' | 'lean' | 'heel' | 'squatty' | 'shallow' | 'lockout' | 'back' | 'high' | 'elbow' | 'tilt' | 'chin' | 'extend' | 'sway' | 'even' | 'drop' | 'straight' | 'jump' | 'wide' | 'knees' | 'rise' | 'pull' | 'curlup' | 'split';
export const DRILLS: Record<DrillKey, Drill> = {
  squat: { ar: 'سكوات غوبلت', en: 'Goblet squat', ex: 'kettlebell-goblet-squat', view: 'side', low: 100, high: 158, dip: 135, need: LEG, checks: ['depth', 'lean', 'heel'], limits: { ar: 'من الجنب ما بتشوف الكاميرا إذا الركب داخلة لجوا، ولا وزن الكيتل بيل.', en: 'From the side the camera cannot see knees caving in, or the load.' } },
  pullup: { ar: 'عقلة نظيفة', en: 'Strict pull-up', ex: 'pull-ups', view: 'front', low: 88, high: 148, dip: 120, need: ARM, checks: ['chin', 'extend', 'sway', 'even', 'drop'], limits: { ar: 'ما في تمييز للبار نفسه، فمرور الدقن مقدّر من ارتفاع الإيدين.', en: 'The bar itself is not detected: chin clearance is estimated from the hands.' } },
  rope: { ar: 'نط الحبل', en: 'Basic bounce', ex: 'rope-basic-bounce', view: 'front', low: 0, high: 0, dip: 0, need: [...ARM, 'knL', 'knR', 'anL', 'anR'], checks: ['jump', 'wide', 'knees'], limits: { ar: 'العد للنطات مو لدوران الحبل. الحبل ما بينشاف بشكل موثوق.', en: 'This counts jumps, not rope turns. The rope is not tracked.' } },
  hinge: { ar: 'انحناء الورك', en: 'Hip hinge', ex: 'kettlebell-romanian-deadlift', view: 'side', low: 112, high: 162, dip: 140, need: LEG, checks: ['shallow', 'squatty', 'lockout', 'back'], limits: { ar: 'ما فينا نحكم على تقوّس أسفل الضهر.', en: 'Lower-back rounding cannot be judged.' } },
  swing: { ar: 'أرجحة', en: 'Swing', ex: 'kettlebell-swing', view: 'side', low: 115, high: 162, dip: 140, need: LEG, checks: ['shallow', 'squatty', 'lockout', 'back', 'high'], limits: { ar: 'الحركة السريعة بإضاءة ضعيفة بتضيّع التتبّع.', en: 'Fast movement in low light loses tracking.' } },
  press: { ar: 'ضغط فوق الراس', en: 'Overhead press', ex: 'single-arm-kettlebell-military-press-to-side', view: 'front', low: 90, high: 155, dip: 0, need: ARM, checks: ['elbow', 'tilt'], limits: { ar: 'العمق لقدام وورا ما بينقاس من قدام.', en: 'Forward and back drift is not measured from the front.' } },
  deadlift: { ar: 'ديدلفت سومو', en: 'Sumo deadlift', ex: 'kettlebell-sumo-deadlift', view: 'side', low: 115, high: 160, dip: 138, need: LEG, checks: ['shallow', 'lockout', 'back'], limits: { ar: 'ما فينا نحكم على تقوّس أسفل الضهر، ولا على فتحة الركب من الجنب.', en: 'Lower-back rounding and knee width cannot be judged from the side.' } },
  row: { ar: 'تجديف', en: 'Row', ex: 'kettlebell-row', view: 'side', low: 105, high: 148, dip: 128, need: [...ARM, 'knL', 'knR'], checks: ['pull', 'extend', 'rise'], limits: { ar: 'ما فينا نحكم على تقوّس أسفل الضهر.', en: 'Lower-back rounding cannot be judged.' } },
  curl: { ar: 'ثني الذراعين', en: 'Goblet curl', ex: 'kettlebell-goblet-curl', view: 'side', low: 78, high: 145, dip: 112, need: ARM, checks: ['curlup', 'extend', 'back'], limits: { ar: 'الكاميرا بتشوف الإيد القريبة منها بس.', en: 'Only the arm nearer the camera is judged.' } },
  lunge: { ar: 'اندفاع لورا', en: 'Reverse lunge', ex: 'kettlebell-reverse-lunge', view: 'side', low: 112, high: 158, dip: 140, need: LEG, checks: ['split', 'lean'], limits: { ar: 'من الجنب ما بتشوف الكاميرا إذا الركبة داخلة لجوا.', en: 'From the side the camera cannot see the knee caving in.' } },
  clean: { ar: 'كلين', en: 'Clean', ex: 'kettlebell-clean', view: 'side', low: 118, high: 160, dip: 140, need: LEG, checks: ['shallow', 'squatty', 'lockout', 'back', 'high'], limits: { ar: 'ما فينا نحكم على لفّة الكيتل بيل حوالين الإيد.', en: 'How the bell turns around the hand is not judged.' } },
  hang: { ar: 'تعلّق', en: 'Dead hang', ex: 'dead-hang', view: 'front', low: 0, high: 0, dip: 0, hold: true, need: ARM, checks: ['straight', 'sway'], limits: { ar: 'ما فينا نحكم على قوة القبضة.', en: 'Grip is not judged.' } },
};
export const FAULTS: Record<Fault, { ar: string; en: string; level: 'red' | 'yellow'; at: string[] }> = {
  depth: { ar: 'انزل أكتر شوي', en: 'Go a little deeper', level: 'red', at: ['hip', 'kn'] }, lean: { ar: 'ارفع صدرك', en: 'Lift your chest', level: 'red', at: ['sh', 'hip'] }, heel: { ar: 'نزّل كعبك على الأرض', en: 'Heels down', level: 'yellow', at: ['an'] },
  squatty: { ar: 'ادفع وركك لورا بدل ما تنزل', en: 'Push the hips back', level: 'red', at: ['kn', 'hip'] }, shallow: { ar: 'ادفع وركك لورا أكتر', en: 'Hinge further back', level: 'yellow', at: ['hip'] }, lockout: { ar: 'افرد وركك للآخر', en: 'Finish the hips', level: 'red', at: ['hip'] },
  back: { ar: 'وقّف مستقيم، لا ترجع لورا', en: 'Stand tall, no leaning back', level: 'red', at: ['sh', 'hip'] }, high: { ar: 'وقّف الأرجحة عند الصدر', en: 'Stop at chest height', level: 'red', at: ['wr'] }, elbow: { ar: 'افرد كوعك فوق راسك', en: 'Lock the elbow out', level: 'red', at: ['el'] },
  tilt: { ar: 'لا تميل على جنب', en: 'Do not lean sideways', level: 'red', at: ['sh', 'hip'] }, chin: { ar: 'اسحب أعلى شوي', en: 'Pull a little higher', level: 'yellow', at: ['sh', 'el'] }, extend: { ar: 'انزل للآخر وافرد كوعك', en: 'All the way down', level: 'red', at: ['el'] },
  sway: { ar: 'ثبّت جسمك', en: 'Stop the swing', level: 'red', at: ['hip', 'an'] }, even: { ar: 'راجع توازن الكتفين', en: 'Check your shoulders are level', level: 'yellow', at: ['sh'] }, drop: { ar: 'انزل ببطء أكتر', en: 'Lower more slowly', level: 'yellow', at: ['el'] },
  straight: { ar: 'افرد إيديك', en: 'Straighten your arms', level: 'red', at: ['el'] }, jump: { ar: 'نط أوطى', en: 'Jump lower', level: 'yellow', at: ['an'] }, wide: { ar: 'قرّب إيديك من خصرك', en: 'Hands closer to the waist', level: 'yellow', at: ['wr'] }, knees: { ar: 'نط من مشط القدم', en: 'Bounce from the ankles', level: 'yellow', at: ['kn'] },
  rise: { ar: 'خليك منحني، لا توقف', en: 'Stay bent over', level: 'red', at: ['sh', 'hip'] }, pull: { ar: 'اسحب كوعك لورا أكتر', en: 'Pull the elbow further back', level: 'red', at: ['el'] }, curlup: { ar: 'اطلع للآخر', en: 'Curl all the way up', level: 'yellow', at: ['el'] }, split: { ar: 'نزّل وركك أكتر', en: 'Sink a little lower', level: 'red', at: ['hip', 'kn'] },
};
/** What a repetition that turned back too early is called, and one that never finished. */
const SHORT: Partial<Record<DrillKey, Fault>> = { squat: 'depth', pullup: 'chin', row: 'pull', curl: 'curlup', lunge: 'split' }, UNDONE: Partial<Record<DrillKey, Fault>> = { pullup: 'extend', row: 'extend', curl: 'extend', press: 'elbow', squat: 'depth', lunge: 'split' };
export interface Out { visible: boolean; reason: 'none' | 'nobody' | 'joints' | 'settling'; missing: string[]; confidence: number; rep: boolean; cleanRep: boolean; faults: Fault[]; active: Fault[]; reps: number; clean: number; held: number; side: Side; points: Pts | null; angle: number | null; pace: number }

export class Coach {
  d: Drill; reps = 0; clean = 0; held = 0; counts: Partial<Record<Fault, number>> = {}; marks: { t: number; code: Fault }[] = []; repTimes: number[] = [];
  private run: Partial<Record<Fault, number>> = {}; private repFaults = new Set<Fault>(); private state: 'up' | 'down' = 'up'; private min = 999; private dipMin = 999; private peak = 0; private s: Pts | null = null; private side: Side = 'L'; private last = 0; private lost = 0; private steady = 0;
  private ready: boolean; private topGap = 9; private botAt = 0; private jt = 0; private stamps: number[] = []; private base?: number; private lo = 0; private hi = 0; private air = false; private high = 0; private t = 0;
  constructor(public kind: DrillKey, private skip: readonly Fault[] = []) { this.d = DRILLS[kind]; this.ready = kind !== 'press'; }
  /** lm: 33 points in pixels, t in ms from the start of the set. */
  update(lm: Lm[] | null | undefined, t: number): Out {
    const out: Out = { visible: false, reason: 'nobody', missing: [], confidence: 0, rep: false, cleanRep: false, faults: [], active: [], reps: this.reps, clean: this.clean, held: this.held, side: this.side, points: null, angle: null, pace: 0 };
    const dt = this.last ? Math.min(200, t - this.last) : 0; this.last = t; this.t = t;
    if (!lm || lm.length < 33) return this.lose(dt, out);
    const a = this.kind === 'rope' ? 0.85 : 0.6, p = {} as Pts;
    for (const k of Object.keys(J) as Joint[]) { const q = lm[J[k]]!, o = this.s?.[k]; p[k] = { x: o ? o.x + (q.x - o.x) * a : q.x, y: o ? o.y + (q.y - o.y) * a : q.y, v: q.visibility ?? 1 }; }
    // from the side one half of the body hides the other, so only the better half has to be seen
    const front = this.d.view === 'front', need = (s: Side) => this.d.need.filter((k) => k.endsWith(s)), conf = (s: Side) => Math.min(...need(s).map((k) => p[k].v));
    out.confidence = front ? Math.min(conf('L'), conf('R')) : Math.max(conf('L'), conf('R'));
    if (out.confidence < 0.5) { const s: Side = conf('L') > conf('R') ? 'L' : 'R'; out.reason = 'joints'; out.missing = [...new Set((front ? this.d.need : need(s)).filter((k) => p[k].v < 0.5).map((k) => k.slice(0, -1)))]; return this.lose(dt, out); }
    this.lost = 0; this.s = p; out.visible = true; out.points = p; this.steady++; out.reason = this.steady < 5 ? 'settling' : 'none';
    if (!front) { const v = (s: Side) => p[`sh${s}`].v + p[`hip${s}`].v + p[`kn${s}`].v + p[`an${s}`].v, o: Side = this.side === 'L' ? 'R' : 'L'; if (v(o) > v(this.side) + 0.5) this.side = o; }
    out.side = this.side;
    const S = this.side, sh = mid(p.shL, p.shR), hip = mid(p.hipL, p.hipR), torso = Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1, now: Fault[] = [];
    if (this.kind === 'rope') this.rope(p, hip, torso, t, now, out);
    else if (this.kind === 'hang') this.hang(p, hip, torso, dt, now, out);
    else {
      let m: number;
      if (!front) {
        const G = { sh: p[`sh${S}`], hip: p[`hip${S}`], kn: p[`kn${S}`], an: p[`an${S}`], el: p[`el${S}`], wr: p[`wr${S}`], toe: p[`toe${S}`], heel: p[`heel${S}`] }, knee = ang(G.hip, G.kn, G.an), hipA = ang(G.sh, G.hip, G.kn), face = Math.sign(G.toe.x - G.heel.x) || 1, lean = (Math.atan2((G.sh.x - G.hip.x) * face, G.hip.y - G.sh.y) * 180) / Math.PI;
        m = PULL.includes(this.kind) ? ang(G.sh, G.el, G.wr) : this.kind === 'squat' || this.kind === 'lunge' ? knee : hipA;
        if (this.kind === 'squat') { if (knee < 130 && lean > 52) now.push('lean'); if (knee < 130 && G.toe.y - G.heel.y > torso * 0.16) now.push('heel'); }
        else if (this.kind === 'row') { if (lean < 25) { if (m < 128) now.push('rise'); this.dipMin = 999; if (this.state === 'up') return this.close(now, out); } } // standing with the bell is not a row
        else if (this.kind === 'curl') { if (lean < -13) now.push('back'); }
        else if (this.kind === 'lunge') { if (knee < 130 && lean > 38) now.push('lean'); }
        else { if (this.kind !== 'deadlift' && m < 125 && knee < (this.kind === 'swing' || this.kind === 'clean' ? 95 : 85)) now.push('squatty'); if (m > 150 && lean < -13) now.push('back'); if ((this.kind === 'swing' || this.kind === 'clean') && G.wr.y < p.nose.y - torso * 0.08) now.push('high'); }
      } else if (this.kind === 'press') {
        const s: Side = p.wrL.y < p.wrR.y ? 'L' : 'R', wr = p[`wr${s}`]; m = ang(p[`sh${s}`], p[`el${s}`], wr); out.side = s;
        if (wr.y > p[`sh${s}`].y + torso * 0.25) return this.close(now, out); // bell is down, not pressing
        if (!this.ready) { if (m < this.d.low) this.ready = true; else return this.close(now, out); }
        if (m > 150 && wr.y > p.nose.y) m = 150;
        if ((Math.abs(Math.atan2(sh.x - hip.x, hip.y - sh.y)) * 180) / Math.PI > 14) now.push('tilt');
      } else {
        const wr = mid(p.wrL, p.wrR); m = (ang(p.shL, p.elL, p.wrL) + ang(p.shR, p.elR, p.wrR)) / 2;
        if (wr.y > sh.y - torso * 0.1) { this.state = 'up'; this.min = this.dipMin = 999; return this.close(now, out); } // not on the bar
        if (this.state === 'down') this.topGap = Math.min(this.topGap, (p.nose.y - wr.y) / torso);
        if (Math.abs(hip.x - wr.x) / torso > 0.38) now.push('sway');
        if (m < 130 && Math.abs(p.shL.y - p.shR.y) / (Math.abs(p.shL.x - p.shR.x) || 1) > 0.27) now.push('even');
      }
      out.angle = Math.round(m); this.cycle(m, out);
    }
    return this.close(now, out);
  }
  private lose(dt: number, out: Out) { this.lost += dt; this.steady = 0; if (this.lost > 600) { this.s = null; this.run = {}; } return out; }
  private cycle(m: number, out: Out) {
    const d = this.d, k = this.kind;
    if (this.state === 'up') {
      this.dipMin = Math.min(this.dipMin, m);
      if (m < d.low) { this.state = 'down'; this.min = m; this.peak = m; this.topGap = 9; this.botAt = this.t; }
      else if (m > d.high) { if (d.dip && this.dipMin < d.dip) this.hit(SHORT[k] ?? 'shallow', out); this.dipMin = 999; }
    } else {
      if (m < this.min) { this.min = m; this.peak = m; }
      if (m <= this.min + 6) this.botAt = this.t;
      this.peak = Math.max(this.peak, m);
      if (m > d.high) {
        this.state = 'up'; this.dipMin = 999; this.peak = 0;
        if (k === 'pullup') { if (this.topGap > 0.1) this.hit('chin', out); if (this.t - this.botAt < 350) this.hit('drop', out); }
        this.rep(out);
      } else if (this.peak > this.min + 28 && m < this.peak - 22) { this.hit(UNDONE[k] ?? 'lockout', out); this.min = m; this.peak = m; } // turned round before finishing
    }
  }
  private rope(p: Pts, hip: P, torso: number, t: number, now: Fault[], out: Out) {
    const y = hip.y; if (this.base === undefined) { this.base = y; this.lo = y; this.hi = y; }
    this.base += (y - this.base) * 0.06; const up = (this.base - y) / torso;
    if (up > 0.018 && !this.air) { this.air = true; this.lo = y; }
    if (this.air) this.lo = Math.min(this.lo, y); else this.hi = Math.max(this.hi, y);
    if (this.air && up < -0.008) { this.air = false; const h = (this.hi - this.lo) / torso; this.hi = y; if (t - this.jt > 210 && h > 0.03) { this.jt = t; if (h > 0.34) { if (++this.high >= 2) this.hit('jump', out); } else this.high = 0; this.rep(out); this.stamps = [...this.stamps, t].filter((x) => t - x < 6000); } }
    out.pace = this.stamps.length > 3 ? Math.round(((this.stamps.length - 1) * 60000) / (this.stamps.at(-1)! - this.stamps[0]!)) : 0;
    if (Math.abs(p.wrL.x - hip.x) / torso > 1 && Math.abs(p.wrR.x - hip.x) / torso > 1) now.push('wide');
    if ((ang(p.hipL, p.knL, p.anL) + ang(p.hipR, p.knR, p.anR)) / 2 < 128) now.push('knees');
  }
  private hang(p: Pts, hip: P, torso: number, dt: number, now: Fault[], out: Out) {
    const wr = mid(p.wrL, p.wrR); if (wr.y > p.nose.y - torso * 0.1) return;
    this.held += dt; out.held = this.held;
    if ((ang(p.shL, p.elL, p.wrL) + ang(p.shR, p.elR, p.wrR)) / 2 < 140) now.push('straight'); if (Math.abs(hip.x - wr.x) / torso > 0.34) now.push('sway');
  }
  private rep(out: Out) { this.reps++; out.rep = true; this.repTimes.push(this.t); if (!this.repFaults.size) { this.clean++; out.cleanRep = true; } this.repFaults.clear(); }
  private hit(f: Fault, out: Out) { if (this.skip.includes(f)) return; this.counts[f] = (this.counts[f] ?? 0) + 1; this.repFaults.add(f); this.marks.push({ t: this.t, code: f }); out.faults.push(f); }
  private close(now: Fault[], out: Out) { // a posture fault must last four frames, and is reported once until it clears
    for (const f of now) { this.run[f] = (this.run[f] ?? 0) + 1; if (this.run[f] === 4) this.hit(f, out); }
    for (const f of Object.keys(this.run) as Fault[]) if (!now.includes(f)) this.run[f] = 0;
    out.active = now.filter((f) => (this.run[f] ?? 0) >= 4 && !this.skip.includes(f)); out.reps = this.reps; out.clean = this.clean; out.held = this.held; return out;
  }
}
/** One correction at a time: clear deviations first, and the same words not again for a while. */
export class Feedback {
  private at: Partial<Record<Fault, number>> = {}; private lastAny = -1e9;
  constructor(private gap = 2500, private same = 6000) {}
  pick(f: Fault[], t: number): Fault | null { if (t - this.lastAny < this.gap) return null; const c = [...f].sort((a, b) => (FAULTS[a].level === 'red' ? 0 : 1) - (FAULTS[b].level === 'red' ? 0 : 1)).find((x) => t - (this.at[x] ?? -1e9) >= this.same); if (!c) return null; this.at[c] = t; this.lastAny = t; return c; }
}
/* Ghost Mode: a compact skeleton is 8 joints a side plus the nose, as x,y in thousandths of the frame. */
export const TRACKED = Object.keys(J) as Joint[];
export const pack = (p: Pts, w: number, h: number) => TRACKED.flatMap((k) => [Math.round((p[k].x / w) * 1000), Math.round((p[k].y / h) * 1000)]);
export const unpack = (a: number[], w: number, h: number) => Object.fromEntries(TRACKED.map((k, i) => [k, { x: ((a[i * 2] ?? 0) / 1000) * w, y: ((a[i * 2 + 1] ?? 0) / 1000) * h, v: 1 }])) as unknown as Pts;
const shape = (a: number[], aspect: number) => { const p = unpack(a, aspect, 1), sh = mid(p.shL, p.shR), hip = mid(p.hipL, p.hipR), torso = Math.hypot(sh.x - hip.x, sh.y - hip.y); return { torso, turn: torso ? Math.abs(p.shL.x - p.shR.x) / torso : 0, tilt: (Math.atan2(sh.x - hip.x, hip.y - sh.y) * 180) / Math.PI }; };
/** Same viewpoint? Compares how wide the shoulders look (turn), how upright the camera is and how much of the frame the body fills. */
export function viewpoint(a: number[], b: number[], aspectA: number, aspectB: number): { ok: boolean; why: 'turn' | 'tilt' | 'distance' | null } {
  const x = shape(a, aspectA), y = shape(b, aspectB); if (!x.torso || !y.torso) return { ok: false, why: 'distance' };
  if (Math.abs(x.turn - y.turn) > 0.3) return { ok: false, why: 'turn' }; if (Math.abs(x.tilt - y.tilt) > 15) return { ok: false, why: 'tilt' };
  const s = x.torso / y.torso; return s > 1.6 || s < 0.62 ? { ok: false, why: 'distance' } : { ok: true, why: null };
}
/** Time in the ghost that lines up with now, starting both at the same rep. */
export function ghostTime(now: number, mine: number[], ghost: number[], speed = 1) { const n = mine.length; if (!n) return Math.max(0, now * speed); const g = ghost[n - 1]; return g === undefined ? null : g + (now - mine[n - 1]!) * speed; }
