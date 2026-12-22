// The ninth rival is you, and it never blinks: every frame of your best
// lap is stored with its race timestamp so the replay is exact, not faked. Lap 1 the ghost runs the pace line; from lap 2
// it replays your own best lap frame by frame, translucent, on the track.
// Passing your ghost pays out an item; clipping it scrubs your speed, so
// the fastest line on the circuit is also a moving obstacle you created.
export class GhostLap {
  constructor() {
    this.recording = [];
    this.best = null;
    this.bestTime = Infinity;
    this.lapStart = 0;
  }
  beginLap(now) {
    this.recording = [];
    this.lapStart = now;
  }
  record(now, x, y, angle) {
    this.recording.push({ t: now - this.lapStart, x, y, angle });
  }
  finishLap(now) {
    const time = now - this.lapStart;
    if (time > 5 && time < this.bestTime && this.recording.length > 60) {
      this.best = this.recording;
      this.bestTime = time;
    }
    this.beginLap(now);
    return time;
  }
  // Ghost pose at race time `now`, or null before a best lap exists.
  poseAt(now, lapElapsed) {
    if (!this.best) return null;
    const frames = this.best;
    if (lapElapsed > frames[frames.length - 1].t) return null;
    let lo = 0, hi = frames.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].t < lapElapsed) lo = mid + 1; else hi = mid;
    }
    const f = frames[lo];
    return { x: f.x, y: f.y, angle: f.angle, replay: true };
  }
}

export function formatLapTime(seconds) {
  if (!isFinite(seconds)) return "--:--.-";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}
