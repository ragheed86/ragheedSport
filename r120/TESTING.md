# Testing

| Command | Covers |
| --- | --- |
| `npm test` | dates and day boundaries, pauses, streaks, timers, volume, comparisons, sleep merging, imports, statistics, discipline, coach answers, pose state machines, backup tampering, version 1 move, controls, content rules, documentary cut |
| `npm run test:db` | the migration, two-account isolation, repeated and late writes, storage folders, dump and restore |
| `npm run e2e` | onboarding, version 1 move, workout across reload and pause, offline, backup to a clean device, refused camera, coach with a fake camera and no outside request, photo, film export with cancel, journal, publishing rules, import twice, report privacy; and all 21 screens in Arabic and English, dark and light, at 320, 390 and 1280 px, for errors, sideways scrolling and unnamed controls |

All test data is generated and lives in `tests/` and `e2e/`.

## To check on the phone

1. Add to the home screen, close, turn on airplane mode, open.
2. Allow the camera, film a set, compare the count by hand.
3. Lock the phone during a rest and unlock it: the clock is right.
4. Export a film and save it to Photos.
5. Save a backup to Files and restore it.
6. Turn on the Face ID cover.
7. Press a Bluetooth shutter on the photo screen.
8. VoiceOver through Today and a workout.
