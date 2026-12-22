import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, tap, summary, addScore, ROUND_MS, botStep } from "../src/core.js";

const run = (g, ms) => { for (let t = 0; t < ms; t += 16) step(g, 16); return g; };

test("same seed gives the same round (fair duel)", () => {
  const a = run(newGame(42), 5000), b = run(newGame(42), 5000);
  assert.deepEqual(a.targets.map((t) => [t.x, t.y, t.kind]), b.targets.map((t) => [t.x, t.y, t.kind]));
});

test("hitting a storm scores and builds combo", () => {
  const g = run(newGame(1), 700);
  const t = g.targets.find((x) => x.kind === "storm") ?? g.targets[0];
  t.kind = "storm";
  const r = tap(g, t.x, t.y, 1);
  assert.equal(r.type, "hit");
  assert.ok(g.score >= 100 && g.combo === 1);
});

test("hitting a teammate costs a life and resets combo", () => {
  const g = run(newGame(1), 700);
  const t = g.targets[0]; t.kind = "ally";
  g.combo = 5;
  assert.equal(tap(g, t.x, t.y, 1).type, "ally");
  assert.equal(g.lives, 2); assert.equal(g.combo, 0);
});

test("clutch: all 3 cores in time gives +500", () => {
  const g = run(newGame(7), 10020);
  assert.ok(g.clutch, "clutch started at 10 s");
  for (const t of g.targets.filter((x) => x.kind === "core")) tap(g, t.x, t.y, 1);
  const before = g.score;
  run(g, 1500);
  assert.equal(g.clutchesWon, 1);
  assert.ok(g.score >= before + 500);
});

test("round ends at 45 s and summary is sane", () => {
  const g = run(newGame(3), ROUND_MS + 100);
  assert.ok(g.over);
  const s = summary(g);
  assert.equal(s.hits, 0); assert.equal(s.title, "Rookie");
});

test("leaderboard keeps top 10, 3-letter tags only", () => {
  let b = [];
  for (let i = 0; i < 12; i++) b = addScore(b, { name: "j o<script>", score: i * 10, at: i });
  assert.equal(b.length, 10); assert.equal(b[0].score, 110); assert.equal(b[0].name, "JOS");
});

test("bot plays", () => {
  const g = newGame(1);
  for (let i = 0; i < 500; i++) botStep(g, 16);
  assert.ok(g.hits > 0);
});
