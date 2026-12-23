# For whoever changes this code

- The repository is public. Never commit personal numbers, health history, photos, addresses or keys, in code, tests, docs or messages.
- Do not publish, connect a service or send data out without the owner's explicit yes. `npm run site` followed by a push to `main` is publishing.
- Text goes through `L('عربي', 'English')`. Arabic is spoken Levantine, with no English words inside it, and digits 0–9.
- Unknown is `null` and shows as "–". Never turn it into 0.
- Calculations go in `src/lib` with a test. Screens only show them.
- A page file may export only its component.
- Anything that can't be undone asks again, with `Danger`.
- Before handing over: `npm run typecheck && npm test && npm run build && npm run e2e`.
