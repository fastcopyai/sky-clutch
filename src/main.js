import { newGame, step, tap, summary, addScore, multiplier, ROUND_MS, CLUTCH_EVERY_MS, botStep } from "./core.js";

const $ = (id) => document.getElementById(id);
const canvas = $("sky");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, DPR = 1;

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
addEventListener("resize", resize);
resize();
window.addEventListener("pointerdown", () => { lastInteraction = Date.now(); attract = null; }, { capture: true });

// ---------- leaderboard (per day, local to the booth device) ----------
const today = () => new Date().toISOString().slice(0, 10);
const boardKey = () => "skyclutch-board-" + today();
const loadBoard = () => { try { return JSON.parse(localStorage.getItem(boardKey())) || []; } catch { return []; } };
const saveBoard = (b) => localStorage.setItem(boardKey(), JSON.stringify(b));

function renderBoard(el, mark) {
  const b = loadBoard();
  el.innerHTML = b.length
    ? b.map((e) => `<li class="${e.at === mark ? "me" : ""}"><b>${e.name}</b><span>${e.score.toLocaleString("en-US")}</span></li>`).join("")
    : `<li><b>— — —</b><span>be the first today</span></li>`;
}

// ---------- sound: tiny WebAudio synth, no audio files ----------
let ac = null;
function beep(freq, ms = 90, type = "sine", gain = 0.15) {
  try {
    ac ||= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + ms / 1000);
    o.connect(g).connect(ac.destination);
    o.start(); o.stop(ac.currentTime + ms / 1000);
  } catch {}
}

// ---------- state ----------
let game = null;
let attract = null;
let mode = "solo";          // "solo" | "duel"
let duel = null;            // { seed, first: summary|null }
let last = 0;
let lastInteraction = Date.now();
let fx = [];                // floating score texts and bursts
let clouds = makeBackdrop();
let lastResult = null;

function makeBackdrop() {
  return Array.from({ length: 9 }, (_, i) => ({ x: Math.random(), y: 0.1 + Math.random() * 0.85, s: 0.6 + Math.random() * 1.2, v: 0.004 + Math.random() * 0.01 }));
}

function show(id) {
  for (const p of ["attract", "result"]) $(p).hidden = p !== id;
  $("hud").hidden = id !== null;
}

function start(seed) {
  game = newGame(seed);
  fx = [];
  show(null);
  $("hud").hidden = false;
  banner("GO!", 600);
  beep(660, 120, "square");
}

let bannerTimer = 0;
function banner(text, ms = 900) {
  const b = $("banner");
  b.textContent = text; b.hidden = false;
  b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => (b.hidden = true), ms);
}

function finish() {
  const s = summary(game);
  lastResult = s;
  game = null;
  $("hud").hidden = true;
  $("res-title").textContent = s.title;
  $("res-score").textContent = s.score.toLocaleString("en-US");
  $("res-acc").textContent = s.accuracy + "%";
  $("res-react").textContent = s.avgReaction + " ms";
  $("res-combo").textContent = s.bestCombo;
  $("res-clutch").textContent = s.clutchesWon + "/" + Math.floor((ROUND_MS - 1) / CLUTCH_EVERY_MS);
  $("name-entry").hidden = false;
  letters = ["A", "A", "A"];
  drawLetters();
  const dl = $("duel-line");
  if (mode === "duel" && !duel.first) {
    duel.first = s;
    dl.hidden = false;
    dl.textContent = "Fan 1 done. Hand over the tablet: Fan 2 gets the exact same round.";
    $("btn-again").textContent = "FAN 2: START";
  } else if (mode === "duel") {
    dl.hidden = false;
    const a = duel.first.score, b = s.score;
    dl.textContent = a === b ? `Dead even at ${a}!` : `${a > b ? "Fan 1" : "Fan 2"} wins the duel by ${Math.abs(a - b).toLocaleString("en-US")}`;
    $("btn-again").textContent = "NEXT FANS";
  } else {
    dl.hidden = true;
    $("btn-again").textContent = "NEXT FAN";
  }
  renderBoard($("board-result"));
  show("result");
  beep(440, 200, "triangle"); setTimeout(() => beep(660, 300, "triangle"), 160);
}

// ---------- name entry ----------
let letters = ["A", "A", "A"];
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
function drawLetters() { document.querySelectorAll(".letter").forEach((b, i) => (b.textContent = letters[i])); }
document.querySelectorAll(".letter").forEach((b) =>
  b.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    const i = Number(b.dataset.i);
    letters[i] = ABC[(ABC.indexOf(letters[i]) + 1) % ABC.length];
    drawLetters();
    beep(520, 40);
  })
);
$("btn-save").addEventListener("click", () => {
  if (!lastResult) return;
  const at = Date.now();
  saveBoard(addScore(loadBoard(), { name: letters.join(""), score: lastResult.score, at }));
  $("name-entry").hidden = true;
  renderBoard($("board-result"), at);
  lastResult = null;
});

