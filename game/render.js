// Canvas rendering. The cover frame must read in two seconds: track ribbon
// with clear edges, eight coloured karts, the translucent ghost beside you,
// a row of item boxes ahead, and a HUD with position, lap, item and speed.
import { TRACK_WIDTH, circuitPalette, circuitName, pointAt } from "./tracks.js";
import { formatLapTime } from "./ghost.js";

export function drawWorld(ctx, view, state) {
  const pal = circuitPalette(state.circuit);
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.w / 2 - state.cam.x, view.h / 2 - state.cam.y);
  drawGroundTexture(ctx, state);
  drawTrack(ctx, state, pal);
  drawStartLine(ctx, state);
  drawItemBoxes(ctx, state);
  drawHazards(ctx, state);
  for (const kart of state.karts) drawKart(ctx, kart, false);
  if (state.ghostPose) drawGhost(ctx, state.ghostPose);
  ctx.restore();
}

function drawGroundTexture(ctx, state) {
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  const step = 220;
  const x0 = Math.floor((state.cam.x - 900) / step) * step;
  const y0 = Math.floor((state.cam.y - 620) / step) * step;
  for (let x = x0; x < state.cam.x + 900; x += step)
    for (let y = y0; y < state.cam.y + 620; y += step)
      if (((x / step + y / step) & 1) === 0) ctx.fillRect(x, y, step, step);
}

function ribbon(ctx, line, width, style) {
  const s = line.samples;
  ctx.beginPath();
  for (let i = 0; i <= s.length; i++) {
    const p = s[i % s.length];
    const x = p.x - p.ty * width / 2, y = p.y + p.tx * width / 2;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = s.length; i >= 0; i--) {
    const p = s[i % s.length];
    ctx.lineTo(p.x + p.ty * width / 2, p.y - p.tx * width / 2);
  }
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function drawTrack(ctx, state, pal) {
  ribbon(ctx, state.line, TRACK_WIDTH + 26, pal.edge);
  ribbon(ctx, state.line, TRACK_WIDTH, "#3d4148");
  // Centre dashes show the racing direction at thumbnail size.
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  const s = state.line.samples;
  for (let i = 0; i < s.length; i += 18) {
    const p = s[i];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    ctx.fillRect(-14, -3, 28, 6);
    ctx.restore();
  }
  // Red-white kerb ticks on both edges.
  for (let i = 0; i < s.length; i += 12) {
    const p = s[i];
    ctx.fillStyle = (i / 12) % 2 ? "#e63946" : "#ffffff";
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(p.x - p.ty * side * (TRACK_WIDTH / 2 + 7),
                    p.y + p.tx * side * (TRACK_WIDTH / 2 + 7));
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(-16, -6, 32, 12);
      ctx.restore();
    }
  }
}

function drawStartLine(ctx, state) {
  const p = pointAt(state.line, 0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 ? "#111111" : "#ffffff";
      ctx.fillRect(-16 + r * 8, -TRACK_WIDTH / 2 + c * (TRACK_WIDTH / 8),
                   8, TRACK_WIDTH / 8);
    }
  ctx.restore();
}

function drawItemBoxes(ctx, state) {
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(state.now * 3 + box.phase) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(state.now * 1.4 + box.phase);
    ctx.fillStyle = "#ffd60a";
    ctx.strokeStyle = "#7a4d00";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-17, -17, 34, 34, 7);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#7a4d00";
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 1);
    ctx.restore();
  }
}

