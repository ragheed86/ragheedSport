import type { Day } from './dates';
export type Id = string;
export interface Base { id: Id; createdAt: number; updatedAt: number }
export type Skill = 'kettlebell' | 'rope' | 'bar' | 'support';
export type Counting = 'reps' | 'time' | 'jumps' | 'distance';
export interface Exercise {
  id: string; slug: string; skill: Skill; source: string; license: string; url: string | null; name: string; nameAr: string | null; aliases: string[]; aliasesAr: string[];
  muscles: string[]; musclesAr: string[]; secondary: string[]; secondaryAr: string[]; equipment: string[]; equipmentAr: string[]; pattern: string[]; patternAr: string[];
  difficulty: string | null; unilateral: boolean | null; met: number | null; instructions: string | null; instructionsAr: string | null;
  mistakes: string[] | null; regressions: string[] | null; progressions: string[] | null; syncedAt: string;
}
export type DayStatus = 'complete' | 'partial' | 'rest' | 'missed' | 'upcoming' | 'paused' | 'open';
export interface Challenge { start: Day; total: number; pauses: { from: Day; to: Day | null }[]; history: { start: Day; changedAt: number; /** Only when the challenge was started over: the pauses it had. */ pauses?: { from: Day; to: Day | null }[] }[]; phases: { key: string; ar: string; en: string; from: number; to: number }[]; assessments: number[] }
export interface Weights { training: number; sleep: number; habits: number; photos: number }
export interface Settings {
  id: 'me'; onboarded: boolean; lang: 'ar' | 'en'; theme: 'dark' | 'light' | 'system'; tz: string; reduceMotion: boolean; focus: boolean;
  height: number | null; startWeight: number | null; goalWeight: number | null; age: number | null; bodyFat: number | null; goals: string[];
  level: Record<'kettlebell' | 'rope' | 'bar', 0 | 1 | 2>; bells: number[]; equipment: string[];
  /** Every training day: a kettlebell workout in rounds, and a jump rope one. */ dailyKb: boolean; dailyRope: boolean; trainDays: number[]; trainTime: string; stepsGoal: number; sleepGoal: number; bedtime: string; waterGoal: number; proteinGoal: number | null;
  restrictions: string[]; restrictionNote: string; reminders: Record<string, { on: boolean; time: string }>; quiet: { from: string; to: string };
  lock: boolean; hidePhotos: boolean; /** Which photos also get a copy in the iPhone's Photos app. */ toPhotos: 'none' | 'face' | 'all'; consent: Record<string, number>; minimumDay: string[]; score: Weights; comebackAfter: number; forecast: { days: number; obs: number };
  googleId: string; challenge: Challenge; migratedV1: number | null; lastBackup: number | null; favorites: string[]; readiness: boolean;
}
export interface DayLog extends Base { day: Day; status: DayStatus | null; note: string; rest: boolean; energy?: number; soreness?: number; stress?: number; mood?: number; assessment?: 'done' | 'deferred'; reason?: string; movedTo?: Day }
export type Mode = 'rounds' | 'emom' | 'amrap' | 'intervals' | 'circuit' | 'sets';
export interface Step { ex: string; counting: Counting; target: number; load: number; implements: number; assist: number; sides: 1 | 2; rest: number }
export interface Template extends Base { nameAr: string; nameEn: string; mode: Mode; rounds: number; work: number; rest: number; cap: number; steps: Step[]; builtin?: boolean }
export interface Round extends Base { session: Id; day: Day; ex: string; index: number; counting: Counting; value: number; load: number; implements: number; assist: number; band: string; sides: 1 | 2; seconds: number; rpe: number | null; quality: number | null; elapsed: number; note: string; best?: number; catches?: number }
export type SessionType = 'main' | 'class' | 'post' | 'skill' | 'assessment';
export interface Session extends Base { day: Day; type: SessionType; template: Id | null; name: string; mode: Mode; start: number; end: number | null; paused: number; done: boolean; rpe: number | null; note: string }
export interface Measure extends Base { day: Day; metric: string; value: number; unit: string; source: string; estimate: boolean; note: string }
export type Stage = 'awake' | 'light' | 'deep' | 'rem' | 'asleep' | 'inbed';
export interface SleepSeg { from: number; to: number; stage: Stage; source: string }
export interface Sleep extends Base { day: Day; nap: boolean; from: number; to: number; segs: SleepSeg[]; source: string; asleep: number; awakenings: number | null; awake: number | null }
export type Pose = 'face' | 'front' | 'side' | 'back' | 'flex';
export interface Media { type: string; buf: ArrayBuffer }
export interface Photo extends Base { day: Day; pose: Pose; media: Media; w: number; h: number; hidden: boolean }
export type Track = { t: number; p: number[] }[];
export interface Clip extends Base { day: Day; drill: string; media: Media | null; mirrored: boolean; seconds: number; reps: number; clean: number; held: number; marks: { t: number; code: string }[]; track: Track; repTimes: number[]; aspect: number; approved: boolean; session: Id | null }
export interface Journal extends Base { day: Day; audio: Media | null; seconds: number; text: string; tags: string[]; session: Id | null; excerpt: string; approved: boolean; transcript: 'none' | 'manual' | 'auto' | 'failed' }
export interface Habit extends Base { nameAr: string; nameEn: string; cadence: 'daily' | 'weekly' | 'days'; days: number[]; goal: number; unit: string; private: boolean; archived: boolean; order: number }
export interface HabitLog extends Base { habit: Id; day: Day; value: number; note: string }
export interface Meal extends Base { day: Day; time: string; name: string; protein: number | null; kcal: number | null; carbs: number | null; fat: number | null; fiber: number | null; hunger: number | null; comfort: number | null; tolerance: string; estimate: boolean; confirmed: boolean; favorite: boolean; barcode: string }
export interface Experiment extends Base { title: string; hypothesis: string; variable: string; metric: string; unit: string; better: 'up' | 'down'; start: Day; baselineDays: number; trialDays: number; minN: number; confounders: string; decision: 'adopt' | 'repeat' | 'stop' | null }
export interface ExpLog extends Base { exp: Id; day: Day; value: number; applied: boolean; note: string }
export type ContentState = 'recorded' | 'review' | 'selected' | 'editing' | 'ready' | 'scheduled' | 'published' | 'archived';
export interface Content extends Base { day: Day; kind: 'kettlebell' | 'rope' | 'bar' | 'comedy' | 'other'; title: string; clip: Id | null; duration: number; result: string; record: boolean; quality: number; tags: string[]; notes: string; state: ContentState; scheduled: Day | null; caption: string; destination: string; approvedAt: number | null }
export interface Scene extends Base { chapter: 1 | 2 | 3 | 4; order: number; kind: 'photo' | 'clip' | 'journal' | 'chart' | 'text'; ref: Id | null; day: Day; text: string; revoked: boolean; hideNumbers: boolean; trailer: boolean }
export interface Reward extends Base { title: string; level: number; claimed: number | null }
