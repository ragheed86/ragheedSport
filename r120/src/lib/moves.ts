/* The 3D athlete: how the body moves in each kettlebell and jump rope exercise. Pure geometry in metres, no drawing, so the tests can feed the same joints to the camera coach.
   x is the athlete's left, y is up, z is where they face. */
import type { DrillKey, Fault, Joint } from './pose';
export type V3 = [number, number, number];
export type MoveKey = 'squat' | 'hinge' | 'deadlift' | 'swing' | 'row' | 'press' | 'pushpress' | 'curl' | 'lunge' | 'clean' | RopeKey;
export type RopeKey = 'bounce' | 'alternate' | 'boxer' | 'run' | 'knees' | 'single' | 'side' | 'cross' | 'back' | 'double' | 'free';
/** An arm as an angle from hanging straight down (positive goes forward and up) and the distance from shoulder to wrist. Angles make swings travel on an arc. */
interface Arm { a: number; r: number; x: number }
interface Pose { hip: [y: number, z: number]; lean: number; L: Arm; R: Arm; fL: [y: number, z: number]; fR: [y: number, z: number] }
interface Key { t: number; p: Partial<Pose> }
/** Jump rope only: turns of the rope in one loop of the figure (minus is backwards), jumps in it, and corrections that don't fit this step. */
interface Rope { turns: number; jumps: number; skip?: Fault[] }
interface Move { drill: DrillKey; ex: string; ar: string; en: string; ms: number; stance: number; toes: number; hold: 'both' | 'right'; bell: 'hang' | 'arm' | 'horns'; row?: boolean; rope?: Rope; keys: Key[]; cues: [ar: string, en: string][] }
const ANKLE = 0.09, SHIN = 0.43, THIGH = 0.43, TORSO = 0.5, UPPER = 0.29, FORE = 0.26, SHOULDER = 0.18, HIP = 0.095;
const arm = (a: number, r: number, x: number): Arm => ({ a, r, x });
const both = (a: number, r: number, x = 0.05) => ({ L: arm(a, r, x), R: arm(a, r, x) });
const FLAT: [number, number] = [ANKLE, 0], STAND: Pose = { hip: [0.94, 0], lean: 2, ...both(17, 0.53), fL: FLAT, fR: FLAT };
const GOBLET = both(54, 0.27, 0.055), RACK = arm(42, 0.17, 0.2), SIDE = arm(4, 0.52, 0.27);
const HINGED: Partial<Pose> = { hip: [0.86, -0.25], lean: 66 }, SPLIT = { hip: [0.53, -0.42] as [number, number], lean: 8 }, BACK: [number, number] = [0.17, -0.86], LIFT: [number, number] = [0.2, -0.42], MID = { hip: [0.76, -0.2] as [number, number], lean: 5 };
// Jump rope. The rope is under the feet in the middle of every turn, so that is where each jump is highest.
const HANDS = both(24, 0.42, 0.36), LAND = { hip: [0.9, -0.02] as [number, number], lean: 4, ...HANDS }, UP = { hip: [1.0, -0.02] as [number, number], lean: 3, ...HANDS };
const TOES: [number, number] = [0.105, 0], AIR: [number, number] = [0.222, -0.02], CROSSED = both(32, 0.4, -0.15), ASIDE = { L: arm(30, 0.42, 0.34), R: arm(38, 0.34, -0.2) };
/** One jump on both feet, `at` its middle and `w` half its length, with the hands anywhere. */
const hop = (at: number, w: number, hands: Partial<Pose> = {}): Key[] => [{ t: at - w * 0.8, p: { ...LAND, fL: TOES, fR: TOES, ...hands } }, { t: at, p: { ...UP, fL: AIR, fR: AIR, ...hands } }, { t: at + w * 0.8, p: { ...LAND, fL: TOES, fR: TOES, ...hands } }];
/** Two jumps, one foot each: `free` is where the other foot goes. */
const step = (free: [number, number], lift = 0): Key[] => { const u = { ...UP, hip: [0.99 + lift, -0.02] as [number, number], fL: AIR, fR: AIR }; return [{ t: 0, p: { ...LAND, fR: TOES, fL: free } }, { t: 0.25, p: u }, { t: 0.5, p: { ...LAND, fL: TOES, fR: free } }, { t: 0.75, p: u }]; };
const jump = (ex: string, ar: string, en: string, ms: number, rope: Rope, keys: Key[], cues: Move['cues'], stance = 0.075): Move => ({ drill: 'rope', ex, ar, en, ms, stance, toes: 6, hold: 'both', bell: 'hang', rope, keys, cues });
export const MOVES: Record<MoveKey, Move> = {
  bounce: jump('rope-basic-bounce', 'نط بالقدمين', 'Basic bounce', 560, { turns: 1, jumps: 1 }, hop(0.5, 0.42), [['نطة صغيرة، قد ما يمرق الحبل', 'Small jumps, just enough for the rope'], ['لف الحبل من معصمك، مو من كتفك', 'Turn from the wrists, not the shoulders'], ['انزل على مشط قدمك وركبك مرتاحة', 'Land on the balls of the feet, knees soft']]),
  alternate: jump('rope-alternate-foot', 'تبديل القدمين', 'Alternate foot', 1080, { turns: 2, jumps: 2 }, step([0.2, -0.14]), [['قدم لكل لفة، متل المشي بمكانك', 'One foot a turn, like walking on the spot'], ['خلي نطتك واطية وهادية', 'Keep it low and quiet'], ['كتافك مرتاحة ونظرك لقدام', 'Shoulders loose, eyes ahead']]),
  boxer: jump('rope-boxer-step', 'خطوة الملاكم', 'Boxer step', 1120, { turns: 2, jumps: 2 }, step([0.115, 0.13]), [['انقل وزنك من رجل لرجل', 'Shift your weight from leg to leg'], ['الرجل التانية بتلمس الأرض بس', 'The other foot only touches'], ['هي حركة الراحة: خد نفسك فيها', 'This is the resting step: breathe']]),
  run: jump('rope-running-step', 'خطوة الركض', 'Running step', 960, { turns: 2, jumps: 2 }, step([0.32, -0.24]), [['اركض مكانك، كل خطوة بلفة', 'Run on the spot, a turn a step'], ['خطوات خفيفة وسريعة', 'Light, quick steps'], ['جسمك مستقيم لقدام شوي', 'Tall, leaning forward a touch']]),
  knees: jump('rope-high-knees', 'ركبة عالية', 'High knees', 1040, { turns: 2, jumps: 2, skip: ['knees'] }, step([0.52, 0.3], 0.01), [['ارفع ركبتك لمستوى وركك', 'Knee up to hip height'], ['لا تميل لورا', 'No leaning back'], ['انزل على مشط قدمك', 'Land on the ball of the foot']]),
  single: jump('rope-single-leg', 'رجل وحدة', 'Single leg', 600, { turns: 1, jumps: 1 }, [{ t: 0.16, p: { ...LAND, fL: TOES, fR: [0.34, -0.26] } }, { t: 0.5, p: { ...UP, fL: AIR, fR: [0.38, -0.28] } }, { t: 0.84, p: { ...LAND, fL: TOES, fR: [0.34, -0.26] } }], [['نص الوقت على رجل، ونصه على التانية', 'Half the time on each leg'], ['نطات صغيرة، والركبة مرتاحة', 'Tiny jumps, soft knee'], ['إذا وجعك كاحلك، ارجع للقدمين', 'If the ankle hurts, go back to both feet']], 0.045),
  side: jump('rope-side-swing', 'أرجحة جانبية', 'Side swing', 1240, { turns: 2, jumps: 2 }, [...hop(0.25, 0.2), ...hop(0.75, 0.13, ASIDE)], [['لفة جنبك، ولفة تحت رجليك', 'One turn beside you, one under'], ['إيديك سوا وقت اللفة الجانبية', 'Hands together for the side turn'], ['افتح إيديك قبل ما يوصل الحبل', 'Open the hands before the rope arrives']]),
  cross: jump('rope-criss-cross', 'المتقاطع', 'Criss-cross', 1240, { turns: 2, jumps: 2 }, [...hop(0.25, 0.2), ...hop(0.75, 0.2, CROSSED)], [['قاطع إيديك قدام بطنك', 'Cross the hands in front of your belly'], ['خلي المعاصم برّات جسمك', 'Wrists out past the body'], ['لفة مفتوحة، ولفة مقاطعة', 'One open, one crossed']]),
  back: jump('rope-backward', 'نط لورا', 'Backward', 640, { turns: -1, jumps: 1 }, hop(0.5, 0.4), [['الحبل بيبلش من قدامك وبيلف لورا', 'The rope starts in front and turns back'], ['ضهرك مستقيم', 'Back straight'], ['اسمع ضربة الحبل ونط معها', 'Listen for the rope and jump with it']]),
  double: jump('rope-double-under', 'اللفة المزدوجة', 'Double under', 860, { turns: 2, jumps: 1, skip: ['jump'] }, [{ t: 0.14, p: { ...LAND, hip: [0.86, -0.05], lean: 7, fL: TOES, fR: TOES } }, { t: 0.32, p: { ...UP, hip: [1.03, -0.02], fL: [0.24, -0.02], fR: [0.24, -0.02] } }, { t: 0.5, p: { ...UP, hip: [1.07, -0.02], fL: [0.28, -0.02], fR: [0.28, -0.02] } }, { t: 0.68, p: { ...UP, hip: [1.03, -0.02], fL: [0.24, -0.02], fR: [0.24, -0.02] } }, { t: 0.88, p: { ...LAND, fL: TOES, fR: TOES } }], [['نطة أعلى، ولفتين سريعات بالمعصم', 'Jump higher, two fast turns of the wrist'], ['رجليك مستقيمة بالهوا', 'Legs straight in the air'], ['بين كل محاولتين نط عادي', 'Bounce normally between tries']]),
  free: jump('rope-freestyle', 'تركيب حر', 'Freestyle', 2480, { turns: 4, jumps: 4 }, [...hop(0.125, 0.1), ...hop(0.375, 0.06, ASIDE), { t: 0.46, p: { ...LAND, fL: TOES, fR: TOES } }, ...hop(0.625, 0.1), ...hop(0.875, 0.1, CROSSED)], [['اربط تلات حركات بدون ما توقف', 'Link three steps without stopping'], ['إذا تعثرت، كمّل بنط عادي', 'If you trip, carry on with a bounce'], ['النظافة قبل السرعة', 'Clean before fast']]),
  squat: { drill: 'squat', ex: 'kettlebell-goblet-squat', ar: 'سكوات غوبلت', en: 'Goblet squat', ms: 3200, stance: 0.18, toes: 18, hold: 'both', bell: 'horns', keys: [{ t: 0, p: GOBLET }, { t: 0.45, p: { hip: [0.46, -0.27], lean: 28, ...GOBLET } }, { t: 0.55, p: { hip: [0.46, -0.27], lean: 28, ...GOBLET } }, { t: 0.92, p: GOBLET }],
    cues: [['الكيتل بيل لازق بصدرك', 'Bell close to the chest'], ['انزل لحد ما يصير وركك بمستوى ركبتك', 'Hips down to knee height'], ['كعبك عالأرض وصدرك مرفوع', 'Heels down, chest up']] },
  hinge: { drill: 'hinge', ex: 'kettlebell-romanian-deadlift', ar: 'ديدلفت روماني', en: 'Romanian deadlift', ms: 3400, stance: 0.13, toes: 6, hold: 'both', bell: 'hang', keys: [{ t: 0, p: {} }, { t: 0.45, p: { ...HINGED, ...both(-10, 0.54) } }, { t: 0.55, p: { ...HINGED, ...both(-10, 0.54) } }, { t: 0.92, p: {} }],
    cues: [['ادفع وركك لورا متل اللي عم يسكّر باب', 'Push the hips back as if closing a door'], ['ركبتك مثنية شوي وثابتة', 'Knees soft and still'], ['الكيتل بيل قريب من رجليك', 'Bell close to the legs']] },
  deadlift: { drill: 'deadlift', ex: 'kettlebell-sumo-deadlift', ar: 'ديدلفت سومو', en: 'Sumo deadlift', ms: 3200, stance: 0.33, toes: 35, hold: 'both', bell: 'hang', keys: [{ t: 0, p: {} }, { t: 0.45, p: { hip: [0.54, -0.24], lean: 52, ...both(-6, 0.54) } }, { t: 0.55, p: { hip: [0.54, -0.24], lean: 52, ...both(-6, 0.54) } }, { t: 0.92, p: {} }],
    cues: [['افتح رجليك أوسع من كتافك', 'Feet wider than the shoulders'], ['ضهرك مستقيم وإنت نازل', 'Flat back on the way down'], ['ادفع الأرض برجليك', 'Push the floor away']] },
  swing: { drill: 'swing', ex: 'kettlebell-swing', ar: 'أرجحة', en: 'Swing', ms: 1700, stance: 0.2, toes: 12, hold: 'both', bell: 'arm', keys: [{ t: 0, p: { hip: [0.83, -0.25], lean: 62, ...both(-32, 0.53) } }, { t: 0.42, p: both(84, 0.54) }, { t: 0.52, p: both(86, 0.54) }],
    cues: [['القوة من وركك، مو من إيديك', 'The hips do it, not the arms'], ['وقّف عند مستوى الصدر', 'Stop at chest height'], ['شد بطنك فوق', 'Brace at the top']] },
  row: { drill: 'row', ex: 'kettlebell-row', ar: 'تجديف', en: 'Row', ms: 2600, stance: 0.14, toes: 6, hold: 'both', bell: 'hang', row: true, keys: [{ t: 0, p: { ...HINGED, lean: 58, ...both(2, 0.54) } }, { t: 0.4, p: { ...HINGED, lean: 58, ...both(-16, 0.29) } }, { t: 0.55, p: { ...HINGED, lean: 58, ...both(-16, 0.29) } }, { t: 0.95, p: { ...HINGED, lean: 58, ...both(2, 0.54) } }],
    cues: [['خليك منحني وضهرك مستقيم', 'Stay bent with a flat back'], ['اسحب كوعك لورا لحد خصرك', 'Elbows back to the waist'], ['نزّل ببطء', 'Lower slowly']] },
  press: { drill: 'press', ex: 'single-arm-kettlebell-military-press-to-side', ar: 'ضغط فوق الراس', en: 'Overhead press', ms: 3000, stance: 0.14, toes: 10, hold: 'right', bell: 'hang', keys: [{ t: 0, p: { L: SIDE, R: RACK } }, { t: 0.42, p: { L: SIDE, R: arm(178, 0.545, 0.2) } }, { t: 0.55, p: { L: SIDE, R: arm(178, 0.545, 0.2) } }, { t: 0.94, p: { L: SIDE, R: RACK } }],
    cues: [['شد بطنك ولا تميل', 'Brace and do not lean'], ['افرد كوعك فوق راسك', 'Lock the elbow overhead'], ['نزّله لكتفك ببطء', 'Lower it to the shoulder slowly']] },
  pushpress: { drill: 'press', ex: 'kettlebell-push-press', ar: 'ضغط بدفع الرجلين', en: 'Push press', ms: 2800, stance: 0.14, toes: 10, hold: 'right', bell: 'hang', keys: [{ t: 0, p: { L: SIDE, R: RACK } }, { t: 0.18, p: { hip: [0.85, -0.03], lean: 4, L: SIDE, R: RACK } }, { t: 0.42, p: { L: SIDE, R: arm(178, 0.545, 0.2) } }, { t: 0.56, p: { L: SIDE, R: arm(178, 0.545, 0.2) } }, { t: 0.94, p: { L: SIDE, R: RACK } }],
    cues: [['اثني ركبك شوي', 'Dip the knees a little'], ['ادفع برجليك وطلّعه فوق راسك', 'Drive with the legs'], ['افرد كوعك فوق', 'Lock out on top']] },
  curl: { drill: 'curl', ex: 'kettlebell-goblet-curl', ar: 'ثني الذراعين', en: 'Goblet curl', ms: 2800, stance: 0.13, toes: 8, hold: 'both', bell: 'horns', keys: [{ t: 0, p: both(17, 0.54, 0.06) }, { t: 0.2, p: both(42, 0.4, 0.06) }, { t: 0.42, p: both(58, 0.2, 0.06) }, { t: 0.55, p: both(58, 0.2, 0.06) }, { t: 0.76, p: both(42, 0.4, 0.06) }, { t: 0.96, p: both(17, 0.54, 0.06) }],
    cues: [['كوعك ثابت جنب خصرك', 'Elbows still by the waist'], ['لا تهز ضهرك', 'No swinging the back'], ['افرد إيديك للآخر تحت', 'Straighten fully at the bottom']] },
  lunge: { drill: 'lunge', ex: 'kettlebell-reverse-lunge', ar: 'اندفاع لورا', en: 'Reverse lunge', ms: 5600, stance: 0.1, toes: 3, hold: 'both', bell: 'horns', keys: [{ t: 0, p: GOBLET }, { t: 0.1, p: { ...MID, ...GOBLET, fR: LIFT } }, { t: 0.2, p: { ...SPLIT, ...GOBLET, fR: BACK } }, { t: 0.26, p: { ...SPLIT, ...GOBLET, fR: BACK } }, { t: 0.36, p: { ...MID, ...GOBLET, fR: LIFT } }, { t: 0.46, p: GOBLET }, { t: 0.5, p: GOBLET }, { t: 0.6, p: { ...MID, ...GOBLET, fL: LIFT } }, { t: 0.7, p: { ...SPLIT, ...GOBLET, fL: BACK } }, { t: 0.76, p: { ...SPLIT, ...GOBLET, fL: BACK } }, { t: 0.86, p: { ...MID, ...GOBLET, fL: LIFT } }, { t: 0.96, p: GOBLET }],
    cues: [['خطوة لورا، وانزل لتحت مو لقدام', 'Step back and sink straight down'], ['الركبة اللي ورا قريبة من الأرض', 'Back knee close to the floor'], ['بدّل رجليك كل مرة', 'Switch legs every rep']] },
  clean: { drill: 'clean', ex: 'kettlebell-clean', ar: 'كلين', en: 'Clean', ms: 2600, stance: 0.2, toes: 12, hold: 'right', bell: 'hang', keys: [{ t: 0, p: { hip: [0.83, -0.25], lean: 60, L: arm(-4, 0.5, 0.27), R: arm(-26, 0.53, 0.04) } }, { t: 0.26, p: { L: SIDE, R: arm(28, 0.38, 0.16) } }, { t: 0.4, p: { L: SIDE, R: RACK } }, { t: 0.62, p: { L: SIDE, R: RACK } }, { t: 0.76, p: { hip: [0.92, -0.05], lean: 12, L: SIDE, R: arm(30, 0.42, 0.12) } }],
    cues: [['خليه قريب من جسمك', 'Keep it close to the body'], ['لف إيدك حواليه بهدوء', 'Roll the hand around it gently'], ['وقّف مستقيم والمعصم مفرود', 'Finish tall with a straight wrist']] },
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t, rad = (d: number) => (d * Math.PI) / 180;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
/** The knee or elbow between two joints, bent towards `pole`, and the far end pulled in if it is out of reach. */
export function bend(a: V3, b: V3, l1: number, l2: number, pole: V3): { mid: V3; end: V3 } {
  const d = sub(b, a), dir = unit(d), k = Math.min(Math.hypot(...d), l1 + l2 - 0.002), t = (l1 * l1 - l2 * l2 + k * k) / (2 * k), h = Math.sqrt(Math.max(0, l1 * l1 - t * t)), side = unit(sub(pole, mul(dir, dot(pole, dir))));
  return { mid: add(add(a, mul(dir, t)), mul(side, h)), end: add(a, mul(dir, k)) };
}
function poseAt(m: Move, t: number): Pose {
  const ks = m.keys, i = ks.findLastIndex((k) => k.t <= t), a = ks[Math.max(0, i)]!, b = ks[(i + 1) % ks.length]!, to = i + 1 < ks.length ? b.t : 1, f = (t - a.t) / (to - a.t || 1), e = f * f * (3 - 2 * f), p = { ...STAND, ...a.p }, q = { ...STAND, ...b.p };
  const pair = (x: [number, number], y: [number, number]): [number, number] => [mix(x[0], y[0], e), mix(x[1], y[1], e)], hand = (x: Arm, y: Arm): Arm => ({ a: mix(x.a, y.a, e), r: mix(x.r, y.r, e), x: mix(x.x, y.x, e) });
  return { hip: pair(p.hip, q.hip), lean: mix(p.lean, q.lean, e), L: hand(p.L, q.L), R: hand(p.R, q.R), fL: pair(p.fL, q.fL), fR: pair(p.fR, q.fR) };
}
export interface Body { j: Record<Joint | 'head' | 'neck' | 'pelvis' | 'chest', V3>; lean: number; bell: { at: V3; dir: V3 } }
/** Every joint at a moment of the movement; `t` runs from 0 to 1 over one repetition (two for the lunge, one a leg). */
export function bodyAt(key: MoveKey, t: number): Body {
  const m = MOVES[key], p = poseAt(m, ((t % 1) + 1) % 1), a = rad(p.lean), up: V3 = [0, Math.cos(a), Math.sin(a)], pelvis: V3 = [0, p.hip[0], p.hip[1]], chest = add(pelvis, mul(up, TORSO)), neck = add(chest, mul(up, 0.07)), look = a * 0.55, crown: V3 = [0, Math.cos(look), Math.sin(look)], front: V3 = [0, -Math.sin(look), Math.cos(look)], head = add(neck, mul(crown, 0.14)), j = { pelvis, chest, neck, head, nose: add(add(head, mul(front, 0.11)), mul(crown, -0.01)) } as Body['j'];
  for (const s of ['L', 'R'] as const) {
    const g = s === 'L' ? 1 : -1, foot = p[`f${s}`], toe = rad(m.toes), out: V3 = [Math.sin(toe) * g, 0, Math.cos(toe)], hip = add(pelvis, [HIP * g, 0, 0]), ankle: V3 = [m.stance * g, foot[0], foot[1]], leg = bend(hip, ankle, THIGH, SHIN, out), lift = Math.min(1, Math.max(0, (foot[0] - ANKLE) / 0.08));
    const sh = add(chest, [SHOULDER * g, 0, 0]), h = p[s], w = rad(h.a), hand: V3 = [h.x * g, sh[1] - Math.cos(w) * h.r, sh[2] + Math.sin(w) * h.r], easy = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); }, racked = m.hold === 'right' && s === 'R' ? easy((0.5 - h.r) / 0.2) : 0, over = easy((h.a - 45) / 90), blend = (x: V3, y: V3, k: number): V3 => [mix(x[0], y[0], k), mix(x[1], y[1], k), mix(x[2], y[2], k)], pole: V3 = m.bell === 'horns' ? [0.5 * g, -1, 0.05] : m.row ? [0.35 * g, 0.5, -1] : blend(blend([0.35 * g, -0.6, -0.8], [0.35 * g, -1, 0.1], racked), [1.2 * g, -0.1, 0.4], over * (m.hold === 'right' ? 1 : 0)), ar = bend(sh, hand, UPPER, FORE, pole);
    Object.assign(j, { [`hip${s}`]: hip, [`kn${s}`]: leg.mid, [`an${s}`]: leg.end, [`heel${s}`]: add(leg.end, [-out[0] * 0.05, -0.06 + lift * 0.05, -0.05]), [`toe${s}`]: add(leg.end, [out[0] * 0.17, -0.06 - lift * 0.07, out[2] * mix(0.17, 0.12, lift)]), [`sh${s}`]: sh, [`el${s}`]: ar.mid, [`wr${s}`]: ar.end });
  }
  const at = m.hold === 'both' ? mul(add(j.wrL, j.wrR), 0.5) : j.wrR, along = unit(sub(at, m.hold === 'both' ? chest : j.elR)), r = p.R;
  // hanging it follows the arm; at the shoulder and overhead it rests on the outside of the forearm
  const rest = m.hold === 'right' ? Math.min(1, Math.max(0, (0.42 - r.r) / 0.2) + (r.a > 90 ? 1 : 0)) : 0, dir: V3 = m.bell === 'arm' ? along : m.bell === 'horns' ? [0, -1, 0] : unit([mix(along[0], -0.75, rest), mix(along[1], -0.65, rest), mix(along[2], -0.25, rest)]);
  return { j, lean: p.lean, bell: { at: add(at, mul(along, 0.06)), dir } };
}
/** The same joints flat, as the camera would see them: from the athlete's left side or from the front, in a picture `size` pixels high. */
export function seen(key: MoveKey, t: number, view: 'side' | 'front', size = 1000): Record<Joint, { x: number; y: number }> {
  const { j } = bodyAt(key, t), k = size / 2.5; return Object.fromEntries((Object.keys(j) as (keyof Body['j'])[]).map((n) => [n, { x: size / 2 + (view === 'side' ? j[n][2] : j[n][0]) * k, y: size * 0.95 - j[n][1] * k }])) as Record<Joint, { x: number; y: number }>;
}

