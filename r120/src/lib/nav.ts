import type { IconName } from '@/components/icons';
export interface Tab { href: string; ar: string; en: string; icon: IconName }
export const TABS: Tab[] = [{ href: '/', ar: 'اليوم', en: 'Today', icon: 'home' }, { href: '/workout/', ar: 'التمرين', en: 'Workout', icon: 'lift' }, { href: '/camera/', ar: 'الكاميرا', en: 'Camera', icon: 'lens' }, { href: '/transformation/', ar: 'التحوّل', en: 'Transformation', icon: 'frame' }, { href: '/me/', ar: 'صحتي', en: 'My health', icon: 'heart' }];
export interface Module extends Tab { tab: string; hint: string; hintEn: string; words: string }
const m = (tab: string, href: string, icon: IconName, ar: string, en: string, hint: string, hintEn: string, words: string): Module => ({ tab, href, icon, ar, en, hint, hintEn, words });
/** Every section and the tab it lives under. The tab lists its own sections, search finds all of them. */
export const MODULES: Module[] = [
  m('/', '/plan/', 'plan', 'خطة 120 يوم', '120-day plan', 'مراحل، إيقاف، اختبارات', 'Phases, pause, tests', 'calendar pause phases assessment تقويم'),
  m('/', '/habits/', 'cup', 'العادات والمكافآت', 'Habits and rewards', 'نقاط ومستويات', 'Points and levels', 'xp achievements إنجازات'),
  m('/', '/experiments/', 'flask', 'تجربة اليوم', 'Daily experiment', 'متغيّر واحد', 'One variable', 'experiment hypothesis'),
  m('/workout/', '/skills/', 'tree', 'شجرة المهارات', 'Skill tree', 'كيتل بيل، حبل، عقلة', 'Kettlebell, rope, bar', 'skills rope pull-up kettlebell حبل عقلة'),
  m('/workout/', '/library/', 'book', 'مكتبة التمارين', 'Exercise library', 'كل الحركات مع صورها', 'Every movement, pictured', 'movekit exercises تمرين بحث'),
  m('/transformation/', '/documentary/', 'reel', 'الفيلم الشخصي', 'Personal documentary', 'أربع فصول', 'Four chapters', 'film story وثائقي'),
  m('/transformation/', '/content/', 'clap', 'استوديو المحتوى', 'Content studio', 'مقاطع وجدول', 'Clips and calendar', 'publish video caption نشر فيديو'),
  m('/transformation/', '/journal/', 'mic', 'المذكرات الصوتية', 'Voice journal', 'بعد التمرين', 'After training', 'audio voice صوت يوميات'),
  m('/me/', '/body/', 'body', 'الجسم والقياسات', 'Body', 'وزن، خصر، قياسات', 'Weight, waist, measures', 'weight waist measurements وزن خصر'),
  m('/me/', '/sleep/', 'moon', 'النوم', 'Sleep', 'ساعات وتقطّع', 'Hours and awakenings', 'sleep naps stages استيقاظ قيلولة'),
  m('/me/', '/nutrition/', 'drop', 'التغذية', 'Nutrition', 'وجبات، ماء، بروتين', 'Meals, water, protein', 'meals water protein أكل'),
  m('/me/', '/health/', 'sync', 'ربط الصحة والاستيراد', 'Health data', 'جوجل، أبل، ملفات', 'Google, Apple, files', 'google apple fitbit whoop import csv steps خطوات استيراد مزامنة'),
  m('/me/', '/analytics/', 'chart', 'التحليل والتوقعات', 'Analytics', 'أنا بعد شهر، والانضباط', 'Future me, discipline', 'future me discipline forecast توقع انضباط علاقات'),
  m('/me/', '/coach/', 'ask', 'اسأل المدرب', 'Coach', 'جواب من سجلاتك', 'Answers from your records', 'ask سؤال'),
  m('/me/', '/reports/', 'page', 'التقارير', 'Reports', 'أسبوعي وشهري', 'Weekly and monthly', 'pdf csv json export تصدير'),
];
export const SETTINGS: Module = m('', '/settings/', 'gear', 'الإعدادات والخصوصية', 'Settings and privacy', 'لغة، تذكير، نسخة احتياطية', 'Language, reminders, backup', 'backup reminders theme language privacy lock قفل تذكير');
/** The tab a page belongs to; settings and search belong to none. */
export const tabOf = (path: string) => (path === '/' ? '/' : TABS.find((t) => t.href !== '/' && path.startsWith(t.href))?.href ?? MODULES.find((x) => path.startsWith(x.href))?.tab ?? null);