function drawHazards(ctx, state) {
  for (const hz of state.hazards) {
    ctx.save();
    ctx.translate(hz.x, hz.y);
    if (hz.kind === "oil") {
      ctx.fillStyle = "rgba(20,22,30,0.85)";
      ctx.beginPath(); ctx.ellipse(0, 0, 30, 18, hz.angle, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(140,180,255,0.5)";
      ctx.beginPath(); ctx.ellipse(-8, -4, 12, 5, hz.angle, 0, 7); ctx.fill();
    } else if (hz.kind === "mine") {
      ctx.fillStyle = "#6a4c93";
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffd60a";
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
    } else if (hz.kind === "disc") {
      ctx.rotate(hz.angle + state.now * 14);
      ctx.fillStyle = "#e63946";
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-13, -3, 26, 6);
    } else if (hz.kind === "smoke") {
      ctx.fillStyle = "rgba(200,205,212,0.55)";
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(Math.cos(i * 1.7) * 22, Math.sin(i * 1.7) * 14, 26, 0, 7);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawKart(ctx, kart, ghost) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  if (ghost) ctx.globalAlpha = 0.45;
  if (kart.drift) {
    ctx.strokeStyle = "rgba(30,30,30,0.5)";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-16, -14); ctx.lineTo(-52, -14 - kart.drift * 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-16, 14); ctx.lineTo(-52, 14 - kart.drift * 16); ctx.stroke();
  }
  if (kart.boost > 0) {
    ctx.fillStyle = "#ff9e2c";
    ctx.beginPath();
    ctx.moveTo(-24, -9); ctx.lineTo(-58 - Math.random() * 14, 0); ctx.lineTo(-24, 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe45e";
    ctx.beginPath();
    ctx.moveTo(-24, -5); ctx.lineTo(-42, 0); ctx.lineTo(-24, 5);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#1b1e24";
  for (const [wx, wy] of [[14, -17], [14, 17], [-15, -17], [-15, 17]]) {
    ctx.beginPath(); ctx.roundRect(wx - 8, wy - 5, 16, 10, 3); ctx.fill();
  }
  ctx.fillStyle = kart.color;
  ctx.strokeStyle = ghost ? "#ffffff" : "rgba(0,0,0,0.45)";
  ctx.lineWidth = ghost ? 2.5 : 2;
  if (ghost) ctx.setLineDash([6, 4]);
  ctx.beginPath(); ctx.roundRect(-24, -15, 48, 30, 9); ctx.fill(); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath(); ctx.roundRect(6, -11, 15, 22, 5); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-4, 0, 9, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(-4, 0, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = "#1b1e24";
  ctx.fillRect(-26, -17, 6, 34);
  if (kart.shield > 0) {
    ctx.strokeStyle = "rgba(76,201,240,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.stroke();
  }
  ctx.restore();
  // Name plate keeps every rival identifiable in the screenshot.
  ctx.save();
  ctx.translate(kart.x, kart.y - 34);
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  const label = ghost ? "YOUR GHOST" : kart.name;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = ghost ? "rgba(240,240,255,0.85)" : "rgba(10,12,16,0.72)";
  ctx.beginPath(); ctx.roundRect(-w / 2, -13, w, 22, 6); ctx.fill();
  ctx.fillStyle = ghost ? "#33335e" : "#ffffff";
  ctx.fillText(label, 0, 3);
  ctx.restore();
}

function drawGhost(ctx, pose) {
  drawKart(ctx, { x: pose.x, y: pose.y, angle: pose.angle,
                  color: "#cfd8ff", drift: 0, boost: 0, shield: 0,
                  name: "YOUR GHOST" }, true);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(10,13,18,0.78)";
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

export function drawHud(ctx, view, state) {
  const player = state.karts[0];
  ctx.textBaseline = "middle";
  panel(ctx, 18, 16, 300, 92);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("POS " + state.position + "/9", 36, 48);
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText("LAP " + Math.min(player.lap, 3) + "/3", 36, 88);
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillStyle = "#ffd60a";
  ctx.fillText(circuitName(state.circuit), 190, 88);

  panel(ctx, view.w - 318, 16, 300, 92);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.fillText("ITEM  " + (player.item ? player.item.name : "—"), view.w - 298, 46);
  if (player.item) {
    ctx.fillStyle = player.item.color;
    ctx.beginPath(); ctx.roundRect(view.w - 298, 64, 46, 34, 8); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(player.item.glyph, view.w - 275, 82);
    ctx.textAlign = "left";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText("SPACE to fire" + (player.itemUses > 1 ? "  x" + player.itemUses : ""),
                 view.w - 240, 82);
  } else {
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillStyle = "#cfd8dc";
    ctx.fillText("drive through a ? box", view.w - 298, 82);
  }

  panel(ctx, 18, view.h - 96, 330, 80);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.fillText(Math.round(Math.abs(player.speed) * 0.36) + " km/h", 36, view.h - 68);
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillStyle = "#cfd8ff";
  const gap = state.ghostGap;
  ctx.fillText("GHOST " + (gap === null ? "pace lap" :
    (gap >= 0 ? "+" : "") + gap.toFixed(1) + "s") +
    "   BEST " + formatLapTime(state.ghost.bestTime), 36, view.h - 34);

  drawMinimap(ctx, view, state);
  if (state.banner) {
    ctx.font = "bold 54px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(10,13,18,0.85)";
    ctx.strokeText(state.banner, view.w / 2, 150);
    ctx.fillStyle = "#ffd60a";
    ctx.fillText(state.banner, view.w / 2, 150);
    ctx.textAlign = "left";
  }
}

function drawMinimap(ctx, view, state) {
  const w = 230, h = 190, x = view.w - w - 18, y = view.h - h - 16;
  panel(ctx, x, y, w, h);
  const s = state.line.samples;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of s) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const scale = Math.min((w - 24) / (maxX - minX), (h - 24) / (maxY - minY));
  const px = (p) => x + 12 + (p.x - minX) * scale;
  const py = (p) => y + 12 + (p.y - minY) * scale;
  ctx.strokeStyle = "#e8edf2";
  ctx.lineWidth = 5;
  ctx.beginPath();
  s.forEach((p, i) => i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p)));
  ctx.closePath(); ctx.stroke();
  for (const kart of state.karts) {
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(px(kart), py(kart), kart.isPlayer ? 6 : 4.5, 0, 7); ctx.fill();
    if (kart.isPlayer) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke(); }
  }
  if (state.ghostPose) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(px(state.ghostPose), py(state.ghostPose), 5, 0, 7); ctx.fill();
  }
}

