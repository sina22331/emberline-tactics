// Emberline — every panel and screen around the board: title bar with the
// quantified depth line, turn-order portraits, the selected hero's card and
// ability buttons, the damage-preview card that itemises its modifiers,
// the campaign map with roster cards, and the victory / defeat / help cards.

import { ABILITIES, CLASSES, ENEMIES } from "./classes-and-enemies.js";
import { CAMPAIGN, terrainAt } from "./maps-and-terrain.js";
import { heroStats, gearOf, xpForLevel } from "./campaign-and-roster.js";
import {
  W, H, BOARD_X, BOARD_Y, BOARD_W, LEFT_X, LEFT_W, RIGHT_X, RIGHT_W,
  PALETTE, panel, rr, text, wrapText, shade,
} from "./canvas-helpers.js";
import { drawPortrait } from "./render-units.js";

export function button(G, ctx, id, x, y, w, h, label, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const disabled = !!opts.disabled;
  ctx.save();
  if (opts.primary) {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, hover && !disabled ? "#f0b84e" : "#d99a35");
    grad.addColorStop(1, hover && !disabled ? "#c07f24" : "#a86c1c");
    ctx.fillStyle = disabled ? "#5a4a33" : grad;
  } else {
    ctx.fillStyle = disabled ? "rgba(52,42,30,0.85)" : hover ? "rgba(96,72,44,0.95)" : "rgba(64,50,34,0.92)";
  }
  rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = opts.active ? PALETTE.gold : "rgba(160,128,84,0.85)";
  ctx.lineWidth = opts.active ? 2.6 : 1.4;
  rr(ctx, x, y, w, h, 8); ctx.stroke();
  ctx.restore();
  text(ctx, label, x + w / 2, y + h / 2 + (opts.size || 15) * 0.36, opts.size || 15,
    disabled ? "#8a7a5f" : opts.primary ? "#2b1d0c" : PALETTE.ink, "center", "bold");
  if (!disabled) G.buttons.push({ id, x, y, w, h, data: opts.data });
  return hover;
}

export function drawBackdrop(ctx, time) {
  const grad = ctx.createRadialGradient(W / 2, H * 0.42, 120, W / 2, H / 2, 900);
  grad.addColorStop(0, "#33281c");
  grad.addColorStop(0.55, "#241b12");
  grad.addColorStop(1, "#140f0a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // distant vale silhouettes
  ctx.fillStyle = "rgba(20,15,10,0.55)";
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 80) {
    ctx.lineTo(x, H - 26 - Math.abs(Math.sin(x * 0.011)) * 46);
  }
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
}

export function drawTopBar(G, ctx) {
  ctx.fillStyle = "rgba(24,17,11,0.92)";
  ctx.fillRect(0, 0, W, 54);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 54, W, 2);
  // lantern mark
  const lx = 30, ly = 27;
  const grad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26);
  grad.addColorStop(0, "rgba(255,205,110,0.75)");
  grad.addColorStop(1, "rgba(255,150,50,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(lx, ly, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#e8c15a"; ctx.lineWidth = 2;
  ctx.strokeRect(lx - 6, ly - 9, 12, 18);
  ctx.fillStyle = "#ffd97a";
  ctx.fillRect(lx - 3.5, ly - 5.5, 7, 11);
  text(ctx, "EMBERLINE", 52, 30, 27, PALETTE.gold, "left", "bold");
  text(ctx, "Lanterns of the Ashen Vale", 54, 48, 12.5, PALETTE.dim, "left", "italic");
  text(ctx, "6 maps · 5 classes · 9 abilities · endless skirmish", 268, 35, 15.5, PALETTE.ink, "left", "bold");
  if (G.screen === "battle") {
    const phaseLabel = G.phase === "player" ? "Your move" : G.phase === "enemy" ? "Ash-wraiths move" : "…";
    text(ctx, G.map.name + "   ·   Round " + G.round + "   ·   " + phaseLabel,
      BOARD_X + BOARD_W / 2 + 128, 35, 15.5, PALETTE.dim, "center", "bold");
  }
  button(G, ctx, "campaign", W - 252, 10, 104, 34, "Campaign", { size: 14 });
  button(G, ctx, "help", W - 140, 10, 56, 34, "Help", { size: 14 });
  button(G, ctx, "mute", W - 76, 10, 64, 34, G.muted ? "Muted" : "Sound", { size: 14 });
}

