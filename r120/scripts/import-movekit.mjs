// Repeatable importer, keyed by MoveKit's source id. Reads the open metadata only (CC BY 4.0), never the commercial 3D clips.
//   node scripts/import-movekit.mjs [local clone of exercise-database]
import { readFile, writeFile } from 'node:fs/promises';
const RAW = 'https://raw.githubusercontent.com/movekit-dev/exercise-database/main/data/';
const local = process.argv[2], out = new URL('../src/data/exercises.json', import.meta.url);
const read = async (p) => JSON.parse(local ? await readFile(`${local}/data/${p}`, 'utf8') : await fetch(RAW + p).then((r) => { if (!r.ok) throw Error(`${p}: ${r.status}`); return r.text(); }));
const [src, ar] = [await read('exercises.json'), await read('i18n/ar.json')];
if (!/CC BY 4\.0/.test(JSON.stringify(src.license))) throw Error('License changed, review before importing: ' + JSON.stringify(src.license));

const text = (e) => [e.name, ...(e.aliases ?? [])].join(' | ');
const skillOf = (e) => {
  const eq = e.equipment ?? [];
  if (eq.includes('Kettlebell')) return 'kettlebell';
  if (/\bjump(ing)? rope|rope skipping|skipping rope/i.test(text(e))) return 'rope';
  if (eq.includes('Pull-up Bar') || /pull-?ups?\b|chin-?ups?\b/i.test(text(e))) return 'bar';
  if (['plate-pinch', 'wrist-roller'].includes(e.slug)) return 'support';
  if (['inverted-row', 'neutral-grip-lat-pulldown', 'wide-grip-lat-pulldown', 'suspension-inverted-row'].includes(e.slug)) return 'support';
  return null;
};
const tr = (group, v) => ar[group]?.[v] ?? null;
const syncedAt = new Date().toISOString().slice(0, 10);
let prev = []; try { prev = JSON.parse(await readFile(out, 'utf8')).exercises; } catch {}
const byId = new Map(prev.filter((e) => e.source === 'MoveKit').map((e) => [e.id, e]));
const list = [];
for (const e of src.exercises) {
  const skill = skillOf(e); if (!skill) continue;
  const a = ar.exercises[e.slug];
  const row = {
    id: String(e.id), slug: e.slug, skill, source: 'MoveKit', license: 'CC BY 4.0', url: e.url,
    name: e.name, nameAr: a?.name ?? null, aliases: e.aliases ?? [], aliasesAr: a?.aliases ?? [],
    muscles: e.primaryMuscles ?? [], musclesAr: (e.primaryMuscles ?? []).map((m) => tr('muscles', m) ?? m), secondary: e.secondaryMuscles ?? [], secondaryAr: (e.secondaryMuscles ?? []).map((m) => tr('muscles', m) ?? m),
    equipment: e.equipment ?? [], equipmentAr: (e.equipment ?? []).map((m) => tr('equipment', m) ?? m), pattern: e.movementPattern ?? [], patternAr: (e.movementPattern ?? []).map((m) => tr('movementPatterns', m) ?? m),
    difficulty: e.difficulty ?? null, unilateral: e.isUnilateral ?? null, met: e.met ?? null,
    instructions: null, instructionsAr: a?.description ?? null, mistakes: null, regressions: null, progressions: null,
  };
  const before = byId.get(row.id), same = before && JSON.stringify({ ...before, syncedAt: 0 }) === JSON.stringify({ ...row, syncedAt: 0 });
  list.push({ ...row, syncedAt: same ? before.syncedAt : syncedAt });
}
const dup = list.map((e) => e.id).filter((x, i, a) => a.indexOf(x) !== i); if (dup.length) throw Error('duplicate ids ' + dup);
list.sort((a, b) => a.skill.localeCompare(b.skill) || a.slug.localeCompare(b.slug));
const count = Object.fromEntries(['kettlebell', 'rope', 'bar', 'support'].map((s) => [s, list.filter((e) => e.skill === s).length]));
await writeFile(out, JSON.stringify({ source: 'https://github.com/movekit-dev/exercise-database', license: 'CC BY 4.0', count, exercises: list }, null, 1) + '\n');
const gone = [...byId.keys()].filter((id) => !list.some((e) => e.id === id));
console.log(`source ${src.exercises.length}, imported ${list.length}`, count, `new ${list.filter((e) => !byId.has(e.id)).length}, removed ${gone.length}`);
