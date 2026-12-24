# Health data

| Source | State | How |
| --- | --- | --- |
| Google Health API (Fitbit band) | implemented, tested against sample replies, needs a client ID | browser sign-in, read-only, one-hour token kept for the visit |
| Apple Health export | implemented and tested with generated files | the export zip is read on the device in pieces |
| CSV and JSON | implemented and tested | preview first, unknown units skipped and counted |
| Apple Health live | in the iPhone app, both ways | see [IOS](IOS.md) |
| Health Connect | needs a native Android app | not possible from a web page |
| WHOOP | needs a server and keys | its sign-in needs a secret that can't live in a browser |

**Rules.** Every import shows a preview. Same metric, day and source updates instead of duplicating. Typed values win. When two devices report the same day, one source is chosen, not summed. A failed sync says so with its time.

## Google client ID, once

1. In [Google Cloud](https://console.cloud.google.com/), make a project and enable the Google Health API.
2. In Google Auth Platform, choose External, stay in Testing, and add your own address as a test user.
3. Add the read-only scopes for sleep, health metrics and activity.
4. Create an OAuth client of type Web application. Authorised redirect URI: the address of the app's health screen, for example `https://ragheed86.github.io/ragheedSport/health/`, exactly.
5. Paste the client ID in the app's health screen. It is not a secret. Never paste a client secret.

## Sleep

Segments from one source are joined into nights. An awakening is a gap or an awake stage of a minute or more between two stretches of sleep. When a source sends no stages, the count is unknown, not zero. Readiness is off by default, compares today with the person's own last 28 days, and is kept apart from any device score.
