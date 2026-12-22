// Seven original circuits. Each is a closed loop of control points that
// buildCenterline() smooths into 720 sampled points with tangents, so the
// racing line, lap timing, AI steering and the ghost all read one geometry.
export const TRACK_WIDTH = 168;

const CIRCUITS = [
  { name: "Harbor Hairpin", ground: "#2e6f5e", infield: "#357a66", edge: "#f4e9c8",
    points: [[0,-560],[420,-520],[640,-260],[520,40],[700,300],[430,560],[60,470],[-260,620],[-620,430],[-520,60],[-700,-240],[-380,-520]] },
  { name: "Cinder Loop", ground: "#5b4a3f", infield: "#665343", edge: "#ffd9a0",
    points: [[0,-600],[520,-460],[700,-60],[380,140],[560,520],[120,640],[-300,470],[-680,560],[-640,80],[-380,-160],[-560,-520],[-220,-640]] },
  { name: "Orchard S-Bends", ground: "#3f7a34", infield: "#48863c", edge: "#fff3c4",
    points: [[-560,-520],[0,-620],[560,-500],[640,-120],[240,60],[620,340],[380,620],[-80,500],[-420,640],[-680,300],[-300,40],[-660,-260]] },
  { name: "Salt Flat Oval", ground: "#8a7a5c", infield: "#96855f", edge: "#ffffff",
    points: [[-700,-380],[0,-520],[700,-380],[780,0],[700,380],[0,520],[-700,380],[-780,0]] },
  { name: "Rooftop Ribbon", ground: "#3c4a63", infield: "#45536e", edge: "#ffd166",
    points: [[-620,-560],[220,-600],[660,-340],[420,-40],[700,260],[300,600],[-240,420],[-660,600],[-560,180],[-180,-60],[-640,-300]] },
  { name: "Mangrove Maze", ground: "#27594f", infield: "#2f6659", edge: "#ffe8a3",
    points: [[0,-640],[460,-560],[620,-200],[300,20],[640,320],[360,640],[-60,460],[-460,640],[-680,260],[-340,-40],[-620,-380],[-300,-600]] },
  { name: "Final: Ghost GP", ground: "#4a3550", infield: "#553d5c", edge: "#f9c6ff",
    points: [[-480,-600],[320,-640],[700,-380],[520,-60],[740,300],[420,620],[-40,480],[-520,640],[-720,240],[-420,-80],[-700,-420]] },
];

export function circuitCount() { return CIRCUITS.length; }
export function circuitName(i) { return CIRCUITS[i].name; }
export function circuitPalette(i) { return CIRCUITS[i]; }

// Catmull-Rom smoothing of the control loop into evenly usable samples.
export function buildCenterline(index) {
  const pts = CIRCUITS[index].points;
  const samples = [];
  const per = 60;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      samples.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    a.seg = Math.hypot(dx, dy);
    a.tx = dx / a.seg; a.ty = dy / a.seg;
    a.dist = length;
    length += a.seg;
  }
  return { samples, length };
}

// Nearest centerline sample near a hint index (karts move continuously).
export function nearestSample(line, x, y, hint) {
  const n = line.samples.length;
  let best = hint, bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (hint + k + n) % n;
    const s = line.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, lateral: Math.sqrt(bestD) };
}

export function pointAt(line, dist, lateral) {
  const n = line.samples.length;
  const wrapped = ((dist % line.length) + line.length) % line.length;
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (line.samples[mid].dist <= wrapped) lo = mid; else hi = mid - 1;
  }
  const s = line.samples[lo];
  return { x: s.x - s.ty * lateral, y: s.y + s.tx * lateral,
           angle: Math.atan2(s.ty, s.tx), index: lo };
}
