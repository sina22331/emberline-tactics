// Emberline — unit portraits on the board. Every class and wraith has its
// own silhouette (tower shield, longbow, ember staff, hood and dagger,
// banner standard; claws, cinder sac, slag maul, grave knife, cantor's
// antlered hood) so the fight reads at a glance. Team rings, HP bars,
// status pips and enemy intent icons ride along.

import { BOARD_X, BOARD_Y, TILE, PALETTE, rr, shade, text } from "./canvas-helpers.js";

export function unitPixel(unit) {
  return {
    cx: BOARD_X + unit.px * TILE + TILE / 2,
    cy: BOARD_Y + unit.py * TILE + TILE / 2,
  };
}

function cloakBody(ctx, cx, cy, s, unit, shape = {}) {
  const w = shape.w || 1, h = shape.h || 1;
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 21 * s, 17 * s * w, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  // cloak: a bell shape, darker at the hem; width/height carry the class
  const grad = ctx.createLinearGradient(cx, cy - 16 * s, cx, cy + 22 * s);
  grad.addColorStop(0, shade(unit.cloak, 22));
  grad.addColorStop(1, shade(unit.cloak, -26));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 7 * s * w, cy - 13 * s * h);
  ctx.quadraticCurveTo(cx - 16 * s * w, cy + 6 * s, cx - 15 * s * w, cy + 21 * s);
  ctx.quadraticCurveTo(cx, cy + 25 * s, cx + 15 * s * w, cy + 21 * s);
  ctx.quadraticCurveTo(cx + 16 * s * w, cy + 6 * s, cx + 7 * s * w, cy - 13 * s * h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // trim sash
  ctx.strokeStyle = unit.trim;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 9 * s * w, cy + 2 * s);
  ctx.quadraticCurveTo(cx, cy + 7 * s, cx + 9 * s * w, cy + 2 * s);
  ctx.stroke();
}

