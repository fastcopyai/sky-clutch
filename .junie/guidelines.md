# Guidelines for Junie in Sky Clutch

- Plain ES modules, no build step, no dependencies at runtime.
- All game rules stay in `src/core.js` as pure functions; `src/main.js` only renders and handles input.
- Every rule change needs a test in `test/core.test.mjs`; run `npm test` before finishing.
- Booth constraints: one round is 45 s; must work offline (update the file list in `sw.js` when adding files); store nothing but a 3-letter tag and a score.
- Touch first: hit areas at least 44 px, no hover-only UI.
- No third-party art, fonts or audio files; no Riot Games or Cloud9 logos.
