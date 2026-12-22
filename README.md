# Sky Clutch: a 45-second booth game for Cloud9 fans

Cloud9 x JetBrains Hackathon, **Category 3: Event Mini Game**.

A fan walks up to the booth tablet, taps **TAP TO PLAY**, and has 45 seconds to:

- pop **red storm clouds** as fast as possible (faster taps score more),
- **spare blue teammate clouds** (hit one and you lose a life, three lives total),
- win the **CLUTCH**: every 10 seconds three gold cores appear for 1.4 s. Get all three for +500.

Combos multiply points (x1.5 at 4, x2 at 8, x3 at 15). The result screen shows score, accuracy, average reaction time, best combo and clutches won, plus a title from *Rookie* to *Cloud Nine*. Fans pick an arcade-style 3-letter tag for **today's leaderboard**.

**Duel mode**: two friends play the *exact same round* (same seed, same cloud positions), one after the other, and the game says who won and by how much. That is the line-builder at a booth: people bring a friend.

## Why it works at a booth

| Booth problem | What Sky Clutch does |
| --- | --- |
| Lines move slowly | Fixed 45-second round, one tap to start, one tap for the next fan |
| Event Wi-Fi is unreliable | No server, no accounts. A service worker caches everything, so it keeps running offline |
| Privacy / data collection | Only a 3-letter tag and a score are kept, on the device, per day |
| Staff need a reset | Hold the bottom-right corner for 3 s to clear today's board |
| Any screen | Pure HTML5 canvas, scales from a phone to a 4K kiosk, touch or mouse |
| Fair competition | Seeded RNG: duel players face identical patterns |

## Run it

No build step.

```bash
npm start          # serves the folder on http://localhost:5173
npm test           # game-rule unit tests (node:test)
```

Or open the hosted version: https://fastcopyai.github.io/sky-clutch/. On a tablet, use "Add to Home Screen" for full-screen kiosk mode.

## Code map

- `src/core.js`: all game rules (spawning, difficulty curve, hit testing, combo, clutch, scoring, leaderboard). Pure functions, no DOM, so they are unit tested.
- `src/main.js`: canvas rendering, input, WebAudio sound effects (synthesised, no audio files), screens, local leaderboard.
- `test/core.test.mjs`: determinism of duel rounds, scoring, teammate penalty, clutch bonus, round end, leaderboard sanitising.
- `sw.js`, `manifest.webmanifest`: offline cache and installable full-screen app.

## How it was built (AI workflow)

See [AI_WORKFLOW.md](AI_WORKFLOW.md). Short version: the first playable version was written with an AI coding agent (Claude Code), and the JetBrains **Junie** agent was then used in the project to extend and review it. The `.junie` folder is committed so judges can see the guidelines Junie worked from.

## Credits and license

Original game, art drawn in code (no third-party assets, no Riot or Cloud9 logos). MIT license, see [LICENSE](LICENSE).
