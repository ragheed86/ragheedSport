# Design system

Three directions were drawn (`docs/design/directions.html`): a coach's notebook, a telemetry screen, and a film. The film won: a full-bleed day number over a strip of 120 frames that fills with the person's own photos. The telemetry direction supplied the inner screens.

- **Colours.** Ink `#111211`, paper `#F4F1E8`, orange `#FF572D`, acid `#D8FF36`, grey `#858886` (lightened to `#A3A6A4` for text on ink, so it passes contrast). Orange is the one action and "now". Acid means done or resting. Colour is never the only signal.
- **Type.** IBM Plex Sans Arabic for Arabic, Space Grotesk for English, Saira Extra Condensed for numbers only.
- **Shape.** No cards, no shadows, no rounded corners. Heavy rules separate sections, thin rules separate rows.
- **Size.** Controls are at least 44 px tall, workout controls 72 px.
- **Direction.** Layout uses start and end, so it mirrors. Numbers, clocks, ranges and signs are isolated left to right. Digits are 0–9 everywhere.
- **Motion.** Short, and off when the phone or the setting asks for less.
- **Words.** Arabic is spoken Levantine, short, no slogans. A button says what happens. Errors say what to do next.

Tokens are in `src/app/globals.css`, controls in `src/components/ui.tsx`.
