# Security and privacy

**Kept on the device:** everything. The app has no server, no analytics and no third-party script. Fonts and the camera model ship with it. The page's content policy allows outside connections only to `health.googleapis.com`.

| Risk | What is done | What remains |
| --- | --- | --- |
| Someone picks up the phone | optional Face ID cover, blur when switching apps | the cover is not encryption; the phone's passcode is the protection |
| Browser data is cleared | asks for persistent storage, weekly backup nudge | without a backup it is gone |
| Backup file leaks | AES-256-GCM, key from the password with PBKDF2 (600,000 rounds), each part bound to its position | a weak password is a weak file; a lost one can't be recovered |
| Sign-in reply forged | random state checked, token removed from the address, kept for the visit only | read-only access lasts up to an hour |
| Private facts slip into a film or report | reports never read restrictions, private habits or notes; film uses approved items only | text typed into a caption is the person's own |
| Speech to text | off until allowed, with a notice that the browser's maker may receive the audio | the recording itself stays local |
| Repository is public | no personal data in code, tests, docs or history; test data is generated | check every diff before pushing |

Other sites published under the same `github.io` address share browser storage with this one. Publish only trusted pages there, or move the app to its own domain.
