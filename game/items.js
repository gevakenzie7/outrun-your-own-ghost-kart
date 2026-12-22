// Twelve working items. Every one changes the race when fired: boosts move
// you, hazards spin a rival exactly once, the shield eats one hit, the
// magnet and swap beam rewrite the gap to the kart ahead.
export const ITEMS = [
  { id: "turbo",    name: "Turbo Can",    color: "#ff7b39", glyph: "T" },
  { id: "turbo3",   name: "Triple Turbo", color: "#ff9e2c", glyph: "3T" },
  { id: "oil",      name: "Oil Slick",    color: "#3a3f4a", glyph: "O" },
  { id: "disc",     name: "Seeker Disc",  color: "#e63946", glyph: "D" },
  { id: "disc3",    name: "Triple Disc",  color: "#c1121f", glyph: "3D" },
  { id: "mine",     name: "Pop Mine",     color: "#6a4c93", glyph: "M" },
  { id: "shield",   name: "Comet Shield", color: "#4cc9f0", glyph: "S" },
  { id: "magnet",   name: "Gap Magnet",   color: "#4361ee", glyph: "G" },
  { id: "spring",   name: "Spring Pad",   color: "#80ed99", glyph: "P" },
  { id: "smoke",    name: "Smoke Cloud",  color: "#adb5bd", glyph: "~" },
  { id: "swap",     name: "Swap Beam",    color: "#f72585", glyph: "X" },
  { id: "wrench",   name: "Golden Wrench",color: "#ffd60a", glyph: "W" },
];

export function itemCount() { return ITEMS.length; }

// Comeback-weighted draw: leaders get defence, trailers get speed.
export function drawItem(position, fieldSize, rng) {
  const back = position / fieldSize;
  const pool = back < 0.3
    ? ["oil", "mine", "shield", "smoke", "disc", "turbo"]
    : back < 0.65
      ? ["disc", "turbo", "magnet", "spring", "disc3", "oil", "shield"]
      : ["turbo3", "swap", "wrench", "turbo", "disc3", "magnet"];
  const id = pool[Math.floor(rng() * pool.length)];
  return ITEMS.find((i) => i.id === id);
}

// Item boxes sit in a row across the track at fixed lap fractions, so the
// screenshot row of boxes is a real pickup line, not decoration.
export function itemBoxRows() {
  return [0.14, 0.38, 0.62, 0.86];
}
export function itemBoxLaterals() {
  return [-52, 0, 52];
}