export function drawTurnOrder(G, ctx, time) {
  const x0 = BOARD_X, y0 = 58, w = BOARD_W, h = 46;
  panel(ctx, x0, y0, w, h, "rgba(30,22,15,0.88)");
  text(ctx, "TURN", x0 + 14, y0 + 17, 10.5, PALETTE.faint, "left", "bold");
  text(ctx, "ORDER", x0 + 14, y0 + 31, 10.5, PALETTE.faint, "left", "bold");
  const order = [...G.units].filter((u) => u.hp > 0)
    .sort((a, b) => b.speed - a.speed || a.uid - b.uid);
  const startX = x0 + 66;
  const step = Math.min(54, (w - 196) / Math.max(1, order.length));
  order.forEach((u, i) => {
    const cx = startX + i * step + 20, cy = y0 + 20;
    const isSel = G.sel === u;
    const done = u.team === "hero" && u.acted;
    ctx.save();
    if (done) ctx.globalAlpha = 0.4;
    drawPortrait(ctx, u, cx, cy - 4, isSel ? 18.5 : 17, time);
    ctx.restore();
    if (isSel) {
      ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx, cy - 4, 21, 0, Math.PI * 2); ctx.stroke();
    }
    text(ctx, u.name.split(" ").pop(), cx, y0 + h - 2, 11,
      u.team === "hero" ? PALETTE.hero : PALETTE.foe, "center", "bold");
    if (i < order.length - 1) {
      text(ctx, "›", cx + step / 2 + 2, cy + 2, 15, PALETTE.faint, "center");
    }
  });
  const foesLeft = G.units.filter((u) => u.team === "foe" && u.hp > 0).length;
  text(ctx, foesLeft + " wraiths left", x0 + w - 14, y0 + 27, 13, PALETTE.foe, "right", "bold");
}

function statLine(ctx, x, y, label, value, w) {
  text(ctx, label, x, y, 12.5, PALETTE.faint);
  text(ctx, value, x + w, y, 13, PALETTE.ink, "right", "bold");
}

