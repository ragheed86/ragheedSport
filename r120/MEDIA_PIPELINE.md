# Media

- **Photos** are taken at portrait ratio, saved as JPEG in the local database, and never uploaded. The ghost of the last photo, a grid, light and posture hints help repeat the same framing.
- **Alignment** moves and scales the whole picture evenly. It never reshapes a body.
- **Blur** of a face or background is found on the device. If a body can't be found in a photo, the export stops instead of showing what should have been hidden.
- **Video.** `src/lib/film.ts` draws scenes on a canvas and records them with MediaRecorder: 9:16, 4:5, 1:1, 16:9 at 1080p, or 4K only when the photos hold that many pixels. It runs in real time with the screen on. It can be cancelled and retried, and adds no branding. The browser picks MP4 or WebM.
- **Missing days** are skipped or shown as missing, never filled in.
- **Documentary.** `src/lib/story.ts` reads footage again at export, so anything withdrawn, unapproved, hidden or deleted is not in the new film. Copies saved earlier are outside the app's reach.
- **Skeleton** lines are drawn on top at playback and not saved into the clip.

Not built: FFmpeg on a server, exposure matching between photos, sharing to Immich.
