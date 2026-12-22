// Outrun Your Own Ghost — race orchestration.
// 7 circuits x 3 laps x (8 karts + 1 ghost) x 12 items. The ghost is the
// identity twist: lap 1 it runs the pace line, then it replays your own
// best lap as a translucent ninth rival you must pass for item payouts.
import { buildCenterline, pointAt, circuitCount } from "./tracks.js";
import { makeKart, placeGrid, drivePlayer, driveRival, stepKart, spinKart } from "./karts.js";
import { drawItem, itemBoxRows, itemBoxLaterals, ITEMS } from "./items.js";
import { GhostLap } from "./ghost.js";
import { drawWorld, drawHud, drawCircuitSelect, drawResults } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const view = { w: canvas.width, h: canvas.height };
const params = new URLSearchParams(location.search);
const scene = params.get("scene");

const keys = { up: false, down: false, left: false, right: false, drift: false };
const state = {
  mode: "select", circuit: 0, line: null, karts: [], boxes: [],
  hazards: [], ghost: new GhostLap(), ghostPose: null, ghostGap: null,
  cam: { x: 0, y: 0 }, now: 0, raceTime: 0, lapStart: 0,
  position: 9, banner: "", bannerUntil: 0, results: [],
  previewLines: [], ghostPassedLap: 0, rngState: 1234567,
};
for (let i = 0; i < circuitCount(); i++) state.previewLines.push(buildCenterline(i));

function rng() {
  state.rngState = (state.rngState * 1103515245 + 12345) % 2147483648;
  return state.rngState / 2147483648;
}

function startRace(circuit) {
  state.circuit = circuit;
  state.line = buildCenterline(circuit);
  state.karts = [];
  for (let i = 0; i < 8; i++) state.karts.push(makeKart(i, i === 0));
  placeGrid(state.karts, state.line);
  state.boxes = [];
  for (const frac of itemBoxRows())
    for (const lateral of itemBoxLaterals()) {
      const p = pointAt(state.line, frac * state.line.length, lateral);
      state.boxes.push({ x: p.x, y: p.y, active: true, respawn: 0,
                         phase: frac * 20 + lateral });
    }
  state.hazards = [];
  state.ghost = new GhostLap();
  state.raceTime = 0;
  state.lapStart = 0;
  state.mode = "countdown";
  state.countdown = 3.2;
  state.banner = "";
  updateCamera(1);
}

function updateCamera(snap) {
  const p = state.karts[0];
  if (!p) return;
  const lead = 120;
  const tx = p.x + Math.cos(p.angle) * lead;
  const ty = p.y + Math.sin(p.angle) * lead;
  if (snap) { state.cam.x = tx; state.cam.y = ty; }
  else {
    state.cam.x += (tx - state.cam.x) * 0.08;
    state.cam.y += (ty - state.cam.y) * 0.08;
  }
}

function ghostPoseNow() {
  const player = state.karts[0];
  const replay = state.ghost.poseAt(state.raceTime, state.raceTime - state.lapStart);
  if (replay) return replay;
  // Lap 1: the pace ghost runs the racing line at your kart's colour,
  // a touch faster than cruise, so the rival is on screen from the grid.
  const dist = state.raceTime * 408;
  const p = pointAt(state.line, dist, Math.sin(dist / 700) * 30);
  return { x: p.x, y: p.y, angle: p.angle, replay: false, progress: dist };
}