export function drawLeftPanel(G, ctx, time) {
  const x = LEFT_X, w = LEFT_W;
  // objective card
  panel(ctx, x, 62, w, 78);
  text(ctx, "OBJECTIVE", x + 16, 86, 11, PALETTE.gold, "left", "bold");
  wrapText(ctx, G.map.objective, x + 16, 106, w - 32, 16, PALETTE.ink);
  text(ctx, G.map.sub, x + 16, 128, 12.5, PALETTE.dim, "left", "italic");

  const sel = G.sel && G.sel.hp > 0 ? G.sel : null;
  panel(ctx, x, 148, w, 366);
  if (!sel) {
    text(ctx, "THE WARBAND", x + 16, 176, 12, PALETTE.gold, "left", "bold");
    let yy = 202;
    for (const u of G.units.filter((u) => u.team === "hero")) {
      const dead = u.hp <= 0;
      ctx.save(); if (dead || u.acted) ctx.globalAlpha = 0.45;
      drawPortrait(ctx, u, x + 30, yy - 6, 15, time);
      ctx.restore();
      text(ctx, u.name, x + 54, yy - 8, 15, PALETTE.ink, "left", "bold");
      text(ctx, CLASSES[u.cls].name + (dead ? " · fallen" : u.acted ? " · done" : ""),
        x + 54, yy + 9, 12, PALETTE.dim);
      text(ctx, Math.max(0, u.hp) + "/" + u.maxHp, x + w - 16, yy - 2, 13,
        dead ? PALETTE.blood : PALETTE.ink, "right", "bold");
      yy += 46;
    }
    wrapText(ctx, "Click a hero to move and strike. Tab cycles heroes, E ends the turn.",
      x + 16, yy + 6, w - 32, 12.5, PALETTE.dim);
  } else {
    const base = sel.team === "hero" ? CLASSES[sel.cls] : ENEMIES[sel.cls];
    drawPortrait(ctx, sel, x + 42, 192, 26, time);
    text(ctx, sel.name, x + 80, 186, 20, PALETTE.ink, "left", "bold");
    text(ctx, base.name + " · " + base.role, x + 80, 206, 11.5, PALETTE.dim);
    const terr = terrainAt(G.map, sel.x, sel.y);
    text(ctx, "On " + terr.name.toLowerCase(), x + 80, 222, 11.5, PALETTE.gold, "left", "italic");
    // HP bar
    const bw = w - 32;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    rr(ctx, x + 16, 232, bw, 14, 4); ctx.fill();
    const frac = Math.max(0, sel.hp / sel.maxHp);
    ctx.fillStyle = frac > 0.5 ? "#8fd45e" : frac > 0.25 ? "#e8c15a" : "#e04f3a";
    if (frac > 0) { rr(ctx, x + 16, 232, bw * frac, 14, 4); ctx.fill(); }
    text(ctx, "HP " + sel.hp + " / " + sel.maxHp, x + w / 2, 243, 12, "#1d150c", "center", "bold");
    let yy = 268;
    statLine(ctx, x + 16, yy, "Weapon", sel.weapon, bw); yy += 19;
    statLine(ctx, x + 16, yy, "Attack / Defence", sel.atk + " / " + sel.def, bw); yy += 19;
    statLine(ctx, x + 16, yy, "Move", sel.move + " tiles", bw); yy += 19;
    statLine(ctx, x + 16, yy, "Range", sel.rangeMin + "–" + sel.rangeMax, bw); yy += 19;
    statLine(ctx, x + 16, yy, "Accuracy / Crit", sel.acc + "% / " + sel.crit + "%", bw); yy += 4;
    const statuses = sel.statuses.filter((s) => s.turns > 0);
    if (statuses.length) {
      yy += 16;
      text(ctx, statuses.map((s) => s.id + " (" + s.turns + ")").join(" · "),
        x + 16, yy, 12, PALETTE.ember, "left", "bold");
    }
    if (sel.team === "hero" && G.phase === "player" && !sel.acted) {
      yy += 16;
      const bw2 = (w - 40) / 2;
      const atkArmed = G.action && G.action.type === "attack";
      const foeInReach = atkArmed && G.rangeTiles && G.units.some((u) =>
        u.team === "foe" && u.hp > 0 && G.rangeTiles.some((t) => t.x === u.x && t.y === u.y));
      button(G, ctx, "attack", x + 16, yy, bw2, 36,
        atkArmed && !foeInReach ? "No target!" : "Attack", {
        size: atkArmed && !foeInReach ? 13.5 : 14.5, primary: true, active: atkArmed,
      });
      button(G, ctx, "wait", x + 24 + bw2, yy, bw2, 36, "Wait", { size: 14.5 });
      yy += 42;
      for (const abilityId of base.abilities) {
        const ab = ABILITIES[abilityId];
        const cd = sel.cooldowns[abilityId] || 0;
        button(G, ctx, "ability", x + 16, yy, w - 32, 32,
          ab.name + (cd > 0 ? "  ·  " + cd + " turns" : ""), {
            size: 14, disabled: cd > 0,
            active: G.action && G.action.type === "ability" && G.action.id === abilityId,
            data: abilityId,
          });
        yy += 37;
      }
      const active = G.action && G.action.type === "ability" ? ABILITIES[G.action.id] : null;
      const hintY = Math.max(yy + 14, 486);
      if (hintY <= 492) {
        if (active) wrapText(ctx, active.desc, x + 16, hintY, w - 32, 11.5, PALETTE.dim);
        else if (G.action && G.action.type === "attack") {
          const anyFoe = G.rangeTiles && G.units.some((u) => u.team === "foe" && u.hp > 0 &&
            G.rangeTiles.some((t) => t.x === u.x && t.y === u.y));
          wrapText(ctx, anyFoe
            ? "Red corners are in reach — click a wraith for the odds."
            : "No target in range — move closer, use an ability, or Wait.",
            x + 16, hintY, w - 32, 11.5, anyFoe ? PALETTE.dim : PALETTE.ember);
        } else {
          wrapText(ctx, "Blue tiles move (terrain costs apply), then strike.",
            x + 16, hintY, w - 32, 11.5, PALETTE.dim);
        }
      }
    } else if (sel.team === "foe") {
      yy += 24;
      wrapText(ctx, base.blurb, x + 16, yy, w - 32, 12.5, PALETTE.dim);
      if (sel.intent) {
        text(ctx, sel.intent.targetName ? "Intent: strike " + sel.intent.targetName
          : sel.intent.advanceName ? "Intent: advance on " + sel.intent.advanceName : "Intent: advance",
          x + 16, yy + 52, 13, PALETTE.foe, "left", "bold");
      }
    }
  }

  const canEnd = G.phase === "player" && G.screen === "battle";
  const unacted = G.units.filter((u) => u.team === "hero" && u.hp > 0 && !u.acted).length;
  const endLabel = G.endTurnArmed && unacted > 0
    ? "End turn? " + unacted + " unacted" : "End Turn  (E)";
  button(G, ctx, "endTurn", x, 522, w, 52, endLabel,
    { size: G.endTurnArmed && unacted > 0 ? 17.5 : 19, primary: true, disabled: !canEnd });
  button(G, ctx, "skirmish", x, 584, (w - 8) / 2, 38, "Skirmish", { size: 14 });
  button(G, ctx, "restart", x + (w + 8) / 2, 584, (w - 8) / 2, 38, "Restart map", { size: 14 });
  panel(ctx, x, 632, w, 80, "rgba(30,22,15,0.88)");
  wrapText(ctx, G.hint || "Hold the lanterns. The ash is coming.",
    x + 14, 656, w - 28, 12.5, PALETTE.dim);
}

