# iPhone app

The same screens as the website, packed inside an Xcode project, plus what only an app can do.

| Feature | How | File |
| --- | --- | --- |
| Apple Health in | sleep stages and awakenings, weight, body fat, lean mass, waist, steps, distance, energy, heart rate, resting heart rate, HRV, breathing, oxygen, VO2 max, workout minutes | `Native/Health.swift` |
| Apple Health out | finished workouts and typed weights, off until switched on, no guessed calories | `Native/Health.swift` |
| Reminders | real notifications while the app is closed, up to 58 ahead, renewed at every opening | `Native/Reminders.swift` |
| Steps reminder | cancelled in the background once Apple Health shows the goal; iOS wakes the app at most hourly and not while locked. If a signing team is refused the background entitlement, build with `CODE_SIGN_ENTITLEMENTS=R120/R120-basic.entitlements` | `Native/StepWatch.swift` |
| Lock | Face ID or the phone's passcode | `Native/R120Plugin.swift` |
| Voice notes to text | on the phone only; refused if the phone lacks the offline language | `Native/R120Plugin.swift` |
| Save, share, print | the iPhone's own sheets | `Native/R120Plugin.swift` |
| App switcher | photos and numbers are covered | `MainViewController.swift` |

The screens call these through `src/lib/native.ts`. The app loads nothing from the internet.

## Build

```bash
npm ci
npm run ios        # builds the screens into ios/R120/public and copies Capacitor beside them
open ios/R120.xcodeproj
```

After that Xcode needs nothing else. In Signing & Capabilities choose a team, then run. Nothing is signed in this repository.

## Fitbit band

Google Health app: Connections, Apps and services, Apple Health, Get started, Agree, turn all categories on ([Google's steps](https://support.google.com/googlehealth/answer/17037331)). R120 then reads it from Apple Health. Google does not send HRV there.

## Good to know

- Syncing happens when the app opens, then at most every five minutes. The first sync goes back to 60 days before the challenge, later ones re-read two weeks, because bands deliver late.
- iOS never tells an app that reading was refused, so the screen shows what arrived.
- The app's records are separate from the website's. Move them with an encrypted backup: Settings on the website, then "restore a backup" on the app's first screen.

## Checks

`npm run e2e:ios` runs the app-only screens in a browser with a stand-in phone. `.github/workflows/ios.yml` compiles for a real iPhone and walks through the app in the simulator with made-up Health readings, including a reminder that rings with the app closed. The simulator has no camera, so the camera, the microphone and Face ID need a real iPhone.
