# R120

A private 120-day training app: kettlebell, jump rope and pull-ups, a camera coach that runs on the phone, body measurements, sleep, daily photos, a transformation video and a personal documentary. Arabic first, English included. No account and no server: everything stays on the device. It runs as a website and as an iPhone app.

## Run it

Needs Node 22 or newer.

```bash
npm ci
npm run dev                              # http://localhost:3000
BASE_PATH=/ragheedSport npm run build    # static site in out/, with offline support
BASE_PATH=/ragheedSport npm start        # serves out/ on http://127.0.0.1:3120/ragheedSport/
```

## Check it

```bash
npm run typecheck
npm test             # calculations, storage, controls
npm run test:db      # database migration, account isolation, dump and restore, on a throwaway local Postgres
npm run e2e          # browser tests against out/; set CHROMIUM=/path to use an installed browser
```

## Other commands

- `npm run import -- <path to a MoveKit exercise-database clone>` refreshes the exercise library. Running it twice changes nothing.
- `npm run site` builds and replaces `/docs`, which is the live site once it reaches `main`.
- `npm run icons` redraws the app icon.

- `npm run ios` fills the Xcode project; see [IOS](IOS.md).

Start with [PRD](PRD.md) and [ARCHITECTURE](ARCHITECTURE.md). What works and what doesn't is in [ROADMAP](ROADMAP.md).

Exercise data by [MoveKit](https://movekit.com), CC BY 4.0, with Arabic names and grouping added here. Its videos are not included.