function fireItem(kart) {
  if (!kart.item || kart.spin > 0) return;
  const item = kart.item;
  kart.itemUses -= 1;
  if (kart.itemUses <= 0) kart.item = null;
  const ahead = { x: kart.x + Math.cos(kart.angle) * 46,
                  y: kart.y + Math.sin(kart.angle) * 46 };
  const behind = { x: kart.x - Math.cos(kart.angle) * 46,
                   y: kart.y - Math.sin(kart.angle) * 46 };
  switch (item.id) {
    case "turbo": case "turbo3": kart.boost = Math.max(kart.boost, 1.1); break;
    case "wrench": kart.boost = Math.max(kart.boost, 1.6); kart.shield = 4; break;
    case "shield": kart.shield = 6; break;
    case "oil": state.hazards.push({ kind: "oil", ...behind, angle: kart.angle, owner: kart.i, life: 25 }); break;
    case "mine": state.hazards.push({ kind: "mine", ...behind, angle: 0, owner: kart.i, life: 25 }); break;
    case "smoke": state.hazards.push({ kind: "smoke", ...behind, angle: 0, owner: kart.i, life: 7 }); break;
    case "disc": case "disc3":
      state.hazards.push({ kind: "disc", ...ahead, angle: kart.angle,
                           vx: Math.cos(kart.angle) * 620, vy: Math.sin(kart.angle) * 620,
                           owner: kart.i, life: 4 });
      break;
    case "spring": kart.speed = Math.min(640, kart.speed + 260); kart.boost = Math.max(kart.boost, 0.5); break;
    case "magnet": {
      const target = nearestAhead(kart);
      if (target) { kart.speed += 200; target.speed *= 0.72; }
      else kart.boost = Math.max(kart.boost, 0.7);
      break;
    }
    case "swap": {
      const target = nearestAhead(kart);
      if (target && target.progress - kart.progress < 1400) {
        const px = kart.x, py = kart.y, pa = kart.angle;
        kart.x = target.x; kart.y = target.y; kart.angle = target.angle;
        target.x = px; target.y = py; target.angle = pa;
        const ps = kart.sample; kart.sample = target.sample; target.sample = ps;
        const pl = kart.lap; kart.lap = target.lap; target.lap = pl;
      } else kart.boost = Math.max(kart.boost, 0.9);
      break;
    }
  }
}

function nearestAhead(kart) {
  let best = null, bestGap = Infinity;
  for (const other of state.karts) {
    if (other === kart) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && gap < bestGap) { bestGap = gap; best = other; }
  }
  return best;
}

function updatePositions() {
  const player = state.karts[0];
  let pos = 1;
  for (let i = 1; i < state.karts.length; i++)
    if (state.karts[i].progress > player.progress) pos++;
  if (state.ghostPose && ghostProgress() > player.progress) pos++;
  state.position = pos;
}

function ghostProgress() {
  const player = state.karts[0];
  if (state.ghostPose && !state.ghostPose.replay) return state.ghostPose.progress;
  // Replay ghost progress: same lap fraction as its recorded frame time.
  const frac = state.ghost.bestTime === Infinity ? 0
    : Math.min(1, (state.raceTime - state.lapStart) / state.ghost.bestTime);
  return (player.lap - 1) * state.line.length + frac * state.line.length;
}

