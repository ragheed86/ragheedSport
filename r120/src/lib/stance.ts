/* The shadow on the camera: where to stand and how, before a set starts. Its joints are drawn on a 100 by 100 sheet with the feet near the bottom. */
import { DRILLS, type DrillKey, type Joint, type Lm } from './pose';
type XY = [number, number];
export type Figure = Record<Exclude<Joint, 'nose'> | 'head', XY>;
/** `body` is the plain standing pose behind the daily body photo. */
export type StanceKey = DrillKey | 'body' | 'bodySide';
const FIG = {
  squat: { head: [52.3, 20.2], shL: [51.7, 33.2], shR: [51.7, 33.2], elL: [50, 45.6], elR: [50, 45.6], wrL: [60.5, 42], wrR: [60.5, 42], hipL: [50, 57.1], hipR: [50, 57.1], knL: [51.3, 75], knR: [51.3, 75], anL: [50, 93], anR: [50, 93], heelL: [48, 95], heelR: [48, 95], toeL: [58, 95], toeR: [58, 95] },
  hinge: { head: [50.6, 20.1], shL: [50, 33.1], shR: [50, 33.1], elL: [49, 46], elR: [49, 46], wrL: [54, 58], wrR: [54, 58], hipL: [50, 57.1], hipR: [50, 57.1], knL: [51.3, 75], knR: [51.3, 75], anL: [50, 93], anR: [50, 93], heelL: [48, 95], heelR: [48, 95], toeL: [58, 95], toeR: [58, 95] },
  press: { head: [50, 21], shL: [59, 34], shR: [41, 34], elL: [64, 46], elR: [36.5, 46], wrL: [61, 34], wrR: [35, 58], hipL: [55, 58], hipR: [45, 58], knL: [56.5, 75.7], knR: [43.5, 75.7], anL: [57, 93.5], anR: [43, 93.5], heelL: [57, 95.5], heelR: [43, 95.5], toeL: [60, 96.5], toeR: [40, 96.5] },
  hang: { head: [50, 20.5], shL: [59, 33.5], shR: [41, 33.5], elL: [62, 20.7], elR: [38, 20.7], wrL: [63, 8], wrR: [37, 8], hipL: [55, 57.5], hipR: [45, 57.5], knL: [55.5, 74], knR: [44.5, 74], anL: [54.5, 90], anR: [45.5, 90], heelL: [54.5, 92], heelR: [45.5, 92], toeL: [56, 94], toeR: [44, 94] },
  rope: { head: [50, 21.4], shL: [59, 34.4], shR: [41, 34.4], elL: [64, 46.5], elR: [36, 46.5], wrL: [70, 57], wrR: [30, 57], hipL: [55, 58.4], hipR: [45, 58.4], knL: [54.5, 75.9], knR: [45.5, 75.9], anL: [54, 93.6], anR: [46, 93.6], heelL: [54, 95.6], heelR: [46, 95.6], toeL: [56, 96.6], toeR: [44, 96.6] },
  body: { head: [50, 21], shL: [59, 34], shR: [41, 34], elL: [63.5, 46], elR: [36.5, 46], wrL: [65, 58], wrR: [35, 58], hipL: [55, 58], hipR: [45, 58], knL: [56.5, 75.7], knR: [43.5, 75.7], anL: [57, 93.5], anR: [43, 93.5], heelL: [57, 95.5], heelR: [43, 95.5], toeL: [60, 96.5], toeR: [40, 96.5] },
} satisfies Record<string, Figure>;
const OF: Record<StanceKey, keyof typeof FIG> = { squat: 'squat', hinge: 'hinge', swing: 'hinge', press: 'press', pullup: 'hang', hang: 'hang', rope: 'rope', deadlift: 'hinge', row: 'hinge', curl: 'hinge', lunge: 'squat', clean: 'hinge', body: 'body', bodySide: 'hinge' };
export const isSide = (k: StanceKey) => (k === 'bodySide' ? true : k === 'body' ? false : DRILLS[k].view === 'side');
const TORSO = 24, HEAD = 6.6;
/** The figure for this movement in pixels, standing in the middle of a w by h picture. `flip` faces it the other way. */
export function stance(k: StanceKey, w: number, h: number, flip = false): { fig: Figure; unit: number } {
  const f = FIG[OF[k]] as Figure, ys = Object.values(f).map((p) => p[1]), top = Math.min(f.head[1] - HEAD, ...ys), low = Math.max(...ys) + 2, unit = Math.min((h * 0.84) / (low - top), (w * 0.94) / 46), y0 = h * 0.94 - low * unit;
  return { unit, fig: Object.fromEntries(Object.entries(f).map(([n, [x, y]]) => [n, [w / 2 + (flip ? 50 - x : x - 50) * unit, y0 + y * unit]])) as Figure };
}
export type Off = 'closer' | 'back' | 'turn' | 'middle' | 'level' | 'arms' | 'tall';
export const OFF: Record<Off, (k: DrillKey) => [string, string]> = {
  closer: () => ['قرّب شوي لحد ما تعبّي الظل', 'Come closer until you fill the shadow'], back: () => ['ابعد شوي لحد ما تصير بحجم الظل', 'Step back to the size of the shadow'],
  turn: (k) => (DRILLS[k].view === 'side' ? ['لف جسمك على جنب متل الظل', 'Turn sideways like the shadow'] : ['واجه الكاميرا متل الظل', 'Face the camera like the shadow']),
  middle: () => ['تحرّك لحد ما تصير جوّا الظل', 'Move until you are inside the shadow'], level: () => ['عدّل ارتفاع الجوال أو ميلانه', 'Adjust the height or tilt of the phone'],
  arms: (k) => (k === 'press' ? ['جهّز الكيتل بيل عند كتفك', 'Bring the bell to your shoulder'] : k === 'rope' ? ['نزّل إيديك جنب خصرك', 'Hands down by your waist'] : ['ارفع إيديك لفوق متل الظل', 'Reach up like the shadow']), tall: () => ['وقّف مستقيم متل الظل', 'Stand tall like the shadow'],
};
const ang = (a: XY, b: XY, c: XY) => { const u = [a[0] - b[0], a[1] - b[1]] as const, v = [c[0] - b[0], c[1] - b[1]] as const, d = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); return (Math.acos(Math.max(-1, Math.min(1, d))) * 180) / Math.PI; };
const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** What to change first so the camera can judge the movement, or null when the person stands in the shadow. Bodies differ, so only place, size, direction and the start of the movement count, not an exact outline. */
export function offBy(k: DrillKey, pts: Record<Joint, { x: number; y: number }>, side: 'L' | 'R', w: number, h: number): Off | null {
  const p = (j: Joint): XY => [pts[j].x, pts[j].y], { fig, unit } = stance(k, w, h), T = TORSO * unit, sh = mid(p('shL'), p('shR')), hip = mid(p('hipL'), p('hipR')), t = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]), size = t / T, wide = Math.abs(pts.shL.x - pts.shR.x) / (t || 1), sideOn = isSide(k);
  if (size < 0.62) return 'closer'; if (size > 1.4) return 'back';
  if (sideOn ? wide > 0.48 : wide < 0.4) return 'turn';
  if (Math.abs(hip[0] - w / 2) > T * 0.55) return 'middle';
  if (Math.abs(sh[1] - mid(fig.shL, fig.shR)[1]) > T * 0.9) return 'level';
  const elbow = (s: 'L' | 'R') => ang(p(`sh${s}`), p(`el${s}`), p(`wr${s}`)), knee = (s: 'L' | 'R') => ang(p(`hip${s}`), p(`kn${s}`), p(`an${s}`));
  if (k === 'pullup' || k === 'hang') return pts.wrL.y < pts.nose.y && pts.wrR.y < pts.nose.y && elbow('L') > 120 && elbow('R') > 120 ? null : 'arms';
  if (k === 'press') return (['L', 'R'] as const).some((s) => elbow(s) < 115 && Math.abs(pts[`wr${s}`].y - pts[`sh${s}`].y) < t * 0.6) ? null : 'arms';
  if (k === 'rope') { if (pts.wrL.y < sh[1] + t * 0.3 || pts.wrR.y < sh[1] + t * 0.3) return 'arms'; return knee('L') > 145 && knee('R') > 145 ? null : 'tall'; }
  return knee(side) > 150 && ang(p(`sh${side}`), p(`hip${side}`), p(`kn${side}`)) > 150 ? null : 'tall';
}
/** The way a person seen from the side is facing: +1 right, -1 left, 0 unclear. */
export const facing = (lm: Lm[]) => { const d = (['L', 'R'] as const).reduce((n, s) => n + (lm[s === 'L' ? 31 : 32]?.x ?? 0) - (lm[s === 'L' ? 29 : 30]?.x ?? 0), 0), t = Math.abs((lm[23]?.y ?? 0) - (lm[11]?.y ?? 0)); return Math.abs(d) < t * 0.15 ? 0 : Math.sign(d); };
/** Paints the see-through body. Built opaque first and laid down once, so overlapping limbs do not show as darker patches. */
export function drawStance(c: CanvasRenderingContext2D, k: StanceKey, o: { color: string; alpha: number; flip?: boolean }) {
  const { width: w, height: h } = c.canvas; if (!w || !h) return; const { fig: f, unit: u } = stance(k, w, h, o.flip), s = document.createElement('canvas'); s.width = w; s.height = h; const x = s.getContext('2d')!, side = isSide(k);
  x.fillStyle = x.strokeStyle = o.color; x.lineCap = x.lineJoin = 'round';
  const limb = (a: XY, ra: number, b: XY, rb: number) => { const d = Math.atan2(b[1] - a[1], b[0] - a[0]), n = d + Math.PI / 2; x.beginPath(); x.moveTo(a[0] + Math.cos(n) * ra * u, a[1] + Math.sin(n) * ra * u); x.arc(a[0], a[1], ra * u, n, n + Math.PI); x.arc(b[0], b[1], rb * u, n + Math.PI, n + Math.PI * 2); x.closePath(); x.fill(); };
  for (const g of ['L', 'R'] as const) { const j = (n: string) => f[`${n}${g}` as keyof Figure]; limb(j('hip'), side ? 5.2 : 4.6, j('kn'), 3.4); limb(j('kn'), 3.3, j('an'), 2.1); limb(j('heel'), 1.7, j('toe'), 1.5); limb(j('sh'), 3, j('el'), 2.3); limb(j('el'), 2.2, j('wr'), 1.7); x.beginPath(); x.arc(j('wr')[0], j('wr')[1], 2.3 * u, 0, 7); x.fill(); }
  const sh = mid(f.shL, f.shR), hip = mid(f.hipL, f.hipR);
  if (side) { limb(sh, 5.6, hip, 5.2); } else { x.lineWidth = 6 * u; x.beginPath(); x.moveTo(...f.shL); x.lineTo(...f.shR); x.quadraticCurveTo(f.shR[0] + (hip[0] - f.shR[0]) * 0.45, (sh[1] + hip[1]) / 2, ...f.hipR); x.lineTo(...f.hipL); x.quadraticCurveTo(f.shL[0] + (hip[0] - f.shL[0]) * 0.45, (sh[1] + hip[1]) / 2, ...f.shL); x.closePath(); x.stroke(); x.fill(); }
  limb(f.head, 3, sh, 3.4); x.beginPath(); x.ellipse(f.head[0], f.head[1], HEAD * 0.82 * u, HEAD * u, 0, 0, 7); x.fill();
  const bell = (p: XY) => { x.lineWidth = 1.8 * u; x.beginPath(); x.arc(p[0], p[1] + 2.5 * u, 3.4 * u, Math.PI, 0); x.stroke(); x.beginPath(); x.arc(p[0], p[1] + 7 * u, 5 * u, 0, 7); x.fill(); };
  if (k === 'squat' || k === 'lunge') bell([f.wrL[0], f.wrL[1] - 4 * u]); if (['hinge', 'swing', 'deadlift', 'row', 'curl', 'clean'].includes(k)) bell(f.wrL); if (k === 'press') bell([f.wrL[0] + (o.flip ? -3 : 3) * u, f.wrL[1]]);
  if (k === 'pullup' || k === 'hang') { x.lineWidth = 2.2 * u; x.beginPath(); x.moveTo(w / 2 - 27 * u, f.wrL[1]); x.lineTo(w / 2 + 27 * u, f.wrL[1]); x.stroke(); }
  c.save(); c.globalAlpha = o.alpha; c.drawImage(s, 0, 0); c.restore();
}