export function drawRightPanel(G, ctx, time) {
  const x = RIGHT_X, w = RIGHT_W;
  const preview = G.preview;
  if (preview) {
    const { attacker, target, data, abilityName } = preview;
    panel(ctx, x, 62, w, 496, "rgba(44,30,20,0.96)");
    text(ctx, abilityName || "DAMAGE PREVIEW", x + 16, 90, 11.5, PALETTE.gold, "left", "bold");
    drawPortrait(ctx, attacker, x + 38, 126, 21, time);
    text(ctx, attacker.name, x + 68, 122, 16.5, PALETTE.ink, "left", "bold");
    text(ctx, attacker.weapon, x + 68, 140, 11.5, PALETTE.dim);
    text(ctx, "vs", x + w / 2, 168, 13, PALETTE.faint, "center", "italic");
    drawPortrait(ctx, target, x + 38, 196, 21, time);
    text(ctx, target.name, x + 68, 192, 16.5, PALETTE.ink, "left", "bold");
    text(ctx, "HP " + target.hp + "/" + target.maxHp + " · " + terrainAt(G.map, target.x, target.y).name,
      x + 68, 210, 11.5, PALETTE.dim);
    // headline numbers
    const bw = (w - 44) / 3;
    const cells = [
      ["DAMAGE", data.dmg + (data.lethal ? "  KILL" : ""), data.lethal ? PALETTE.blood : PALETTE.ink],
      ["HIT", data.hit + "%", data.hit >= 75 ? "#8fd45e" : data.hit >= 50 ? PALETTE.gold : PALETTE.blood],
      ["CRIT", data.crit + "%", PALETTE.ink],
    ];
    cells.forEach(([label, value, color], i) => {
      const cx = x + 16 + i * (bw + 6);
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      rr(ctx, cx, 224, bw, 48, 8); ctx.fill();
      text(ctx, label, cx + bw / 2, 242, 10, PALETTE.faint, "center", "bold");
      text(ctx, value, cx + bw / 2, 265, value.length > 5 ? 16 : 20, color, "center", "bold");
    });
    let yy = 292;
    text(ctx, "WHY THIS HIT CHANCE", x + 16, yy, 10.5, PALETTE.gold, "left", "bold"); yy += 18;
    for (const line of data.lines) {
      text(ctx, line.label, x + 16, yy, 12.5, PALETTE.dim);
      text(ctx, line.value, x + w - 16, yy, 12.5,
        line.good ? "#8fd45e" : line.bad ? PALETTE.blood : PALETTE.ink, "right", "bold");
      yy += 16;
    }
    yy += 4;
    text(ctx, "WHY THIS DAMAGE", x + 16, yy, 10.5, PALETTE.gold, "left", "bold"); yy += 18;
    for (const line of data.dmgLines) {
      text(ctx, line.label, x + 16, yy, 12.5, PALETTE.dim);
      if (line.value) {
        text(ctx, line.value, x + w - 16, yy, 12.5,
          line.good ? "#8fd45e" : line.bad ? PALETTE.blood : PALETTE.ink, "right", "bold");
      }
      yy += 16;
    }
    if (data.counter) {
      yy += 2;
      text(ctx, "Counter: " + data.counter.dmg + " dmg at " + data.counter.hit + "%",
        x + 16, yy, 12.5, PALETTE.ember, "left", "bold");
      yy += 18;
    }
    button(G, ctx, "confirmAttack", x + 16, 502, w - 32, 42,
      "Strike!  (" + data.hit + "% to hit)", { size: 16, primary: true });
  } else if (G.screen === "victory" || G.screen === "defeat" ||
             !G.units.some((u) => u.team === "foe" && u.hp > 0)) {
    // No wraiths left to telegraph: fill the panel with the outcome instead
    // of leaving it blank behind the victory card.
    panel(ctx, x, 62, w, 372);
    const won = G.screen !== "defeat";
    text(ctx, won ? "THE VALE HOLDS" : "THE ASH PREVAILS", x + 16, 90, 11.5, PALETTE.gold, "left", "bold");
    const glow = ctx.createRadialGradient(x + w / 2, 168, 2, x + w / 2, 168, 86);
    glow.addColorStop(0, won ? "rgba(255,205,110,0.6)" : "rgba(160,120,110,0.25)");
    glow.addColorStop(1, "rgba(255,150,50,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + w / 2, 168, 86, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#e8c15a"; ctx.lineWidth = 2.4;
    ctx.strokeRect(x + w / 2 - 13, 140, 26, 40);
    ctx.fillStyle = won ? "#ffd97a" : "#6e6257";
    ctx.fillRect(x + w / 2 - 8, 148, 16, 24);
    ctx.beginPath(); ctx.moveTo(x + w / 2, 140); ctx.lineTo(x + w / 2, 128); ctx.stroke();
    wrapText(ctx, won
      ? "Every wraith on this stretch is ash. The lantern burns again."
      : "The lanterns gutter, but the warband lives to try again.",
      x + 16, 216, w - 32, 13, PALETTE.ink);
    let yy = 260;
    text(ctx, "STILL STANDING", x + 16, yy, 10.5, PALETTE.gold, "left", "bold"); yy += 24;
    for (const u of G.units.filter((u) => u.team === "hero")) {
      drawPortrait(ctx, u, x + 30, yy - 5, 14, time);
      text(ctx, u.name, x + 52, yy - 7, 13.5, PALETTE.ink, "left", "bold");
      text(ctx, u.hp > 0 ? CLASSES[u.cls].name : "fallen — returns wounded",
        x + 52, yy + 10, 11.5, PALETTE.dim);
      text(ctx, Math.max(0, u.hp) + "/" + u.maxHp + " HP", x + w - 16, yy, 12, PALETTE.dim, "right");
      yy += 32;
    }
  } else {
    panel(ctx, x, 62, w, 372);
    text(ctx, "ASH-WRAITH INTENT", x + 16, 90, 11.5, PALETTE.gold, "left", "bold");
    wrapText(ctx, "What each wraith means to do on its turn. Plan around it.",
      x + 16, 110, w - 32, 12, PALETTE.dim);
    let yy = 152;
    for (const foe of G.units.filter((u) => u.team === "foe" && u.hp > 0)) {
      drawPortrait(ctx, foe, x + 30, yy - 5, 14, time);
      text(ctx, foe.name, x + 52, yy - 7, 13.5, PALETTE.ink, "left", "bold");
      text(ctx, foe.intent && foe.intent.targetName
        ? "→ strike " + foe.intent.targetName
        : foe.intent && foe.intent.advanceName
          ? "→ advance on " + foe.intent.advanceName : "→ advance",
        x + 52, yy + 10, 12, foe.intent && foe.intent.targetName ? PALETTE.foe : PALETTE.ember);
      text(ctx, foe.hp + " HP", x + w - 16, yy, 12, PALETTE.dim, "right");
      yy += 42;
      if (yy > 410) break;
    }
    if (G.hoverTile && G.screen === "battle") {
      const terr = terrainAt(G.map, G.hoverTile.x, G.hoverTile.y);
      text(ctx, terr.name, x + 16, 408, 13.5, PALETTE.gold, "left", "bold");
      wrapText(ctx, terr.note, x + 16, 425, w - 32, 11.5, PALETTE.dim);
    }
  }
  // battle log (shorter while a preview card is open): entries wrap to the
  // panel width, and only as many as fit are drawn, newest last.
  const logY = preview ? 570 : 446;
  panel(ctx, x, logY, w, 712 - logY, "rgba(30,22,15,0.9)");
  text(ctx, "BATTLE LOG", x + 16, logY + 26, 11, PALETTE.gold, "left", "bold");
  const maxW = w - 32, lineH = 15.5, budget = 712 - logY - 52;
  ctx.font = "12px Georgia, serif";
  const wrapped = G.log.map((entry) => {
    const lines = [];
    let line = "";
    for (const word of String(entry.text).split(" ")) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return { lines, color: entry.color || PALETTE.dim };
  });
  const shown = [];
  let used = 0;
  for (let i = wrapped.length - 1; i >= 0; i--) {
    const need = wrapped[i].lines.length * lineH + 3;
    if (used + need > budget && shown.length) break;
    shown.unshift(wrapped[i]);
    used += need;
  }
  let yy = logY + 48;
  for (const entry of shown) {
    for (const line of entry.lines) {
      text(ctx, line, x + 16, yy, 12, entry.color);
      yy += lineH;
    }
    yy += 3;
  }
}

export function drawBottomHint(G, ctx) {
  ctx.fillStyle = "rgba(24,17,11,0.85)";
  rr(ctx, BOARD_X, 676, BOARD_W, 36, 8); ctx.fill();
  const hintText = G.screen === "victory"
    ? "Victory — choose Next map or the Campaign map to continue."
    : G.screen === "defeat"
      ? "The lanterns fall — try again, or return to the Campaign map."
      : G.message || "Click a hero · blue tiles move · Attack shows red reach · E ends turn · H help";
  text(ctx, hintText,
    BOARD_X + BOARD_W / 2, 699, 14, PALETTE.ink, "center");
}

// ---------- full screens ----------

export function drawCampaign(G, ctx, time) {
  drawBackdrop(ctx, time);
  drawTopBar(G, ctx);
  text(ctx, "THE ASHEN VALE", W / 2, 104, 34, PALETTE.gold, "center", "bold");
  text(ctx, "Six lanterns to relight, then the ash comes forever in skirmish.",
    W / 2, 130, 15, PALETTE.dim, "center", "italic");
  // winding path of map nodes
  const nodes = CAMPAIGN.map((m, i) => ({
    map: m, i,
    x: 150 + i * 196,
    y: 252 + Math.sin(i * 1.25) * 52,
  }));
  ctx.strokeStyle = "rgba(200,160,100,0.5)";
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 9]);
  ctx.lineCap = "round";
  ctx.beginPath();
  nodes.forEach((n, i) => { if (i === 0) ctx.moveTo(n.x, n.y); else ctx.lineTo(n.x, n.y); });
  ctx.stroke();
  ctx.setLineDash([]);
  for (const n of nodes) {
    const cleared = n.i < G.cleared;
    const current = n.i === G.cleared;
    const locked = n.i > G.cleared;
    const grad = ctx.createRadialGradient(n.x, n.y, 2, n.x, n.y, 52);
    grad.addColorStop(0, cleared || current ? "rgba(255,205,110,0.65)" : "rgba(120,110,100,0.18)");
    grad.addColorStop(1, "rgba(255,150,50,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(n.x, n.y, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cleared ? "#d99a35" : current ? "#3a2c1c" : "#2c251e";
    ctx.beginPath(); ctx.arc(n.x, n.y, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = current ? PALETTE.gold : cleared ? "#f0c96a" : "#5a4c3a";
    ctx.lineWidth = current ? 3.4 : 2;
    ctx.beginPath(); ctx.arc(n.x, n.y, 27, 0, Math.PI * 2); ctx.stroke();
    text(ctx, cleared ? "✓" : String(n.i + 1), n.x, n.y + 8, 22,
      cleared ? "#2b1d0c" : current ? PALETTE.gold : PALETTE.faint, "center", "bold");
    text(ctx, n.map.name.replace(/^\d+ · /, ""), n.x, n.y + 52, 15.5,
      locked ? PALETTE.faint : PALETTE.ink, "center", "bold");
    text(ctx, cleared ? "Lantern lit" : current ? n.map.sub : "Ash-dark",
      n.x, n.y + 72, 12, cleared ? PALETTE.gold : PALETTE.dim, "center", "italic");
    if (!locked) {
      G.buttons.push({ id: "playMap", x: n.x - 62, y: n.y - 34, w: 124, h: 112, data: n.i });
    }
  }
  // the vale itself fills the band between path and roster: layered hills,
  // pine silhouettes, lit lantern posts along the road, drifting embers
  ctx.save();
  for (const [baseY, amp, fill] of [[424, 26, "rgba(38,30,22,0.85)"], [438, 18, "rgba(26,20,14,0.95)"]]) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 452);
    for (let x = 0; x <= W; x += 40) {
      ctx.lineTo(x, baseY - Math.abs(Math.sin(x * 0.008 + baseY)) * amp);
    }
    ctx.lineTo(W, 452);
    ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const px = 24 + i * 49 + Math.sin(i * 7.3) * 12;
    const py = 430 - Math.abs(Math.sin(px * 0.008 + 424)) * 20;
    const ph = 22 + (Math.sin(i * 3.1) * 0.5 + 0.5) * 16;
    ctx.fillStyle = "rgba(18,24,18,0.9)";
    ctx.beginPath();
    ctx.moveTo(px - ph * 0.34, py);
    ctx.lineTo(px, py - ph);
    ctx.lineTo(px + ph * 0.34, py);
    ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    const lx = 96 + i * 182, ly = 404 + Math.sin(i * 1.7) * 8;
    const grad = ctx.createRadialGradient(lx, ly, 1, lx, ly, 34);
    grad.addColorStop(0, i <= G.cleared ? "rgba(255,205,110,0.55)" : "rgba(140,130,120,0.14)");
    grad.addColorStop(1, "rgba(255,150,50,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lx, ly, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, ly + 26); ctx.lineTo(lx, ly + 6); ctx.stroke();
    ctx.strokeStyle = "#e8c15a"; ctx.lineWidth = 1.6;
    ctx.strokeRect(lx - 4.5, ly - 7, 9, 13);
    ctx.fillStyle = i <= G.cleared ? "#ffd97a" : "#5a5048";
    ctx.fillRect(lx - 2.6, ly - 4.4, 5.2, 7.8);
  }
  for (let i = 0; i < 42; i++) {
    const ex = (i * 173) % W, ey = 352 + ((i * 67) % 84);
    ctx.fillStyle = "rgba(255," + (150 + (i % 5) * 16) + ",60," + (0.25 + (i % 4) * 0.14) + ")";
    ctx.beginPath(); ctx.arc(ex, ey, 1 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // roster cards
  text(ctx, "THE LANTERN-KEEPERS", 64, 466, 13, PALETTE.gold, "left", "bold");
  const cardW = 224, gap = 14, x0 = 64, y0 = 478;
  G.roster.forEach((entry, i) => {
    const cx = x0 + i * (cardW + gap);
    const base = CLASSES[entry.cls];
    const stats = heroStats(entry);
    panel(ctx, cx, y0, cardW, 178);
    drawPortrait(ctx, { cls: entry.cls, team: "hero", cloak: base.cloak, trim: base.trim, skin: base.skin },
      cx + 40, y0 + 40, 26, time);
    text(ctx, entry.name, cx + 78, y0 + 36, 19, PALETTE.ink, "left", "bold");
    text(ctx, base.name + " · Lv " + entry.level, cx + 78, y0 + 55, 12, PALETTE.dim);
    if (entry.wounded) text(ctx, "Wounded: -1 move", cx + 78, y0 + 70, 11.5, PALETTE.blood, "left", "bold");
    // xp bar
    const need = xpForLevel(entry.level);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    rr(ctx, cx + 16, y0 + 80, cardW - 32, 9, 3); ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    rr(ctx, cx + 16, y0 + 80, (cardW - 32) * Math.min(1, entry.xp / need), 9, 3); ctx.fill();
    text(ctx, "XP " + entry.xp + " / " + need, cx + cardW / 2, y0 + 103, 11, PALETTE.dim, "center");
    text(ctx, "HP " + stats.hp + "   ATK " + stats.atk + "   DEF " + stats.def, cx + 16, y0 + 123, 13, PALETTE.ink, "left", "bold");
    text(ctx, "Move " + stats.move + "   Range " + stats.rangeMin + "–" + stats.rangeMax + "   Hit " + stats.acc + "%",
      cx + 16, y0 + 141, 12.5, PALETTE.dim);
    const gear = gearOf(entry);
    text(ctx, gear ? "Relic: " + gear.name + " (" + gear.desc + ")" : "No relic yet",
      cx + 16, y0 + 159, 11.5, gear ? PALETTE.gold : PALETTE.faint, "left", gear ? "bold" : "italic");
    text(ctx, base.abilities.map((a) => ABILITIES[a].name).join(" · "),
      cx + 16, y0 + 169, 9.5, PALETTE.faint);
  });
  button(G, ctx, "backToBattle", W / 2 - 260, 662, 240, 44,
    G.cleared >= 6 ? "Campaign complete — skirmish!" : "To battle: map " + (Math.min(G.cleared, 5) + 1),
    { size: 16, primary: true });
  button(G, ctx, "skirmish", W / 2 + 20, 662, 240, 44, "Endless skirmish", { size: 16 });
}

export function drawVictory(G, ctx, time) {
  // dimmed battlefield behind is drawn by main; this is the card itself
  ctx.fillStyle = "rgba(12,9,6,0.62)";
  ctx.fillRect(0, 0, W, H);
  const info = G.victoryInfo || {};
  const w = 640, h = 486, x = (W - w) / 2, y = (H - h) / 2;
  panel(ctx, x, y, w, h, "rgba(40,30,19,0.97)");
  const grad = ctx.createRadialGradient(W / 2, y + 92, 4, W / 2, y + 92, 130);
  grad.addColorStop(0, "rgba(255,205,110,0.55)");
  grad.addColorStop(1, "rgba(255,150,50,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(W / 2, y + 92, 130, 0, Math.PI * 2); ctx.fill();
  text(ctx, "VICTORY", W / 2, y + 84, 46, PALETTE.gold, "center", "bold");
  text(ctx, (info.mapName || "") + " — the lantern burns again", W / 2, y + 114, 15.5, PALETTE.dim, "center", "italic");
  text(ctx, "Rounds: " + (info.rounds || G.round) + "    ·    Wraiths felled: " + (info.kills || 0) +
    "    ·    XP each: +" + (info.xp || 0), W / 2, y + 146, 15, PALETTE.ink, "center", "bold");
  let yy = y + 186;
  if (info.levelUps && info.levelUps.length) {
    text(ctx, "LEVEL UP", W / 2, yy, 13, PALETTE.gold, "center", "bold"); yy += 12;
    for (const up of info.levelUps) {
      const base = CLASSES[up.cls];
      drawPortrait(ctx, { cls: up.cls, team: "hero", cloak: base.cloak, trim: base.trim, skin: base.skin },
        W / 2 - 130, yy + 20, 19, time);
      text(ctx, up.name + " the " + base.name + " reaches level " + up.level + "!",
        W / 2 - 100, yy + 27, 17, PALETTE.ink, "left", "bold");
      yy += 48;
    }
    yy += 6;
  }
  if (info.gear) {
    panel(ctx, x + 90, yy, w - 180, 64, "rgba(58,42,24,0.95)");
    text(ctx, "RELIC FOUND", W / 2, yy + 24, 11, PALETTE.gold, "center", "bold");
    text(ctx, info.gear.gear.name + " (" + info.gear.gear.desc + ") — carried by " + info.gear.holder,
      W / 2, yy + 48, 15.5, PALETTE.ink, "center", "bold");
    yy += 82;
  }
  if (info.fallen && info.fallen.length) {
    text(ctx, info.fallen.join(", ") + " fell, but lantern-keepers always return — wounded (-1 move) next map.",
      W / 2, yy + 8, 13.5, PALETTE.dim, "center", "italic");
    yy += 34;
  }
  const nextLabel = info.mode === "skirmish"
    ? "Next wave"
    : info.nextIndex >= 6 ? "Campaign complete — endless skirmish" : "Next map";
  button(G, ctx, "nextMap", W / 2 - 250, y + h - 72, 240, 48, nextLabel, { size: 17, primary: true });
  button(G, ctx, "campaign", W / 2 + 10, y + h - 72, 240, 48, "Campaign map", { size: 17 });
}

export function drawDefeat(G, ctx) {
  ctx.fillStyle = "rgba(10,7,8,0.7)";
  ctx.fillRect(0, 0, W, H);
  const w = 560, h = 360, x = (W - w) / 2, y = (H - h) / 2;
  panel(ctx, x, y, w, h, "rgba(34,24,22,0.97)");
  text(ctx, "THE LANTERNS FALL", W / 2, y + 84, 36, "#c8b8a8", "center", "bold");
  wrapText(ctx, "The ash takes this stretch of the vale — for now. Your warband crawls home wounded, "
    + "keeps every level and relic, and can try the map again. No one is lost for good.",
    x + 60, y + 126, w - 120, 15, PALETTE.dim);
  button(G, ctx, "retryMap", W / 2 - 250, y + h - 78, 240, 48, "Try again", { size: 17, primary: true });
  button(G, ctx, "campaign", W / 2 + 10, y + h - 78, 240, 48, "Campaign map", { size: 17 });
}

export function drawHelp(G, ctx) {
  ctx.fillStyle = "rgba(10,8,6,0.72)";
  ctx.fillRect(0, 0, W, H);
  const w = 860, h = 600, x = (W - w) / 2, y = (H - h) / 2;
  panel(ctx, x, y, w, h, "rgba(38,29,20,0.98)");
  text(ctx, "HOW TO HOLD THE VALE", W / 2, y + 52, 28, PALETTE.gold, "center", "bold");
  const cols = [
    ["A TURN", [
      "Click a hero (or Tab). Blue tiles are moves — forest and hills cost 2, rivers block.",
      "After moving, Attack or use an ability. Red outlines are reach; click a wraith to see the full odds, click again (or Strike) to commit.",
      "E or End Turn hands over to the wraiths. Their intent badges say whom they mean to hit.",
    ]],
    ["THE ODDS, HONESTLY", [
      "Forest cover -20% hit, ruins -10%. High ground +15% hit and +2 damage. Flanking (an ally beside your target) +15%.",
      "Sella's Mark: +20% hit, +3 damage for everyone. Odric's oil + any fire = +6 and burning. Wren shoves wraiths into rivers (+8) and vents (+6).",
      "Brann's Shield Wall guards neighbours; Mira mends, blesses (+15% hit) and blinds with Lantern Flare (-30%).",
    ]],
    ["KEYS", [
      "Arrows/WASD move the cursor, Enter selects and confirms, 1–3 abilities, Space waits, Esc cancels, M mutes, H closes this.",
      "Fallen heroes return wounded next map. Levels and relics persist across the 6-map campaign; skirmish waves scale forever.",
    ]],
  ];
  let yy = y + 92;
  for (const [title, lines] of cols) {
    text(ctx, title, x + 48, yy, 13, PALETTE.gold, "left", "bold");
    yy += 8;
    for (const line of lines) yy = wrapText(ctx, "·  " + line, x + 48, yy + 16, w - 96, 14.5, PALETTE.ink) + 4;
    yy += 14;
  }
  button(G, ctx, "closeHelp", W / 2 - 110, y + h - 64, 220, 44, "Back to battle", { size: 16, primary: true });
}

export function drawFloaters(G, ctx) {
  for (const f of G.floaters) {
    const alpha = Math.max(0, 1 - f.age / f.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "bold " + f.size + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(20,12,6,0.85)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

export function drawParticles(G, ctx) {
  for (const p of G.particles) {
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color.replace("A", String(alpha.toFixed(3)));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export { shade };