function step(dt) {
  state.now += dt;
  if (state.mode === "countdown") {
    state.countdown -= dt;
    state.banner = state.countdown > 0.2 ? String(Math.ceil(state.countdown - 0.2)) : "GO!";
    state.ghostPose = ghostPoseNow();
    if (state.countdown <= 0) {
      state.mode = "race";
      state.ghost.beginLap(0);
      state.bannerUntil = state.now + 0.7;
    }
    updatePositions();
    return;
  }
  if (state.mode !== "race") return;
  state.raceTime += dt;
  if (state.now > state.bannerUntil && state.banner === "GO!") state.banner = "";
  const player = state.karts[0];
  const lapBefore = player.lap;
  drivePlayer(player, keys, dt);
  for (let i = 1; i < state.karts.length; i++) {
    driveRival(state.karts[i], state.line, player.progress, dt);
    if (state.karts[i].item && rng() < dt * 0.25) fireItem(state.karts[i]);
  }
  for (const kart of state.karts) stepKart(kart, state.line, dt, state.raceTime);
  state.ghost.record(state.raceTime - state.lapStart + state.lapStart,
                     player.x, player.y, player.angle);
  if (player.lap > lapBefore) {
    const lapTime = state.ghost.finishLap(state.raceTime);
    state.lapStart = state.raceTime;
    state.ghostPassedLap = 0;
    if (player.lap > 3) return finishRace();
    state.banner = player.lap === 3 ? "FINAL LAP" : "LAP " + player.lap;
    state.bannerUntil = state.now + 1.6;
    void lapTime;
  }
  if (state.banner && state.now > state.bannerUntil) state.banner = "";
  state.ghostPose = ghostPoseNow();
  state.ghostGap = (player.progress - ghostProgress()) / 410;
  // Passing your own ghost pays an item, once per lap.
  if (state.ghostPose && player.progress > ghostProgress() &&
      state.ghostPassedLap !== player.lap && state.raceTime > 4) {
    state.ghostPassedLap = player.lap;
    if (!player.item) {
      player.item = drawItem(state.position, 9, rng);
      player.itemUses = player.item.id.endsWith("3") ? 3 : 1;
    }
    state.banner = "GHOST PASSED +ITEM";
    state.bannerUntil = state.now + 1.4;
  }
  // Clipping the ghost scrubs speed: your best line is an obstacle.
  if (state.ghostPose) {
    const d = Math.hypot(player.x - state.ghostPose.x, player.y - state.ghostPose.y);
    if (d < 34 && player.speed > 200) player.speed *= (1 - 1.8 * dt);
  }
  // Kart-to-kart contact nudges both, never a full stop.
  for (let i = 0; i < state.karts.length; i++)
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 40) {
        const push = (40 - d) / 2;
        a.x -= dx / d * push; a.y -= dy / d * push;
        b.x += dx / d * push; b.y += dy / d * push;
      }
    }
  // Item boxes.
  for (const box of state.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (!kart.item && Math.hypot(kart.x - box.x, kart.y - box.y) < 38) {
        const pos = 1 + state.karts.filter((k) => k.progress > kart.progress).length;
        kart.item = drawItem(pos, 9, rng);
        kart.itemUses = kart.item.id.endsWith("3") ? 3 : 1;
        box.active = false;
        box.respawn = 6;
        break;
      }
    }
  }
  // Hazards.
  state.hazards = state.hazards.filter((hz) => (hz.life -= dt) > 0);
  for (const hz of state.hazards) {
    if (hz.kind === "disc") {
      hz.x += hz.vx * dt; hz.y += hz.vy * dt;
      const target = state.karts
        .filter((k) => k.i !== hz.owner)
        .sort((a, b) => Math.hypot(a.x - hz.x, a.y - hz.y) -
                        Math.hypot(b.x - hz.x, b.y - hz.y))[0];
      if (target) {
        const want = Math.atan2(target.y - hz.y, target.x - hz.x);
        const cur = Math.atan2(hz.vy, hz.vx);
        let diff = want - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const na = cur + Math.max(-2.4 * dt, Math.min(2.4 * dt, diff));
        hz.vx = Math.cos(na) * 620; hz.vy = Math.sin(na) * 620; hz.angle = na;
      }
    }
    for (const kart of state.karts) {
      if (kart.i === hz.owner && hz.kind !== "smoke") continue;
      const radius = hz.kind === "smoke" ? 62 : 34;
      if (Math.hypot(kart.x - hz.x, kart.y - hz.y) < radius) {
        if (hz.kind === "smoke") kart.speed *= (1 - 1.4 * dt);
        else if (spinKart(kart)) hz.life = 0;
      }
    }
  }
  updatePositions();
  updateCamera(0);
}

function finishRace() {
  state.mode = "results";
  const rows = state.karts.map((k) => ({
    name: k.name, isPlayer: k.isPlayer, ghost: false,
    time: state.raceTime + Math.max(0, (3 * state.line.length - k.progress)) / 400,
    progress: k.progress,
  }));
  rows.push({ name: "YOUR GHOST", isPlayer: false, ghost: true,
              time: state.ghost.bestTime === Infinity
                ? state.raceTime + 2.4 : state.ghost.bestTime * 3,
              progress: ghostProgress() });
  rows.sort((a, b) => b.progress - a.progress);
  state.results = rows;
  state.position = rows.findIndex((r) => r.isPlayer) + 1;
}