/** The rope at a moment of the figure's loop, from the left hand to the right, or null for a movement without one. It swings round the line between the hands. */
export function ropeAt(key: MoveKey, t: number, body = bodyAt(key, t), n = 48): V3[] | null {
  const r = MOVES[key].rope; if (!r) return null; const { j } = body, f = ((t % 1) + 1) % 1, grip = (s: 'L' | 'R') => add(j[`wr${s}`], mul(unit(sub(j[`wr${s}`], j[`el${s}`])), 0.13)), a = grip('L'), b = grip('R'), mid = mul(add(a, b), 0.5), half = (a[0] - b[0]) / 2;
  // two turns inside one jump: slow while standing, fast in the air
  const turn = r.turns * f * 2 * Math.PI - (Math.abs(r.turns) > r.jumps ? 1.95 * Math.sin(2 * Math.PI * f) : 0), reach = mid[1] - 0.012;
  return Array.from({ length: n + 1 }, (_, i) => { const k = i / n, out = Math.sin(Math.PI * k) ** 0.75, x = mid[0] + Math.cos(Math.PI * k) * half + Math.sign(half) * Math.sin(2 * Math.PI * k) * 0.09, straight = 1 - 2 * k; return [x, mid[1] + (straight * (a[1] - b[1])) / 2 + Math.cos(turn) * reach * out, mid[2] + (straight * (a[2] - b[2])) / 2 + Math.sin(turn) * reach * out]; });
}