function head(ctx, cx, cy, s, unit, hoodColor, opts = {}) {
  const dy = (opts.dy || 0) * s, r = 7 * s * (opts.r || 1);
  if (hoodColor) {
    const peak = (opts.peak || 26) * s, hw = 9 * s * (opts.hoodW || 1);
    ctx.fillStyle = hoodColor;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy - 8 * s + dy);
    ctx.quadraticCurveTo(cx - hw * 0.4, cy - peak + dy, cx + (opts.peakLean || 0) * s, cy - peak - 3 * s + dy);
    ctx.quadraticCurveTo(cx + hw * 0.5, cy - peak + dy, cx + hw, cy - 8 * s + dy);
    ctx.quadraticCurveTo(cx, cy - 2 * s + dy, cx - hw, cy - 8 * s + dy);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.fillStyle = unit.skin;
  ctx.beginPath(); ctx.arc(cx, cy - 14 * s + dy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  // eyes: wraith eyes glow in their accent colour, big enough to read
  const foe = unit.team === "foe";
  ctx.save();
  if (foe) { ctx.shadowColor = opts.eye || "#ff5a3c"; ctx.shadowBlur = 5 * s; }
  ctx.fillStyle = foe ? (opts.eye || "#ff5a3c") : "#2b2118";
  const er = (foe ? 1.7 : 1.15) * s, ex = 2.7 * s * (opts.r || 1);
  ctx.beginPath(); ctx.arc(cx - ex, cy - 14 * s + dy, er, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + ex, cy - 14 * s + dy, er, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function lantern(ctx, cx, cy, s, time) {
  const glow = 0.65 + Math.sin(time / 260 + cx) * 0.2;
  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 17 * s);
  grad.addColorStop(0, "rgba(255,205,110," + 0.55 * glow + ")");
  grad.addColorStop(1, "rgba(255,150,50,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, 17 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#3a2c1c";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(cx - 3.4 * s, cy - 4.6 * s, 6.8 * s, 9.2 * s);
  ctx.fillStyle = "#ffd97a";
  ctx.fillRect(cx - 2.2 * s, cy - 3.2 * s, 4.4 * s, 6.4 * s);
  ctx.beginPath(); ctx.moveTo(cx, cy - 4.6 * s); ctx.lineTo(cx, cy - 8 * s); ctx.stroke();
}

const DRAWERS = {
  warden(ctx, cx, cy, s, unit, time) {
    cloakBody(ctx, cx, cy, s, unit, { w: 1.18, h: 1.02 });
    head(ctx, cx, cy, s, unit, null);
    // helm crest
    ctx.fillStyle = "#c8ccd4";
    ctx.beginPath(); ctx.arc(cx, cy - 16 * s, 7.4 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = unit.trim;
    ctx.fillRect(cx - 1.6 * s, cy - 27 * s, 3.2 * s, 7 * s);
    // tower shield, front and centre
    const sx = cx + 11 * s, sy = cy - 2 * s;
    ctx.fillStyle = "#54677f";
    rr(ctx, sx - 10 * s, sy - 16 * s, 20 * s, 37 * s, 5 * s); ctx.fill();
    ctx.strokeStyle = unit.trim; ctx.lineWidth = 2.4 * s;
    rr(ctx, sx - 10 * s, sy - 16 * s, 20 * s, 37 * s, 5 * s); ctx.stroke();
    ctx.fillStyle = unit.trim;
    ctx.beginPath(); ctx.arc(sx, sy, 3.4 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(sx - 1.4 * s, sy - 14 * s, 2.8 * s, 30 * s);
    lantern(ctx, cx - 15 * s, cy + 2 * s, s, time);
  },
  archer(ctx, cx, cy, s, unit) {
    cloakBody(ctx, cx, cy, s, unit, { w: 0.84, h: 1.08 });
    head(ctx, cx, cy, s, unit, shade(unit.cloak, -18), { peak: 30 });
    // longbow held tall
    ctx.strokeStyle = "#8a653c";
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(cx + 12 * s, cy - 4 * s, 23 * s, -Math.PI * 0.62, Math.PI * 0.62);
    ctx.stroke();
    ctx.strokeStyle = "rgba(240,235,220,0.85)";
    ctx.lineWidth = 1.1;
    const topX = cx + 12 * s + Math.cos(-Math.PI * 0.62) * 23 * s;
    const topY = cy - 4 * s + Math.sin(-Math.PI * 0.62) * 23 * s;
    const botY = cy - 4 * s + Math.sin(Math.PI * 0.62) * 23 * s;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(topX, botY); ctx.stroke();
    // nocked arrow, drawn back toward the bow hand
    ctx.strokeStyle = "#e8e2d2"; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(cx + 2 * s, cy - 6 * s); ctx.lineTo(cx + 27 * s, cy - 6 * s); ctx.stroke();
    ctx.fillStyle = "#d7dce6";
    ctx.beginPath();
    ctx.moveTo(cx + 27 * s, cy - 9 * s); ctx.lineTo(cx + 33 * s, cy - 6 * s); ctx.lineTo(cx + 27 * s, cy - 3 * s);
    ctx.closePath(); ctx.fill();
    // quiver
    ctx.fillStyle = "#6b4a2e";
    ctx.save(); ctx.translate(cx - 11 * s, cy - 2 * s); ctx.rotate(0.4);
    ctx.fillRect(-3 * s, -8 * s, 6 * s, 15 * s); ctx.restore();
    ctx.strokeStyle = "#d8e6c3"; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 14 * s + i * 3 * s, cy - 12 * s);
      ctx.lineTo(cx - 15 * s + i * 3 * s, cy - 17 * s);
      ctx.stroke();
    }
  },
  pyre(ctx, cx, cy, s, unit, time) {
    cloakBody(ctx, cx, cy, s, unit, { w: 0.9, h: 1.12 });
    head(ctx, cx, cy, s, unit, null);
    // tall pointed hat
    ctx.fillStyle = shade(unit.cloak, -14);
    ctx.beginPath();
    ctx.moveTo(cx - 10 * s, cy - 18 * s);
    ctx.quadraticCurveTo(cx - 2 * s, cy - 40 * s, cx + 8 * s, cy - 45 * s);
    ctx.quadraticCurveTo(cx + 8 * s, cy - 26 * s, cx + 10 * s, cy - 18 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = unit.trim;
    ctx.beginPath(); ctx.ellipse(cx, cy - 18 * s, 11 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill();
    // ember staff
    ctx.strokeStyle = "#5d4030"; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(cx + 14 * s, cy + 18 * s); ctx.lineTo(cx + 16 * s, cy - 22 * s); ctx.stroke();
    const pulse = 0.8 + Math.sin(time / 200 + cx) * 0.2;
    const grad = ctx.createRadialGradient(cx + 16 * s, cy - 26 * s, 1, cx + 16 * s, cy - 26 * s, 15 * s);
    grad.addColorStop(0, "rgba(255,190,90," + 0.8 * pulse + ")");
    grad.addColorStop(1, "rgba(255,100,40,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx + 16 * s, cy - 26 * s, 15 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffb347";
    ctx.beginPath(); ctx.arc(cx + 16 * s, cy - 26 * s, 5.6 * s, 0, Math.PI * 2); ctx.fill();
    lantern(ctx, cx - 15 * s, cy + 4 * s, s * 0.85, time);
  },
  scout(ctx, cx, cy, s, unit) {
    cloakBody(ctx, cx, cy, s, unit, { w: 0.76, h: 1.05 });
    head(ctx, cx, cy, s, unit, shade(unit.cloak, -22), { peak: 33, peakLean: -3, hoodW: 0.85 });
    // scarf tail
    ctx.strokeStyle = unit.trim; ctx.lineWidth = 3.4 * s; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 6 * s, cy - 8 * s);
    ctx.quadraticCurveTo(cx - 17 * s, cy - 4 * s, cx - 19 * s, cy + 6 * s);
    ctx.stroke();
    // dagger, point down
    ctx.fillStyle = "#e6ebf4";
    ctx.beginPath();
    ctx.moveTo(cx + 12 * s, cy - 4 * s);
    ctx.lineTo(cx + 18 * s, cy - 4 * s);
    ctx.lineTo(cx + 15 * s, cy + 16 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(20,16,30,0.6)"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = "#4a3626";
    ctx.fillRect(cx + 12.6 * s, cy - 7 * s, 4.8 * s, 5 * s);
  },
  cleric(ctx, cx, cy, s, unit, time) {
    cloakBody(ctx, cx, cy, s, unit, { w: 1.06, h: 1.05 });
    head(ctx, cx, cy, s, unit, null);
    // circlet
    ctx.strokeStyle = unit.trim; ctx.lineWidth = 2.2 * s;
    ctx.beginPath(); ctx.arc(cx, cy - 16 * s, 7 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    // banner standard
    ctx.strokeStyle = "#6b5233"; ctx.lineWidth = 2.8 * s;
    ctx.beginPath(); ctx.moveTo(cx + 14 * s, cy + 20 * s); ctx.lineTo(cx + 14 * s, cy - 40 * s); ctx.stroke();
    ctx.fillStyle = "#b8442f";
    ctx.beginPath();
    ctx.moveTo(cx + 14 * s, cy - 40 * s);
    ctx.quadraticCurveTo(cx + 30 * s, cy - 36 * s, cx + 29 * s, cy - 24 * s);
    ctx.quadraticCurveTo(cx + 22 * s, cy - 29 * s, cx + 14 * s, cy - 27 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7d2c1e"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = "#ffd97a";
    ctx.beginPath(); ctx.arc(cx + 21 * s, cy - 32 * s, 3.2 * s, 0, Math.PI * 2); ctx.fill();
    lantern(ctx, cx - 15 * s, cy, s, time);
  },
  husk(ctx, cx, cy, s, unit) {
    cloakBody(ctx, cx, cy, s, unit, { w: 1.32, h: 0.74 });
    head(ctx, cx, cy, s, unit, shade(unit.cloak, -16), { dy: 5, peak: 19, hoodW: 1.25, eye: "#ffb347" });
    // raking claws
    ctx.strokeStyle = "#cfc8bc"; ctx.lineWidth = 2 * s; ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      // hunched arms reaching down-forward
      ctx.strokeStyle = shade(unit.cloak, -6); ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(cx + side * 14 * s, cy - 2 * s);
      ctx.quadraticCurveTo(cx + side * 21 * s, cy + 6 * s, cx + side * 20 * s, cy + 13 * s);
      ctx.stroke();
      ctx.strokeStyle = "#e8e0d0"; ctx.lineWidth = 2.4 * s;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 20 * s, cy + 12 * s + i * 2 * s);
        ctx.lineTo(cx + side * 26 * s, cy + 17 * s + i * 2.6 * s);
        ctx.stroke();
      }
    }
    // ash cracks glowing faintly
    ctx.strokeStyle = "rgba(255,120,60,0.65)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx - 4 * s, cy - 4 * s); ctx.lineTo(cx, cy + 4 * s); ctx.lineTo(cx - 3 * s, cy + 12 * s); ctx.stroke();
  },
  spitter(ctx, cx, cy, s, unit, time) {
    cloakBody(ctx, cx, cy, s, unit, { w: 1.12, h: 0.88 });
    head(ctx, cx, cy, s, unit, null, { dy: 2, r: 1.22, eye: "#ffb347" });
    // swollen cinder sac on its back
    const pulse = 1 + Math.sin(time / 300 + cx) * 0.06;
    ctx.fillStyle = "#8c4a2e";
    ctx.beginPath(); ctx.arc(cx - 14 * s, cy - 8 * s, 11 * s * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff8c42";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(cx - 15 * s + (i % 2) * 6 * s, cy - 12 * s + Math.floor(i / 2) * 7 * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    // gaping maw: the spitter reads by its mouth
    ctx.fillStyle = "#2a140c";
    ctx.beginPath(); ctx.ellipse(cx, cy - 7 * s, 5.6 * s, 4.6 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#5d3423"; ctx.lineWidth = 1.8 * s; ctx.stroke();
    ctx.fillStyle = "#ff8c42";
    ctx.beginPath(); ctx.ellipse(cx, cy - 6 * s, 3 * s, 2.2 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8e0d0";
    for (const tx of [-4, -1.4, 1.4, 4]) {
      ctx.beginPath();
      ctx.moveTo(cx + (tx - 1) * s, cy - 11 * s);
      ctx.lineTo(cx + (tx + 1) * s, cy - 11 * s);
      ctx.lineTo(cx + tx * s, cy - 8 * s);
      ctx.closePath(); ctx.fill();
    }
  },
  brute(ctx, cx, cy, s, unit) {
    s *= 1.24;
    cloakBody(ctx, cx, cy, s, unit, { w: 1.38, h: 0.96 });
    head(ctx, cx, cy, s, unit, null, { dy: 3, r: 0.92, eye: "#ff3b26" });
    // slag pauldrons
    ctx.fillStyle = "#57504c";
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.arc(cx + side * 16 * s, cy - 9 * s, 9.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,110,50,0.7)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cx + side * 9 * s, cy - 13 * s); ctx.lineTo(cx + side * 15 * s, cy - 6 * s); ctx.stroke();
    }
    // horns
    ctx.strokeStyle = "#e8e0d0"; ctx.lineWidth = 3.6 * s; ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 5 * s, cy - 17 * s);
      ctx.quadraticCurveTo(cx + side * 15 * s, cy - 24 * s, cx + side * 17 * s, cy - 12 * s);
      ctx.stroke();
    }
    // slag maul
    ctx.strokeStyle = "#4a3626"; ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.moveTo(cx + 15 * s, cy + 14 * s); ctx.lineTo(cx + 19 * s, cy - 14 * s); ctx.stroke();
    ctx.fillStyle = "#5d5751";
    rr(ctx, cx + 12 * s, cy - 24 * s, 15 * s, 13 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = "rgba(255,110,50,0.8)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(cx + 15 * s, cy - 21 * s); ctx.lineTo(cx + 22 * s, cy - 14 * s); ctx.stroke();
  },
  shade(ctx, cx, cy, s, unit) {
    ctx.globalAlpha = 0.94;
    cloakBody(ctx, cx, cy, s, unit, { w: 0.66, h: 1.28 });
    head(ctx, cx, cy, s, unit, shade(unit.cloak, -10), { dy: -3, peak: 40, hoodW: 0.78, eye: "#b49aff" });
    // tattered veil wisps
    ctx.strokeStyle = "rgba(160,145,220,0.75)"; ctx.lineWidth = 2.2 * s; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 10 * s + i * 9 * s, cy + 18 * s);
      ctx.quadraticCurveTo(cx - 13 * s + i * 10 * s, cy + 26 * s, cx - 8 * s + i * 8 * s, cy + 30 * s);
      ctx.stroke();
    }
    // grave knife, reversed grip
    ctx.fillStyle = "#ddd6f4";
    ctx.beginPath();
    ctx.moveTo(cx + 10 * s, cy + 6 * s);
    ctx.lineTo(cx + 22 * s, cy - 10 * s);
    ctx.lineTo(cx + 15 * s, cy + 8 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(30,24,50,0.7)"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.globalAlpha = 1;
  },
  cantor(ctx, cx, cy, s, unit, time) {
    s *= 1.2;
    cloakBody(ctx, cx, cy, s, unit, { w: 0.92, h: 1.22 });
    head(ctx, cx, cy, s, unit, shade(unit.cloak, -8), { dy: -2, peak: 34, eye: "#ff3b26" });
    // antler crown
    ctx.strokeStyle = "#d8cfc0"; ctx.lineWidth = 2.4 * s; ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 5 * s, cy - 20 * s);
      ctx.quadraticCurveTo(cx + side * 12 * s, cy - 30 * s, cx + side * 11 * s, cy - 38 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + side * 9 * s, cy - 27 * s);
      ctx.lineTo(cx + side * 15 * s, cy - 31 * s);
      ctx.stroke();
    }
    // hymn rings
    const ring = (time / 900 + cx) % 1;
    ctx.strokeStyle = "rgba(224,79,58," + (0.5 * (1 - ring)) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy - 10 * s, (12 + ring * 22) * s, 0, Math.PI * 2); ctx.stroke();
    // ash staff with a dead lantern
    ctx.strokeStyle = "#3a3230"; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(cx + 15 * s, cy + 18 * s); ctx.lineTo(cx + 17 * s, cy - 24 * s); ctx.stroke();
    ctx.strokeStyle = "#8d857c"; ctx.lineWidth = 1.6;
    ctx.strokeRect(cx + 13.6 * s, cy - 32 * s, 6.8 * s, 8.4 * s);
    ctx.fillStyle = "rgba(224,79,58,0.85)";
    ctx.fillRect(cx + 15.4 * s, cy - 30 * s, 3.2 * s, 4.8 * s);
  },
};

const STATUS_STYLE = {
  marked: { color: "#ff5a3c", glyph: "◎" },
  oiled: { color: "#e8c15a", glyph: "◆" },
  blessed: { color: "#ffe9a8", glyph: "✦" },
  blinded: { color: "#b8c4d8", glyph: "◐" },
  pinned: { color: "#9ad8ff", glyph: "▼" },
  burning: { color: "#ff8c42", glyph: "▲" },
  guarding: { color: "#9ad8ff", glyph: "⬢" },
};

export function drawUnit(ctx, unit, time, opts = {}) {
  if (unit.hp <= 0 && !opts.ghost) return;
  const { cx, cy } = unitPixel(unit);
  const bob = Math.sin(time / 480 + unit.uid * 1.7) * 1.4;
  const lunge = unit.lunge || 0;
  const lx = (unit.lungeDx || 0) * lunge * 14;
  const ly = (unit.lungeDy || 0) * lunge * 14;
  const s = 1.18;

  // team ring under the unit
  ctx.strokeStyle = unit.team === "hero" ? "rgba(255,217,122,0.9)" : "rgba(255,110,80,0.85)";
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 22, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  if (opts.selected) {
    const pulse = 0.65 + Math.sin(time / 200) * 0.35;
    ctx.strokeStyle = "rgba(255,244,200," + pulse + ")";
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, cy + 24, 27, 9.5, 0, 0, Math.PI * 2); ctx.stroke();
    // bouncing marker
    ctx.fillStyle = "#fff3d0";
    const my = cy - 62 + Math.sin(time / 240) * 3;
    ctx.beginPath();
    ctx.moveTo(cx - 7, my); ctx.lineTo(cx + 7, my); ctx.lineTo(cx, my + 9);
    ctx.closePath(); ctx.fill();
  }
  if (opts.targetable) {
    const pulse = 0.6 + Math.sin(time / 180) * 0.4;
    ctx.strokeStyle = "rgba(255,80,60," + pulse + ")";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 30, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.save();
  if (unit.team === "hero" && unit.acted && !opts.selected) ctx.globalAlpha = 0.55;
  if (unit.flash > 0) ctx.filter = "brightness(" + (1 + unit.flash * 1.6) + ")";
  DRAWERS[unit.cls](ctx, cx + lx, cy + bob + ly, s, unit, time);
  ctx.restore();

  // HP bar
  const bw = 48, bx = cx - bw / 2, by = cy - 54;
  ctx.fillStyle = "rgba(10,8,6,0.72)";
  rr(ctx, bx - 1.5, by - 1.5, bw + 3, 9, 3); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.team === "hero"
    ? (frac > 0.5 ? "#8fd45e" : frac > 0.25 ? "#e8c15a" : "#e04f3a")
    : (frac > 0.5 ? "#e0684a" : "#b83a28");
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 6, 2.5); ctx.fill(); }
  text(ctx, unit.hp + "", cx, by - 3, 11, "#fff3d0", "center", "bold");

  // status pips
  const active = unit.statuses.filter((st) => st.turns > 0);
  active.forEach((st, i) => {
    const style = STATUS_STYLE[st.id];
    if (!style) return;
    const sx = cx - (active.length - 1) * 8 + i * 16;
    ctx.fillStyle = "rgba(10,8,6,0.75)";
    ctx.beginPath(); ctx.arc(sx, by + 15, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = style.color; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(sx, by + 15, 7, 0, Math.PI * 2); ctx.stroke();
    text(ctx, style.glyph, sx, by + 19, 10, style.color, "center", "bold");
  });

}

// A compact portrait for the turn-order bar and roster cards.
export function drawPortrait(ctx, unitLike, cx, cy, r, time) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  grad.addColorStop(0, shade(unitLike.cloak, 30));
  grad.addColorStop(1, shade(unitLike.cloak, -30));
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const fake = { ...unitLike, px: 0, py: 0, lunge: 0, flash: 0, statuses: [], hp: 1, maxHp: 1, acted: false };
  const scale = r / 33;
  DRAWERS[unitLike.cls](ctx, cx, cy + r * 0.55, scale, fake, time || 0);
  ctx.restore();
  ctx.strokeStyle = unitLike.team === "foe" ? "rgba(255,110,80,0.9)" : "rgba(255,217,122,0.95)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
}

export { PALETTE };
