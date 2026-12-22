// Eight solid karts plus the ghost. Physics is deliberately readable:
// drift with Shift builds a boost charge, off-track grass caps speed,
// a hit spins the kart exactly once and then control returns.
import { nearestSample, pointAt, TRACK_WIDTH } from "./tracks.js";

export const KART_COLORS = [
  "#e63946", "#4361ee", "#ffb703", "#2a9d8f",
  "#f72585", "#fb8500", "#8338ec", "#06d6a0",
];
export const RIVAL_NAMES = ["Pip", "Noa", "Rex", "Mina", "Juno", "Tav", "Ivy"];

export function makeKart(i, isPlayer) {
  return {
    i, isPlayer,
    name: isPlayer ? "YOU" : RIVAL_NAMES[i - 1],
    color: KART_COLORS[i],
    x: 0, y: 0, angle: 0, speed: 0,
    sample: 0, progress: 0, lap: 1,
    drift: 0, driftCharge: 0, boost: 0,
    spin: 0, shield: 0, item: null, itemUses: 0,
    finished: false, finishTime: 0,
    skill: 0.9 + (i % 4) * 0.045,
    lane: [-46, 46, -24, 24, -58, 58, 0][i % 7],
  };
}

// Place the grid: two columns behind the start line, ghost on pole.
export function placeGrid(karts, line) {
  karts.forEach((kart, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -42 : 42;
    const p = pointAt(line, -70 - row * 64, side);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.sample = p.index;
    kart.progress = -70 - row * 64;
  });
}

export function drivePlayer(kart, keys, dt) {
  const accel = keys.up ? 340 : 0;
  const brake = keys.down ? 420 : 0;
  kart.speed += (accel - brake) * dt;
  const steering = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
  const drifting = keys.drift && steering !== 0 && kart.speed > 180;
  if (drifting) {
    kart.drift = steering;
    kart.driftCharge = Math.min(1, kart.driftCharge + dt * 0.9);
  } else {
    if (kart.driftCharge > 0.45) kart.boost = Math.max(kart.boost, 0.9);
    kart.drift = 0;
    kart.driftCharge = 0;
  }
  const turnRate = (drifting ? 2.5 : 1.9) * Math.min(1, Math.abs(kart.speed) / 220);
  kart.angle += steering * turnRate * dt * (kart.speed < 0 ? -1 : 1);
}

// AI rivals steer for a point ahead on their lane, brake for curvature,
// and rubber-band gently so comebacks stay possible without cheating.
export function driveRival(kart, line, playerProgress, dt) {
  const lookAhead = 130 + kart.speed * 0.55;
  const target = pointAt(line, kart.progress + lookAhead, kart.lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  kart.angle += Math.max(-2.2 * dt, Math.min(2.2 * dt, diff * 3.2 * dt));
  const gap = kart.progress - playerProgress;
  const band = gap > 900 ? 0.94 : gap < -900 ? 1.05 : 1;
  const cruise = 400 * kart.skill * band;
  const cornerCap = Math.abs(diff) > 0.55 ? 250 : cruise;
  kart.speed += (Math.min(cruise, cornerCap) - kart.speed) * Math.min(1, dt * 1.6);
  kart.drift = Math.abs(diff) > 0.5 && kart.speed > 260 ? Math.sign(diff) : 0;
}

export function stepKart(kart, line, dt, now) {
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += 9 * dt;
    kart.speed *= Math.max(0, 1 - 3.2 * dt);
  }
  if (kart.boost > 0) {
    kart.boost -= dt;
    kart.speed += 520 * dt;
  }
  const near = nearestSample(line, kart.x, kart.y, kart.sample);
  kart.sample = near.index;
  const offTrack = near.lateral > TRACK_WIDTH / 2;
  const cap = kart.boost > 0 ? 640 : offTrack ? 190 : 470;
  kart.speed -= kart.speed * (offTrack ? 0.9 : 0.35) * dt;
  kart.speed = Math.max(-120, Math.min(cap, kart.speed));
  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  const s = line.samples[kart.sample];
  const along = (kart.x - s.x) * s.tx + (kart.y - s.y) * s.ty;
  const lapBase = (kart.lap - 1) * line.length;
  const measured = lapBase + s.dist + along;
  // Unwrap progress across the start line instead of trusting raw distance.
  if (measured < kart.progress - line.length / 2) kart.lap += 1;
  if (measured > kart.progress + line.length / 2 && kart.lap > 1) kart.lap -= 1;
  kart.progress = (kart.lap - 1) * line.length + s.dist + along;
  if (kart.shield > 0) kart.shield -= dt;
  return offTrack;
}

export function spinKart(kart) {
  if (kart.shield > 0) { kart.shield = 0; return false; }
  if (kart.spin > 0) return false;
  kart.spin = 0.85;
  kart.speed *= 0.25;
  return true;
}
