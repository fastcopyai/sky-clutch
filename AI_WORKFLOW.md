# AI workflow

This file is kept honest and updated as the project moves. It records which tool did what.

1. **Design**: game loop, booth constraints (45 s rounds, offline, no personal data, staff reset, duel mode) were defined first, then the rules were written as pure functions in `src/core.js` so they could be tested before any graphics existed.
2. **First playable version**: written with Claude Code (Anthropic). It also wrote a headless browser bot that plays a full round to check the result screen and leaderboard.
3. **JetBrains Junie**: used inside the project for the next features and a review pass. Its guidelines live in `.junie/guidelines.md`. Each Junie task and its outcome is logged below.

## Junie task log

### Junie run 1 (22 Dec 2026)

- Tool: Junie CLI 26.12.2 (build 4327.11), bring-your-own-key with Google Gemini, model `gemini-3.1-flash-lite`, headless (`--input-format=text --output-format=text`). Full summary: [junie_run_1.txt](junie_run_1.txt).
- Task given: add an attract mode (after 20 s idle on the start screen, a bot plays a demo round behind the panel; any touch stops it), keep rules pure in `core.js` with a test, and review `core.js`/`main.js` for touch-screen bugs.
- What Junie did: added `botStep()` to `src/core.js` (bot only taps storms, never teammates), the idle timer and demo rendering in `src/main.js`, a minimum target radius, and the `bot plays` unit test. `npm test`: 7/7 passed.
- Notes on the free Gemini tier: the larger Flash models ran out of their daily free quota on the first tries, which is why the lite model was used.

### Review of Junie's change (Claude Code)

Tests passed, but a headless play-through of the new code found three issues that tests did not cover, now fixed:

1. When the demo round ended, the render loop set `attract = null` and then read `attract.targets` in the same frame (crash).
2. The countdown ring used `attract.born` (undefined) instead of the target's `tg.born`.
3. Teammate clouds were drawn gold in the demo, teaching fans the wrong colour; the demo could also start behind the result screen. It now uses the real colours and only runs on the start screen.

Lesson we are keeping: unit tests cover the rules, but every UI change also gets a scripted browser run before it ships.
