# Database

## On the device

Dexie database `r120`, version 1. Tables: settings, days, templates, sessions, rounds, measures, sleeps, photos, clips, journals, habits, habitLogs, meals, experiments, expLogs, content, scenes, rewards. Types are in `src/lib/types.ts`.

| Must be unique | So that |
| --- | --- |
| `[session+index]` in rounds | a round is stored once, whatever is tapped or reloaded |
| `[day+pose]` in photos | retaking replaces |
| metric + day + source in measures | re-importing updates |
| `[habit+day]`, `[exp+day]`, `day` | one entry a day |

**From version 1.** `migrateV1` reads the old storage at the same address or an old backup file, shows what it found, and copies only after a yes. The old data stays. Days that already have a value are kept.

## Prepared for sync (not connected)

`supabase/migrations/20261224000000_r120.sql` creates schema `r120`: the same tables with UUID keys, the owner in every primary and foreign key, row level security on every table, private storage by owner folder, and an audit log that holds table, row, action and time but no values.

- A round sent twice is stored once.
- The newest device time wins; a late older copy is ignored.
- Confidential restrictions are refused by a constraint.
- `published` is refused without approval and a destination.

`npm run test:db` runs it on a throwaway Postgres with a small stand-in for Supabase's `auth` and `storage`, checks isolation between two accounts, and restores a dump. It has not been run on a real Supabase project.
