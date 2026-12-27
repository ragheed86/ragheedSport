import type { Exercise, Skill } from '@/lib/types';
/* Movements the MoveKit catalogue doesn't hold (it has one rope entry, and no kettlebell clean or snatch).
   Text written for this app, kept apart from MoveKit data by `source`. */
type Own = [slug: string, skill: Skill, ar: string, en: string, difficulty: 'beginner' | 'intermediate' | 'advanced', instructions: string, mistakes: string[], regressions: string[], progressions: string[], muscles: string[]];
const M: Record<string, string> = { Calves: 'السمانة', Core: 'عضلات الجذع', Back: 'الظهر', Forearms: 'عضلات الساعد', Glutes: 'الأرداف', Shoulders: 'الأكتاف', Quadriceps: 'عضلات الفخذ الأمامية' };
const own: Own[] = [
  ['rope-basic-bounce', 'rope', 'نط بالقدمين', 'Basic bounce', 'beginner', 'نط خفيف بالقدمين سوا، على مشط القدم، والحبل يلف من المعصم.', ['نط عالي', 'لف الحبل من الكتف'], ['نط بدون حبل'], ['rope-alternate-foot'], ['Calves']],
  ['rope-alternate-foot', 'rope', 'تبديل القدمين', 'Alternate foot', 'beginner', 'بدّل قدم مع كل لفة، كأنك عم تركض مكانك بهدوء.', ['رفع الركبة كتير'], ['rope-basic-bounce'], ['rope-boxer-step'], ['Calves']],
  ['rope-boxer-step', 'rope', 'خطوة الملاكم', 'Boxer step', 'intermediate', 'انقل وزنك من جهة لجهة ولمسة خفيفة بالقدم التانية.', ['النظر للأرض'], ['rope-alternate-foot'], ['rope-running-step'], ['Calves']],
  ['rope-side-swing', 'rope', 'أرجحة جانبية', 'Side swing', 'intermediate', 'الإيدين سوا على جهة، والحبل يلف جنبك بدون نط من خلاله، وبعدها افتح.', ['إبعاد الإيدين عن بعض'], ['أرجحة بدون نط'], ['rope-criss-cross'], ['Shoulders', 'Core']],
  ['rope-high-knees', 'rope', 'ركبة عالية', 'High knees', 'intermediate', 'بدّل القدمين مع رفع الركبة لمستوى الورك، والجذع مستقيم.', ['الميلان لورا'], ['rope-alternate-foot'], ['rope-double-under'], ['Calves', 'Core']],
  ['rope-running-step', 'rope', 'خطوة الركض', 'Running step', 'intermediate', 'اركض مع الحبل، كل خطوة بلفة.', ['خطوات تقيلة'], ['rope-alternate-foot'], ['rope-high-knees'], ['Calves']],
  ['rope-single-leg', 'rope', 'نط على رجل وحدة', 'Single leg', 'intermediate', 'نط على قدم وحدة عدد محدد، وبعدها بدّل.', ['الهبوط على الكعب'], ['rope-basic-bounce'], ['rope-criss-cross'], ['Calves']],
  ['rope-criss-cross', 'rope', 'الحبل المتقاطع', 'Criss-cross', 'advanced', 'قاطع إيديك قدام البطن لما ينزل الحبل، وافتحهم باللفة التالية.', ['تقاطع عالي عند الصدر'], ['rope-side-swing'], ['rope-freestyle'], ['Shoulders', 'Forearms']],
  ['rope-double-under', 'rope', 'اللفة المزدوجة', 'Double under', 'advanced', 'نطة أعلى شوي، والحبل يمر مرتين قبل ما تنزل.', ['ثني الركب بالهوا', 'لف الحبل بالذراع'], ['نطة عالية مع لفة وحدة'], ['rope-freestyle'], ['Calves', 'Forearms']],
  ['rope-backward', 'rope', 'نط لورا', 'Backward jumps', 'intermediate', 'لف الحبل بالعكس، من قدام لورا.', ['انحناء الظهر'], ['rope-basic-bounce'], ['rope-criss-cross'], ['Calves', 'Shoulders']],
  ['rope-freestyle', 'rope', 'تركيب حر', 'Freestyle combination', 'advanced', 'اربط 3 حركات أو أكتر بدون توقف.', ['السرعة قبل النظافة'], ['rope-criss-cross'], [], ['Calves', 'Shoulders']],
  ['kettlebell-clean', 'kettlebell', 'كلين بالكيتل بيل', 'Kettlebell clean', 'intermediate', 'من الأرجحة، خلي الكيتل بيل قريب من جسمك ولفّه لوضعية الحمل عند الصدر.', ['ضرب الساعد', 'سحب بالذراع'], ['kettlebell-swing'], ['kettlebell-clean-and-press'], ['Glutes', 'Back']],
  ['kettlebell-clean-and-press', 'kettlebell', 'كلين وضغط', 'Clean and press', 'intermediate', 'كلين للصدر، ثبّت، وبعدها اضغط فوق الراس.', ['الميلان لورا مع الضغط'], ['kettlebell-clean'], ['kettlebell-snatch'], ['Shoulders', 'Glutes']],
  ['kettlebell-snatch', 'kettlebell', 'خطف الكيتل بيل', 'Kettlebell snatch', 'advanced', 'من الأرجحة لفوق الراس بحركة وحدة، والإيد تدخل بالمقبض.', ['ضرب الساعد', 'فقدان تثبيت الكتف'], ['kettlebell-clean-and-press'], [], ['Shoulders', 'Glutes', 'Back']],
  ['kettlebell-reverse-lunge', 'kettlebell', 'اندفاع لورا', 'Kettlebell reverse lunge', 'beginner', 'امسك الكيتل بيل عند صدرك، ارجع خطوة لورا، وانزل لحد ما تقرّب الركبة اللي ورا من الأرض. ارجع وبدّل.', ['خطوة قصيرة', 'الميلان لقدام'], ['kettlebell-goblet-squat'], ['kettlebell-walking-lunges'], ['Quadriceps', 'Glutes']],
  ['active-hang', 'bar', 'تعلّق نشط', 'Active hang', 'beginner', 'تعلّق مع سحب لوح الكتف لتحت، والكوع مفرود.', ['ثني الكوع'], ['dead-hang'], ['scapular-pull-up'], ['Back', 'Forearms']],
  ['pull-up-negative', 'bar', 'نزول بطيء', 'Pull-up negative', 'intermediate', 'اطلع لفوق البار بمساعدة صندوق، وانزل ببطء لحد ما ينفرد الكوع.', ['السقوط بآخر الحركة'], ['band-assisted-pull-up'], ['pull-ups'], ['Back']],
  ['pull-up-top-hold', 'bar', 'ثبات فوق البار', 'Top hold', 'intermediate', 'ثبّت والدقن فوق البار، والكتف نازل.', ['رفع الكتفين'], ['active-hang'], ['pull-up-negative'], ['Back', 'Forearms']],
];
export const SUPPLEMENTAL: Exercise[] = own.map(([slug, skill, nameAr, name, difficulty, instructionsAr, mistakes, regressions, progressions, muscles]) => ({
  id: 'r120-' + slug, slug, skill, source: 'R120', license: 'own', url: null, name, nameAr, aliases: [], aliasesAr: [], muscles, musclesAr: muscles.map((m) => M[m] ?? m), secondary: [], secondaryAr: [],
  equipment: skill === 'rope' ? ['Jump Rope'] : skill === 'bar' ? ['Pull-up Bar'] : ['Kettlebell'], equipmentAr: [skill === 'rope' ? 'حبل نط' : skill === 'bar' ? 'بار العقلة' : 'كيتل بيل'],
  pattern: [], patternAr: [], difficulty, unilateral: null, met: null, instructions: null, instructionsAr, mistakes, regressions, progressions, syncedAt: '',
}));
