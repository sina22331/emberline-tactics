// Emberline — the vale itself: hand-textured terrain tiles (pinewood, hills,
// river and bridge, ruins, ember shrines and vents), the move/attack range
// overlays that never hide the board, and drifting ambient embers.

import { COLS, ROWS, tileChar } from "./maps-and-terrain.js";
import { BOARD_X, BOARD_Y, BOARD_W, BOARD_H, TILE, PALETTE, rr, tileNoise, shade } from "./canvas-helpers.js";

const GRASS = ["#5d6b3f", "#57663c", "#637243", "#525f38"];
const ASH = ["#6e6257", "#665b50", "#75685b"];

function baseTile(ctx, x, y, ch, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const n = tileNoise(x, y, 1);
  let fill;
  if (ch === "~") fill = "#2e5a74";
  else if (ch === "=") fill = "#2e5a74";
  else if (ch === "h") fill = "#7a6f4a";
  else if (ch === "v") fill = "#4a3a34";
  else if (ch === "#") fill = "#4c4642";
  else if (ch === "r" || ch === "s") fill = "#77694f";
  else fill = (x + y) % 2 === 0 ? GRASS[Math.floor(n * 4)] : shade(GRASS[Math.floor(n * 4)], -7);
  if (ch !== "~" && ch !== "=" && tileNoise(x, y, 7) > 0.82) fill = ASH[Math.floor(n * 3)];
  ctx.fillStyle = fill;
  ctx.fillRect(px, py, TILE, TILE);

  // speckled texture: grass tufts, ash drifts, pebbles
  for (let i = 0; i < 7; i++) {
    const sx = px + 4 + tileNoise(x, y, 10 + i) * (TILE - 8);
    const sy = py + 4 + tileNoise(x, y, 30 + i) * (TILE - 8);
    if (ch === "~" || ch === "=") continue;
    ctx.strokeStyle = tileNoise(x, y, 50 + i) > 0.5 ? "rgba(30,40,20,0.35)" : "rgba(230,220,180,0.16)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 2, sy - 4 - tileNoise(x, y, 60 + i) * 3);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(20,16,10,0.28)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  return { px, py };
}

function pine(ctx, cx, cy, s, dark) {
  ctx.fillStyle = "#4a3626";
  ctx.fillRect(cx - 2 * s, cy + 6 * s, 4 * s, 7 * s);
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.5) * s, top = cy - (16 - i * 8) * s, bot = cy + (8 - i * 7) * s;
    ctx.fillStyle = dark ? shade("#2e4a30", i * 8) : shade("#3a5c3c", i * 9);
    ctx.beginPath();
    ctx.moveTo(cx - w, bot);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w, bot);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,240,200,0.25)";
  ctx.beginPath(); ctx.arc(cx, cy - 17 * s, 1.8 * s, 0, Math.PI * 2); ctx.fill();
}