// ---------- buttons ----------
$("btn-solo").addEventListener("click", () => { mode = "solo"; duel = null; start(Date.now()); });
$("btn-duel").addEventListener("click", () => { mode = "duel"; duel = { seed: Date.now(), first: null }; start(duel.seed); });
$("btn-again").addEventListener("click", () => {
  if (mode === "duel" && duel.first && $("btn-again").textContent.startsWith("FAN 2")) return start(duel.seed);
  mode = "solo"; duel = null;
  renderBoard($("board-attract"));
  show("attract");
});

// staff reset: hold the footer for 3 s
let holdTimer = 0;
$("staff").addEventListener("pointerdown", () => (holdTimer = setTimeout(() => { localStorage.removeItem(boardKey()); renderBoard($("board-attract")); banner("BOARD RESET"); }, 3000)));
$("staff").addEventListener("pointerup", () => clearTimeout(holdTimer));

// ---------- input on the sky ----------
canvas.addEventListener("pointerdown", (e) => {
  if (!game) return;
  const r = tap(game, e.clientX / W, e.clientY / H, W / H);
  if (r.type === "hit") {
    fx.push({ x: r.target.x, y: r.target.y, text: "+" + r.points, t: 0, color: r.target.kind === "core" ? "#ffd54a" : "#ffffff" });
    beep(r.target.kind === "core" ? 990 : 720 + Math.min(game.combo, 15) * 25, 70, "square", 0.08);
  } else if (r.type === "ally") {
    fx.push({ x: r.target.x, y: r.target.y, text: "TEAMMATE!", t: 0, color: "#5ab4ff" });
    beep(160, 260, "sawtooth", 0.12);
    if (navigator.vibrate) navigator.vibrate(120);
  } else if (r.type === "whiff") {
    beep(220, 40, "sine", 0.05);
  }
});

// ---------- render ----------
function drawCloud(x, y, r, fill, glow) {
  ctx.save();
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = r * 0.8; }
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const [cx, cy, cr] of [[x, y, r], [x - r * 0.9, y + r * 0.25, r * 0.7], [x + r * 0.9, y + r * 0.25, r * 0.7]]) {
    ctx.moveTo(cx + cr, cy);
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(50, now - (last || now));
  last = now;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0b1d3a"); g.addColorStop(1, "#1d4f8f");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  for (const c of clouds) {
    c.x += c.v * dt / 1000; if (c.x > 1.2) c.x = -0.2;
    drawCloud(c.x * W, c.y * H, 40 * c.s, "rgba(255,255,255,0.05)");
  }

  if (game) {
    step(game, dt);
    for (const ev of game.events) {
      if (ev.type === "clutch-start") { banner("CLUTCH!", 700); beep(880, 200, "square"); }
      if (ev.type === "clutch-won") { banner("+500 CLUTCH WON", 900); beep(1200, 250, "triangle"); }
      if (ev.type === "clutch-lost") banner("clutch lost", 600);
    }
    const unit = Math.min(W, H);
    for (const tg of game.targets) {
      const left = Math.max(0, (tg.dies - game.t) / (tg.dies - tg.born));
      const r = tg.r * unit * (0.75 + 0.25 * left);
      const x = tg.x * W, y = tg.y * H;
      if (tg.kind === "storm") drawCloud(x, y, r, "#ff4d5e", "#ff4d5e");
      else if (tg.kind === "ally") drawCloud(x, y, r, "#5ab4ff");
      else drawCloud(x, y, r, "#ffd54a", "#ffd54a");
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, r * 1.35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
    }
    $("hud-score").textContent = game.score.toLocaleString("en-US");
    $("hud-time").textContent = Math.max(0, Math.ceil((ROUND_MS - game.t) / 1000));
    $("hud-lives").textContent = "♥".repeat(Math.max(0, game.lives));
    const m = multiplier(game.combo);
    $("hud-combo").textContent = game.combo >= 2 ? `${game.combo} combo${m > 1 ? " ×" + m : ""}` : "";
    if (game.over) finish();
  } else if (attract) {
    botStep(attract, dt);
    const unit = Math.min(W, H);
    for (const tg of attract.targets) {
      const left = Math.max(0, (tg.dies - attract.t) / (tg.dies - tg.born));
      const r = tg.r * unit * (0.75 + 0.25 * left);
      const x = tg.x * W, y = tg.y * H;
      if (tg.kind === "storm") drawCloud(x, y, r, "#ff4d5e", "#ff4d5e");
      else if (tg.kind === "ally") drawCloud(x, y, r, "#5ab4ff");
      else drawCloud(x, y, r, "#ffd54a", "#ffd54a");
    }
    if (attract.over) attract = null;
  } else if (!$("attract").hidden && Date.now() - lastInteraction > 20000) {
    attract = newGame(Date.now());
  }

  ctx.textAlign = "center";
  ctx.font = `800 ${Math.round(Math.min(W, H) * 0.045)}px system-ui, sans-serif`;
  fx = fx.filter((f) => (f.t += dt) < 700);
  for (const f of fx) {
    ctx.globalAlpha = 1 - f.t / 700;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x * W, f.y * H - f.t * 0.08);
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

renderBoard($("board-attract"));
requestAnimationFrame(frame);

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
window.skyclutch = { get game() { return game; } }; // read-only hook for automated play tests
