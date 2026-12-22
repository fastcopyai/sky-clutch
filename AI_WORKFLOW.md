# AI workflow

This file is kept honest and updated as the project moves. It records which tool did what.

1. **Design**: game loop, booth constraints (45 s rounds, offline, no personal data, staff reset, duel mode) were defined first, then the rules were written as pure functions in `src/core.js` so they could be tested before any graphics existed.
2. **First playable version**: written with Claude Code (Anthropic). It also wrote a headless browser bot that plays a full round to check the result screen and leaderboard.
3. **JetBrains Junie**: used inside the project for the next features and a review pass. Its guidelines live in `.junie/guidelines.md`. Each Junie task and its outcome is logged below.

## Junie task log

(filled in as tasks are run)
