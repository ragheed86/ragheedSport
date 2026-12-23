import raw from '@/data/exercises.json';
import { SUPPLEMENTAL } from '@/data/supplemental';
import type { Counting, Exercise, Skill } from './types';
export const MOVEKIT = raw.exercises as Exercise[];
export const LIBRARY: Exercise[] = [...MOVEKIT, ...SUPPLEMENTAL];
export const COUNTS = raw.count;
const by = new Map(LIBRARY.map((e) => [e.slug, e]));
export const ex = (slug: string) => by.get(slug);
export const exName = (slug: string, ar: boolean) => { const e = by.get(slug); return e ? (ar ? e.nameAr ?? e.name : e.name) : slug; };
export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036f]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[-_/]/g, ' ').trim();
const hay = new Map(LIBRARY.map((e) => [e.slug, norm([e.name, e.nameAr, ...e.aliases, ...e.aliasesAr, ...e.equipment, ...e.equipmentAr, ...e.musclesAr, ...e.muscles].join(' '))]));
export interface Filter { q?: string; skill?: Skill | ''; level?: string; muscle?: string; equipment?: string; favorites?: ReadonlySet<string>; mastered?: ReadonlySet<string>; recent?: ReadonlyMap<string, string> }
export const search = (f: Filter) => { const words = norm(f.q ?? '').split(/\s+/).filter(Boolean); const r = LIBRARY.filter((e) => words.every((w) => hay.get(e.slug)!.includes(w)) && (!f.skill || e.skill === f.skill) && (!f.level || e.difficulty === f.level) && (!f.muscle || [...e.muscles, ...e.secondary].includes(f.muscle)) && (!f.equipment || e.equipment.includes(f.equipment)) && (!f.favorites || f.favorites.has(e.slug)) && (!f.mastered || f.mastered.has(e.slug)) && (!f.recent || f.recent.has(e.slug)));
  return f.recent ? r.sort((a, b) => (f.recent!.get(b.slug)! > f.recent!.get(a.slug)! ? 1 : -1)) : r; };
const TIMED = /hang|carry|hold/;
export const countingOf = (slug: string): Counting => { const e = by.get(slug); return e?.skill === 'rope' ? 'jumps' : TIMED.test(slug) && !/raise/.test(slug) ? 'time' : 'reps'; };
export const OVERHEAD = /overhead|press(?!.*bench)|snatch|windmill|get-up|thruster|halo/;
