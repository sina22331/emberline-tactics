// Emberline — shared canvas drawing helpers and the fixed 1280x720 layout.
// Board in the middle, warband card on the left, preview card on the right,
// turn order along the top: the board itself is never covered by panels.

export const W = 1280;
export const H = 720;
export const TILE = 62;
export const BOARD_X = 256;
export const BOARD_Y = 108;
export const BOARD_W = TILE * 12;
export const BOARD_H = TILE * 9;
export const LEFT_X = 8, LEFT_W = 240;
export const RIGHT_X = 1008, RIGHT_W = 264;

export const PALETTE = {
  ink: "#f3e9d2", dim: "#c9b896", faint: "#9a8668",
  panel: "rgba(38,29,20,0.92)", panelEdge: "#6b5233",
  gold: "#e8c15a", ember: "#ff9a3c", blood: "#e04f3a",
  hero: "#ffd97a", foe: "#ff7a5c",
  moveFill: "rgba(110,170,255,0.07)", moveEdge: "rgba(160,205,255,0.85)",
  atkEdge: "rgba(255,90,70,0.95)", healEdge: "rgba(120,230,160,0.95)",
};

export function tileCenter(x, y) {
  return { cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 };
}
export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= 12 || y >= 9) return null;
  return { x, y };
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = PALETTE.panel) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 10);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // corner rivets, like a riveted lantern frame
  ctx.fillStyle = "#8a6d42";
  for (const [cx, cy] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

export function text(ctx, str, x, y, size, color = PALETTE.ink, align = "left", weight = "", font = "Georgia, serif") {
  ctx.font = (weight ? weight + " " : "") + size + "px " + font;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function wrapText(ctx, str, x, y, maxWidth, size, color = PALETTE.dim, lineHeight = null) {
  ctx.font = size + "px Georgia, serif";
  const words = String(str).split(" ");
  let line = "", yy = y;
  const lh = lineHeight || size * 1.35;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, yy, size, color);
      line = word; yy += lh;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lh;
}

// Deterministic per-tile speckle so terrain texture never shimmers.
export function tileNoise(x, y, n) {
  let s = (x * 374761393 + y * 668265263 + n * 974634211) >>> 0;
  s = (s ^ (s >> 13)) >>> 0;
  s = (s * 1274126177) >>> 0;
  return ((s ^ (s >> 16)) >>> 0) / 4294967295;
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return "rgb(" + r + "," + g + "," + b + ")";
}
