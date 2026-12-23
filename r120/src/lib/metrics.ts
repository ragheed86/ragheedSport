export interface Metric { key: string; ar: string; en: string; unit: string; group: 'body' | 'tape' | 'activity' | 'heart' | 'sleep'; agg: 'last' | 'sum' | 'mean'; hk?: string; min: number; max: number; region?: string }
const m = (key: string, ar: string, en: string, unit: string, group: Metric['group'], agg: Metric['agg'], min: number, max: number, hk?: string, region?: string): Metric => ({ key, ar, en, unit, group, agg, min, max, ...(hk && { hk }), ...(region && { region }) });
export const METRICS: Metric[] = [
  m('weight', 'الوزن', 'Weight', 'kg', 'body', 'last', 25, 350, 'BodyMass'), m('fat', 'نسبة الدهون', 'Body fat', '%', 'body', 'last', 2, 75, 'BodyFatPercentage'), m('muscle', 'العضلات', 'Muscle mass', 'kg', 'body', 'last', 10, 150),
  m('lean', 'الكتلة الصافية', 'Lean mass', 'kg', 'body', 'last', 15, 200, 'LeanBodyMass'), m('water', 'ماء الجسم', 'Body water', '%', 'body', 'last', 20, 80),
  m('neck', 'الرقبة', 'Neck', 'cm', 'tape', 'last', 20, 80, undefined, 'neck'), m('shoulders', 'الكتفين', 'Shoulders', 'cm', 'tape', 'last', 60, 220, undefined, 'shoulders'), m('chest', 'الصدر', 'Chest', 'cm', 'tape', 'last', 50, 220, undefined, 'chest'),
  m('arm_r', 'الذراع اليمين', 'Right arm', 'cm', 'tape', 'last', 12, 80, undefined, 'arm_r'), m('arm_l', 'الذراع اليسار', 'Left arm', 'cm', 'tape', 'last', 12, 80, undefined, 'arm_l'), m('waist', 'الخصر', 'Waist', 'cm', 'tape', 'last', 40, 250, 'WaistCircumference', 'waist'),
  m('hips', 'الورك', 'Hips', 'cm', 'tape', 'last', 50, 250, undefined, 'hips'), m('thigh_r', 'الفخذ اليمين', 'Right thigh', 'cm', 'tape', 'last', 25, 130, undefined, 'thigh_r'), m('thigh_l', 'الفخذ اليسار', 'Left thigh', 'cm', 'tape', 'last', 25, 130, undefined, 'thigh_l'),
  m('calf_r', 'الساق اليمين', 'Right calf', 'cm', 'tape', 'last', 15, 80, undefined, 'calf_r'), m('calf_l', 'الساق اليسار', 'Left calf', 'cm', 'tape', 'last', 15, 80, undefined, 'calf_l'),
  m('steps', 'الخطوات', 'Steps', '', 'activity', 'sum', 0, 200000, 'StepCount'), m('distance', 'المسافة', 'Distance', 'km', 'activity', 'sum', 0, 400, 'DistanceWalkingRunning'), m('active_kcal', 'طاقة النشاط', 'Active energy', 'kcal', 'activity', 'sum', 0, 15000, 'ActiveEnergyBurned'),
  m('rest_kcal', 'طاقة الراحة', 'Resting energy', 'kcal', 'activity', 'sum', 0, 8000, 'BasalEnergyBurned'), m('workout_min', 'دقائق التمرين', 'Workout minutes', 'min', 'activity', 'sum', 0, 1440), m('vo2', 'أقصى استهلاك للأكسجين', 'VO₂ max', 'ml/kg·min', 'heart', 'last', 5, 100, 'VO2Max'),
  m('hr', 'نبض القلب', 'Heart rate', 'bpm', 'heart', 'mean', 25, 240, 'HeartRate'), m('rhr', 'نبض الراحة', 'Resting heart rate', 'bpm', 'heart', 'mean', 25, 150, 'RestingHeartRate'), m('hrv', 'تغيّر النبض', 'HRV', 'ms', 'heart', 'mean', 1, 400, 'HeartRateVariabilitySDNN'),
  m('resp', 'التنفس', 'Respiration', '/min', 'heart', 'mean', 4, 60, 'RespiratoryRate'), m('spo2', 'أكسجين الدم', 'Blood oxygen', '%', 'heart', 'mean', 50, 100, 'OxygenSaturation'), m('recovery', 'التعافي من الجهاز', 'Device recovery', '%', 'heart', 'last', 0, 100),
];
export const metric = (k: string) => METRICS.find((x) => x.key === k);
const F: Record<string, (v: number) => number> = { 'kg>kg': (v) => v, 'lb>kg': (v) => v * 0.45359237, 'g>kg': (v) => v / 1000, 'mi>km': (v) => v * 1.609344, 'm>km': (v) => v / 1000, 'in>cm': (v) => v * 2.54, 'm>cm': (v) => v * 100, 'kj>kcal': (v) => v / 4.184, 'cal>kcal': (v) => v, 's>ms': (v) => v * 1000 };
/** Converts to the metric's own unit; null when the unit is not one we know. */
export function convert(x: Metric, v: number, unit = ''): number | null {
  const u = unit.trim().toLowerCase(), t = x.unit.toLowerCase();
  if (!Number.isFinite(v)) return null;
  let r: number;
  if (x.unit === '%') r = v > 0 && v <= 1 && x.key !== 'recovery' ? v * 100 : v;
  else if (!u || u === t || u === 'count' || u === 'count/min' || x.key === 'vo2') r = v;
  else { const f = F[`${u}>${t}`]; if (!f) return null; r = f(v); }
  return r >= x.min && r <= x.max ? Math.round(r * 100) / 100 : null;
}