export function drawCircuitSelect(ctx, view, state) {
  ctx.fillStyle = "#20312b";
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd60a";
  ctx.font = "bold 58px system-ui, sans-serif";
  ctx.fillText("OUTRUN YOUR OWN GHOST", view.w / 2, 84);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 27px system-ui, sans-serif";
  ctx.fillText("7 circuits  ·  8 karts + your last lap  ·  3 laps  ·  12 items",
               view.w / 2, 128);
  ctx.font = "500 21px system-ui, sans-serif";
  ctx.fillStyle = "#cfd8dc";
  ctx.fillText("The ninth rival is your own best lap, replayed translucent. Pass it for an item. Clip it and you scrub speed.",
               view.w / 2, 164);
  for (let i = 0; i < 7; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 70 + col * 295, y = 205 + row * 215;
    panel(ctx, x, y, 268, 188);
    const pal = circuitPalette(i);
    ctx.fillStyle = pal.ground;
    ctx.beginPath(); ctx.roundRect(x + 10, y + 10, 248, 118, 9); ctx.fill();
    const line = state.previewLines[i];
    const s = line.samples;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const p of s) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const scale = Math.min(228 / (maxX - minX), 100 / (maxY - minY));
    ctx.strokeStyle = "#f4f6f8";
    ctx.lineWidth = 9;
    ctx.beginPath();
    s.forEach((p, j) => {
      const cx = x + 20 + (p.x - minX) * scale;
      const cy = y + 19 + (p.y - minY) * scale;
      if (j === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 23px system-ui, sans-serif";
    ctx.fillText((i + 1) + ". " + circuitName(i), x + 134, y + 156);
  }
  ctx.fillStyle = "#ffd60a";
  ctx.font = "bold 24px system-ui, sans-serif";
  ctx.fillText("Click a circuit or press 1-7  ·  Arrows/WASD drive  ·  Shift drift  ·  Space item",
               view.w / 2, view.h - 34);
  ctx.textAlign = "left";
}

export function drawResults(ctx, view, state) {
  ctx.fillStyle = "rgba(8,10,14,0.72)";
  ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 320, 90, 640, 520);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd60a";
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText(state.position === 1 ? "YOU BEAT YOURSELF" : "FINISH  P" + state.position + "/9",
               view.w / 2, 152);
  ctx.font = "600 24px system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  state.results.forEach((r, i) => {
    ctx.fillStyle = r.isPlayer ? "#ffd60a" : r.ghost ? "#cfd8ff" : "#ffffff";
    ctx.fillText((i + 1) + ".  " + r.name + "   " + formatLapTime(r.time),
                 view.w / 2, 215 + i * 40);
  });
  ctx.fillStyle = "#cfd8dc";
  ctx.font = "500 21px system-ui, sans-serif";
  ctx.fillText("Enter: race again   ·   Esc: circuits", view.w / 2, 580);
  ctx.textAlign = "left";
}