function drawTerrainFeature(ctx, x, y, ch, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (ch === "f") {
    pine(ctx, px + 18, py + 34, 0.95, true);
    pine(ctx, px + 44, py + 28, 0.8, false);
    pine(ctx, px + 31, py + 48, 1.05, false);
  } else if (ch === "h") {
    ctx.fillStyle = "rgba(60,48,28,0.35)";
    ctx.beginPath(); ctx.ellipse(cx, cy + 12, 27, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8a7c52";
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 25, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#97895c";
    ctx.beginPath(); ctx.ellipse(cx - 3, cy, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(70,58,34,0.6)";
    ctx.lineWidth = 1.6;
    for (const r of [21, 14]) {
      ctx.beginPath(); ctx.ellipse(cx, cy + 3, r, r * 0.62, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }
    // little summit cairn with a lantern
    ctx.fillStyle = "#6b5d43";
    ctx.fillRect(cx - 5, cy - 12, 10, 6);
    ctx.fillRect(cx - 3.5, cy - 17, 7, 5);
    const glow = 0.6 + Math.sin(time / 300 + x) * 0.25;
    ctx.fillStyle = "rgba(255,180,80," + glow + ")";
    ctx.beginPath(); ctx.arc(cx, cy - 21, 3, 0, Math.PI * 2); ctx.fill();
  } else if (ch === "~") {
    ctx.strokeStyle = "rgba(190,225,245,0.5)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 600 + x * 2 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 46, wy + 5, px + 56, wy);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(px, py, TILE, 5);
  } else if (ch === "=") {
    // plank bridge over the river
    ctx.strokeStyle = "rgba(190,225,245,0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 4, py + 8); ctx.lineTo(px + 58, py + 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + 4, py + 55); ctx.lineTo(px + 58, py + 55); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const bx = px + 3 + i * 12;
      ctx.fillStyle = i % 2 ? "#8a6a45" : "#7d5f3d";
      ctx.fillRect(bx, py + 10, 10, TILE - 20);
      ctx.strokeStyle = "rgba(50,36,20,0.7)";
      ctx.strokeRect(bx + 0.5, py + 10.5, 9, TILE - 21);
    }
    ctx.fillStyle = "#5d4630";
    ctx.fillRect(px, py + 8, TILE, 5);
    ctx.fillRect(px, py + TILE - 13, TILE, 5);
  } else if (ch === "r") {
    ctx.fillStyle = "rgba(40,34,24,0.3)";
    ctx.beginPath(); ctx.ellipse(cx, cy + 16, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
    const pillar = (ox, hgt, broken) => {
      ctx.fillStyle = "#a79a80";
      ctx.fillRect(cx + ox - 6, cy + 16 - hgt, 12, hgt);
      ctx.fillStyle = "#8f8271";
      ctx.fillRect(cx + ox - 6, cy + 16 - hgt, 4, hgt);
      ctx.fillStyle = "#bcae94";
      if (broken) {
        ctx.beginPath();
        ctx.moveTo(cx + ox - 6, cy + 16 - hgt);
        ctx.lineTo(cx + ox, cy + 10 - hgt);
        ctx.lineTo(cx + ox + 6, cy + 16 - hgt);
        ctx.closePath(); ctx.fill();
      } else ctx.fillRect(cx + ox - 8, cy + 12 - hgt, 16, 5);
    };
    pillar(-16, 34, false);
    pillar(14, 22, true);
    ctx.fillStyle = "#9c8f76";
    ctx.save();
    ctx.translate(cx + 2, cy + 18); ctx.rotate(0.5);
    ctx.fillRect(-14, -4, 28, 8);
    ctx.restore();
  } else if (ch === "s") {
    ctx.strokeStyle = "#a79a80";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy + 4, 20, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.fillStyle = "#8f8271";
      ctx.fillRect(cx + Math.cos(a) * 20 - 3, cy + 4 + Math.sin(a) * 20 - 5, 6, 10);
    }
    const pulse = 0.75 + Math.sin(time / 350) * 0.25;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 22);
    grad.addColorStop(0, "rgba(255,210,120," + 0.85 * pulse + ")");
    grad.addColorStop(1, "rgba(255,140,50,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd97a";
    ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
    // plus sign: this tile heals
    ctx.fillStyle = "#fff3d0";
    ctx.fillRect(cx - 1.5, cy - 14, 3, 8);
    ctx.fillRect(cx - 4, cy - 11.5, 8, 3);
  } else if (ch === "v") {
    const pulse = 0.7 + Math.sin(time / 280 + x * 3 + y) * 0.3;
    ctx.strokeStyle = "rgba(255,110,40," + pulse + ")";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const a = tileNoise(x, y, 80 + i) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 12);
      ctx.lineTo(cx + Math.cos(a + 0.4) * 26, cy + Math.sin(a + 0.4) * 19);
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 18);
    grad.addColorStop(0, "rgba(255,160,60," + 0.8 * pulse + ")");
    grad.addColorStop(1, "rgba(255,80,30,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2e2420";
    ctx.beginPath(); ctx.ellipse(cx, cy, 8, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (ch === "#") {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(cx, cy + 16, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5d5751";
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 52); ctx.lineTo(px + 18, py + 18);
    ctx.lineTo(px + 36, py + 8); ctx.lineTo(px + 52, py + 26);
    ctx.lineTo(px + 54, py + 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6e675f";
    ctx.beginPath();
    ctx.moveTo(px + 18, py + 18); ctx.lineTo(px + 36, py + 8);
    ctx.lineTo(px + 40, py + 52); ctx.lineTo(px + 24, py + 52);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,120,50,0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + 30, py + 20); ctx.lineTo(px + 36, py + 36); ctx.stroke();
  }
}

export function drawBoard(ctx, map, time) {
  // wooden frame around the vale
  ctx.fillStyle = "#3a2a1a";
  rr(ctx, BOARD_X - 7, BOARD_Y - 7, BOARD_W + 14, BOARD_H + 14, 8);
  ctx.fill();
  ctx.strokeStyle = "#6b5233";
  ctx.lineWidth = 2;
  rr(ctx, BOARD_X - 7, BOARD_Y - 7, BOARD_W + 14, BOARD_H + 14, 8);
  ctx.stroke();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) baseTile(ctx, x, y, tileChar(map, x, y), time);
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainFeature(ctx, x, y, tileChar(map, x, y), time);
  }
}

// Soft blue move tiles with a path preview; attack tiles are outline-only
// so the terrain and units underneath stay readable.
function cornerMarks(ctx, px, py, color, lw, len = 14, inset = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  for (const [ox, oy, dx, dy] of [[inset, inset, 1, 1], [TILE - inset, inset, -1, 1],
                                  [inset, TILE - inset, 1, -1], [TILE - inset, TILE - inset, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(px + ox + dx * len, py + oy);
    ctx.lineTo(px + ox, py + oy);
    ctx.lineTo(px + ox, py + oy + dy * len);
    ctx.stroke();
  }
}

export function drawOverlays(ctx, view, time) {
  // Range mode dims everything out of reach instead of washing the target
  // area: terrain and units in reach stay fully readable.
  if (view.rangeTiles && view.rangeTiles.length) {
    const inReach = new Set(view.rangeTiles.map((t) => t.x + "," + t.y));
    ctx.fillStyle = "rgba(12,9,6,0.30)";
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!inReach.has(x + "," + y)) ctx.fillRect(BOARD_X + x * TILE, BOARD_Y + y * TILE, TILE, TILE);
      }
    }
  }
  if (view.moveTiles) {
    for (const t of view.moveTiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = PALETTE.moveFill;
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 7);
      ctx.fill();
      cornerMarks(ctx, px, py, PALETTE.moveEdge, 2.2, 12);
      ctx.fillStyle = "rgba(220,240,255,0.85)";
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.strokeStyle = "rgba(255,240,190,0.95)";
    ctx.lineWidth = 3.4;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = "round";
    ctx.beginPath();
    view.pathPreview.forEach((p, i) => {
      const cx = BOARD_X + p.x * TILE + TILE / 2, cy = BOARD_Y + p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (view.rangeTiles) {
    const edge = view.rangeKind === "heal" ? PALETTE.healEdge : PALETTE.atkEdge;
    for (const t of view.rangeTiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = view.rangeKind === "heal" ? "rgba(120,230,160,0.045)" : "rgba(255,90,70,0.045)";
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 7);
      ctx.fill();
      cornerMarks(ctx, px, py, edge, 2.6, 12);
    }
  }
  if (view.hover) {
    const px = BOARD_X + view.hover.x * TILE, py = BOARD_Y + view.hover.y * TILE;
    ctx.strokeStyle = "rgba(255,244,200,0.95)";
    ctx.lineWidth = 2.6;
    rr(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 8);
    ctx.stroke();
  }
  if (view.cursor) {
    const px = BOARD_X + view.cursor.x * TILE, py = BOARD_Y + view.cursor.y * TILE;
    const pulse = 0.6 + Math.sin(time / 220) * 0.35;
    ctx.strokeStyle = "rgba(255,217,122," + pulse + ")";
    ctx.lineWidth = 2.2;
    const c = 11;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + dx * c, py + oy);
      ctx.lineTo(px + ox, py + oy);
      ctx.lineTo(px + ox, py + oy + dy * c);
      ctx.stroke();
    }
  }
}

// Ambient embers drifting up across the whole scene.
export function drawEmbers(ctx, embers) {
  for (const e of embers) {
    ctx.fillStyle = "rgba(255," + Math.floor(150 + e.heat * 70) + ",60," + e.alpha + ")";
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }
}
