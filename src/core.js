// Pure game rules for Sky Clutch. No DOM here, so the rules can be unit tested in Node.

export const ROUND_MS = 45000;
export const CLUTCH_EVERY_MS = 10000;
export const CLUTCH_WINDOW_MS = 1400;
export const START_LIVES = 3;

// Small seeded RNG so a booth can replay the same round for a fair head-to-head.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function newGame(seed = Date.now()) {
  return {
    seed,
    rand: rng(seed),
    t: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    lives: START_LIVES,
    hits: 0,
    misses: 0,
    allyHits: 0,
    reactions: [],
    targets: [],
    nextId: 1,
    nextSpawn: 600,
    nextClutch: CLUTCH_EVERY_MS,
    clutch: null,
    clutchesWon: 0,
    over: false,
    events: [],
  };
}

// Targets get smaller and live shorter as the round goes on.
export function difficulty(t) {
  const k = Math.min(1, t / ROUND_MS);
  return {
    radius: Math.max(0.04, 0.085 - 0.04 * k),
    life: 1500 - 650 * k,
    gap: 750 - 420 * k,
    allyChance: 0.12 + 0.13 * k,
  };
}

function spawn(g, kind, x, y) {
  const d = difficulty(g.t);
  const target = {
    id: g.nextId++,
    kind,
    x: x ?? 0.1 + g.rand() * 0.8,
    y: y ?? 0.18 + g.rand() * 0.72,
    r: kind === "core" ? d.radius * 0.8 : d.radius,
    born: g.t,
    dies: g.t + (kind === "core" ? CLUTCH_WINDOW_MS : d.life),
  };
  g.targets.push(target);
  return target;
}

export function step(g, dt) {
  if (g.over) return g;
  g.t += dt;
  g.events = [];

  for (const tg of g.targets) {
    if (g.t >= tg.dies && !tg.gone) {
      tg.gone = true;
      if (tg.kind === "storm") {
        g.misses++;
        g.combo = 0;
        g.events.push({ type: "expire", id: tg.id });
      }
    }
  }
  g.targets = g.targets.filter((tg) => !tg.gone);

  if (g.clutch && g.t >= g.clutch.ends) {
    const won = g.clutch.left === 0;
    if (won) {
      g.clutchesWon++;
      g.score += 500;
    }
    g.events.push({ type: won ? "clutch-won" : "clutch-lost" });
    g.targets = g.targets.filter((tg) => tg.kind !== "core");
    g.clutch = null;
  }

  if (!g.clutch && g.t >= g.nextClutch && g.t < ROUND_MS - CLUTCH_WINDOW_MS) {
    g.nextClutch += CLUTCH_EVERY_MS;
    const ids = [];
    for (let i = 0; i < 3; i++) {
      ids.push(spawn(g, "core", 0.2 + i * 0.3, 0.3 + g.rand() * 0.5).id);
    }
    g.clutch = { ends: g.t + CLUTCH_WINDOW_MS, left: 3, ids };
    g.events.push({ type: "clutch-start" });
  }

  if (!g.clutch && g.t >= g.nextSpawn) {
    const d = difficulty(g.t);
    spawn(g, g.rand() < d.allyChance ? "ally" : "storm");
    g.nextSpawn = g.t + d.gap;
  }

  if (g.t >= ROUND_MS || g.lives <= 0) {
    g.over = true;
    g.events.push({ type: "over" });
  }
  return g;
}

export function botStep(g, dt) {
  step(g, dt);
  if (g.over) return g;
  for (const tg of g.targets) {
    if (tg.kind === "storm" && g.t >= tg.born + 500) {
      tap(g, tg.x, tg.y);
      break;
    }
  }
  return g;
}

// x, y are 0..1 of the play area; aspect = width / height, so hit circles stay round.
export function tap(g, x, y, aspect = 1) {
  if (g.over) return { type: "none" };
  let best = null;
  let bestD = Infinity;
  for (const tg of g.targets) {
    const dx = (x - tg.x) * aspect;
    const dy = y - tg.y;
    const d = Math.hypot(dx, dy);
    const reach = tg.r * Math.min(aspect, 1) * 1.15;
    if (d <= reach && d < bestD) {
      best = tg;
      bestD = d;
    }
  }
  if (!best) {
    g.combo = 0;
    return { type: "whiff" };
  }
  g.targets = g.targets.filter((tg) => tg !== best);

  if (best.kind === "ally") {
    g.allyHits++;
    g.lives--;
    g.combo = 0;
    if (g.lives <= 0) g.over = true;
    return { type: "ally", target: best };
  }

  const reaction = g.t - best.born;
  g.reactions.push(reaction);
  g.hits++;
  g.combo++;
  g.bestCombo = Math.max(g.bestCombo, g.combo);
  const speed = Math.max(0, 1 - reaction / 1500);
  const points = Math.round((100 + 100 * speed) * multiplier(g.combo));
  g.score += points;

  if (best.kind === "core" && g.clutch) g.clutch.left--;
  return { type: "hit", target: best, points, reaction };
}

export function multiplier(combo) {
  if (combo >= 15) return 3;
  if (combo >= 8) return 2;
  if (combo >= 4) return 1.5;
  return 1;
}

export function summary(g) {
  const avg = g.reactions.length ? Math.round(g.reactions.reduce((a, b) => a + b, 0) / g.reactions.length) : 0;
  const shots = g.hits + g.misses + g.allyHits;
  return {
    score: g.score,
    hits: g.hits,
    accuracy: shots ? Math.round((100 * g.hits) / shots) : 0,
    avgReaction: avg,
    bestCombo: g.bestCombo,
    clutchesWon: g.clutchesWon,
    title: rankTitle(g.score),
  };
}

export function rankTitle(score) {
  if (score >= 22000) return "Cloud Nine";
  if (score >= 16000) return "Clutch Master";
  if (score >= 10000) return "Entry Fragger";
  if (score >= 5000) return "Rising Star";
  return "Rookie";
}

// Leaderboard kept per booth day. Names are 3 letters, arcade style, so no personal data is stored.
export function addScore(board, entry, max = 10) {
  const name = String(entry.name || "AAA").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3).padEnd(3, "A");
  const list = [...board, { ...entry, name }].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, max);
  return list;
}