// Deterministic screenshot scenes: real game state, posed mid-race so the
// cover shows drift, ghost, item row and HUD in one frame.
function poseScene(name) {
  if (name === "circuits") { state.mode = "select"; return; }
  startRace(name === "finish" ? 6 : 0);
  state.mode = "race";
  const line = state.line;
  const player = state.karts[0];
  if (name === "grid") {
    state.mode = "countdown";
    state.countdown = 2.4;
    state.banner = "3";
    const p = pointAt(line, -30, 0);
    state.cam.x = p.x; state.cam.y = p.y;
    const g = pointAt(line, 26, 0);
    state.ghostPose = { x: g.x, y: g.y, angle: g.angle, replay: false, progress: 26 };
    state.position = 9;
    return;
  }
  const base = name === "finish" ? line.length * 2 + line.length - 260
                                 : line.length * 0.345;
  const spots = [
    { d: 0, lane: -30 }, { d: 150, lane: 44 }, { d: -120, lane: 40 },
    { d: 300, lane: -52 }, { d: -260, lane: -48 }, { d: 470, lane: 20 },
    { d: -420, lane: 8 }, { d: 640, lane: -18 },
  ];
  state.karts.forEach((kart, i) => {
    const p = pointAt(line, base + spots[i].d, spots[i].lane);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.sample = p.index;
    kart.lap = name === "finish" ? 3 : 2;
    kart.progress = base + spots[i].d;
    kart.speed = 420 - i * 12;
  });
  player.drift = 1;
  player.boost = name === "finish" ? 0.8 : 0;
  player.item = ITEMS.find((i) => i.id === "disc");
  player.itemUses = 1;
  const g = pointAt(line, base + 58, 26);
  state.ghostPose = { x: g.x, y: g.y, angle: g.angle, replay: true };
  state.ghost.bestTime = 52.4;
  state.ghostGap = name === "finish" ? 0.4 : -0.6;
  state.raceTime = 96;
  state.lapStart = 44;
  state.banner = name === "finish" ? "FINAL LAP" : "";
  // One dropped oil slick and one live disc prove items are in play.
  const oil = pointAt(line, base - 190, -6);
  state.hazards.push({ kind: "oil", x: oil.x, y: oil.y, angle: oil.angle, owner: 3, life: 20 });
  const disc = pointAt(line, base + 390, -30);
  state.hazards.push({ kind: "disc", x: disc.x, y: disc.y, angle: disc.angle, owner: 0, life: 3 });
  updatePositions();
  state.position = name === "finish" ? 2 : 4;
  updateCamera(1);
}

function draw() {
  if (state.mode === "select") { drawCircuitSelect(ctx, view, state); return; }
  drawWorld(ctx, view, state);
  drawHud(ctx, view, state);
  if (state.mode === "results") drawResults(ctx, view, state);
}

const KEYMAP = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ShiftLeft: "drift", ShiftRight: "drift",
};
addEventListener("keydown", (e) => {
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === "Space") {
    e.preventDefault();
    if (state.mode === "race") fireItem(state.karts[0]);
  }
  if (state.mode === "select" && /^Digit[1-7]$/.test(e.code))
    startRace(Number(e.code.slice(5)) - 1);
  if (state.mode === "results" && e.code === "Enter") startRace(state.circuit);
  if (e.code === "Escape") state.mode = "select";
});
addEventListener("keyup", (e) => {
  if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false;
});
canvas.addEventListener("click", (e) => {
  if (state.mode !== "select") return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * view.w / rect.width;
  const y = (e.clientY - rect.top) * view.h / rect.height;
  for (let i = 0; i < 7; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const bx = 70 + col * 295, by = 205 + row * 215;
    if (x >= bx && x <= bx + 268 && y >= by && y <= by + 188) startRace(i);
  }
});

if (scene) {
  poseScene(scene);
  draw();
  document.title = "scene-" + scene + "-ready";
} else {
  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(0.033, (t - last) / 1000);
    last = t;
    step(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
