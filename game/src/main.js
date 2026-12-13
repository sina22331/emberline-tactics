// Emberline — Lanterns of the Ashen Vale.
// A turn-based tactics game: five lantern-keepers push ash-wraiths back
// across six hand-made maps (plus endless skirmish), where terrain, marks,
// oil and fire, shield walls and shoves combine — and every blow shows its
// odds, itemised, before you commit. This file is the conductor: state,
// turn flow, ability resolution, animation, and the staged screenshot poses.

import { ABILITIES, CLASSES } from "./classes-and-enemies.js";
import { CAMPAIGN, skirmishMap, terrainAt, tileChar } from "./maps-and-terrain.js";
import { moveRange, pathTo, rangeTiles, manhattan, unitAt, key } from "./pathfinding.js";
import { previewAttack, resolveAttack, hasStatus, addStatus } from "./combat-preview.js";
import { planEnemy, refreshIntents, effectiveMove } from "./enemy-ai.js";
import {
  freshRoster, spawnHero, spawnEnemy, awardXp, awardGear,
} from "./campaign-and-roster.js";
import { drawBoard, drawOverlays, drawEmbers } from "./render-board.js";
import { drawUnit, unitPixel } from "./render-units.js";
import {
  drawBackdrop, drawTopBar, drawTurnOrder, drawLeftPanel, drawRightPanel,
  drawBottomHint, drawCampaign, drawVictory, drawDefeat, drawHelp,
  drawFloaters, drawParticles,
} from "./render-ui.js";
import { TILE, BOARD_X, BOARD_Y, PALETTE, tileCenter } from "./canvas-helpers.js";
import { attachInput, fitCanvas } from "./input.js";
import { audioInit, audioMuted, audioToggleMute, sfx } from "./audio.js";

// ---------- deterministic random ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get("seed") || "", 10) || Math.floor(Math.random() * 1e9);
const shot = params.get("shot");

const G = {
  screen: "battle", help: false, muted: false,
  roster: freshRoster(), cleared: 0,
  mode: "campaign", mapIndex: 0, wave: 1, map: CAMPAIGN[0],
  units: [], round: 1, phase: "player", busy: false,
  sel: null, action: null, moveTiles: null, moveRangeMap: null,
  rangeTiles: null, rangeKind: "attack", pathPreview: null,
  hoverTile: null, cursor: { x: 2, y: 4 }, preview: null,
  log: [], message: "", hint: "", buttons: [], endTurnArmed: false,
  mouse: { x: -99, y: -99 }, floaters: [], particles: [], projectiles: [],
  embers: [], tweens: [], shake: 0, kills: 0, xpPool: 0,
  victoryInfo: null, rng: mulberry32(seed), seed,
};
window.__emberline = G;

for (let i = 0; i < 46; i++) {
  G.embers.push({
    x: Math.random() * 1280, y: Math.random() * 720,
    r: 0.8 + Math.random() * 1.9, vy: 9 + Math.random() * 22,
    vx: -6 + Math.random() * 12, heat: Math.random(),
    alpha: 0.18 + Math.random() * 0.5, phase: Math.random() * 9,
  });
}

function log(text, color) {
  G.log.push({ text, color });
  if (G.log.length > 40) G.log.shift();
}
function say(message, hint) {
  G.message = message;
  if (hint) G.hint = hint;
}

// ---------- persistence (campaign progress only) ----------
function saveProgress() {
  if (shot) return;
  try {
    localStorage.setItem("emberline-save", JSON.stringify({ roster: G.roster, cleared: G.cleared }));
  } catch (e) { /* private mode: play on without saving */ }
}
function loadProgress() {
  if (shot) return;
  try {
    const raw = localStorage.getItem("emberline-save");
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.roster) && data.roster.length === 5) G.roster = data.roster;
    if (Number.isInteger(data.cleared)) G.cleared = Math.max(0, Math.min(6, data.cleared));
  } catch (e) { /* corrupted save: fresh warband */ }
}

// ---------- battle setup ----------
function startBattle(map, mode, mapIndex, wave) {
  G.map = map; G.mode = mode; G.mapIndex = mapIndex; G.wave = wave || 1;
  G.units = [];
  map.heroes.forEach(([x, y], i) => G.units.push(spawnHero(G.roster[i], x, y)));
  const scale = mode === "skirmish" ? Math.max(0, G.wave - 1) : 0;
  for (const [kind, x, y] of map.foes) G.units.push(spawnEnemy(kind, x, y, scale));
  G.round = 1; G.phase = "player"; G.busy = false; G.endTurnArmed = false;
  G.sel = null; G.action = null; G.preview = null;
  G.moveTiles = null; G.rangeTiles = null; G.pathPreview = null;
  G.kills = 0; G.xpPool = 0; G.victoryInfo = null;
  G.screen = "battle"; G.help = false;
  G.log = [];
  log(map.name + " — " + map.sub, PALETTE.gold);
  log(map.intro);
  refreshIntents(G.map, G.units);
  say(map.intro, "Blue tiles move · Attack shows red reach · intent badges warn whom wraiths will strike.");
  const first = G.units.find((u) => u.team === "hero");
  if (first) selectUnit(first);
}

function startCampaignMap(index) {
  const i = Math.max(0, Math.min(CAMPAIGN.length - 1, index));
  startBattle(CAMPAIGN[i], "campaign", i, 1);
}
function startSkirmish(wave) {
  startBattle(skirmishMap(mulberry32(seed + wave * 7919), wave), "skirmish", -1, wave);
}

// ---------- selection & actions ----------
function heroesAlive() { return G.units.filter((u) => u.team === "hero" && u.hp > 0); }
function foesAlive() { return G.units.filter((u) => u.team === "foe" && u.hp > 0); }

function selectUnit(unit) {
  G.endTurnArmed = false;
  G.sel = unit;
  G.action = null; G.preview = null; G.rangeTiles = null; G.pathPreview = null;
  G.cursor = { x: unit.x, y: unit.y };
  if (unit.team === "hero" && G.phase === "player" && !unit.acted && !unit.moved) {
    G.moveRangeMap = moveRange(G.map, G.units, unit, effectiveMove(unit));
    G.moveTiles = [...G.moveRangeMap.values()].filter((n) => !(n.x === unit.x && n.y === unit.y));
  } else {
    G.moveRangeMap = null; G.moveTiles = null;
  }
  if (unit.team === "hero" && !unit.acted) {
    say(unit.name + " the " + CLASSES[unit.cls].name + " — " +
      (unit.moved ? "now attack, use an ability, or Wait." : "click a blue tile to move, or Attack from here."));
  }
}

function clearAction() {
  G.action = null; G.preview = null; G.rangeTiles = null;
  if (G.sel) selectUnit(G.sel);
}

function beginAttack() {
  const u = G.sel;
  if (!u || u.acted) return;
  G.action = { type: "attack" };
  G.moveTiles = null; G.pathPreview = null; G.preview = null;
  G.rangeKind = "attack";
  G.rangeTiles = rangeTiles(G.map, u.x, u.y, u.rangeMin, u.rangeMax);
  const anyFoe = G.units.some((f) => f.team === "foe" && f.hp > 0 &&
    G.rangeTiles.some((t) => t.x === f.x && t.y === f.y));
  say(anyFoe
    ? u.name + " aims the " + u.weapon.toLowerCase() + " — hover a wraith to see the odds, click to strike."
    : "No target in range for " + u.name + " — move closer, use an ability, or Wait.");
  sfx.click();
}

function beginAbility(id) {
  const u = G.sel;
  if (!u || u.acted || (u.cooldowns[id] || 0) > 0) return;
  const ab = ABILITIES[id];
  if (ab.target === "none") { useInstantAbility(u, id); return; }
  G.action = { type: "ability", id };
  G.moveTiles = null; G.pathPreview = null; G.preview = null;
  G.rangeKind = ab.target === "ally" ? "heal" : "attack";
  // Enemy abilities never highlight ally tiles (Oil Flask soaks foes, not
  // friends) and ally abilities never highlight wraiths.
  G.rangeTiles = rangeTiles(G.map, u.x, u.y, ab.rangeMin, ab.rangeMax).filter((t) => {
    const occ = unitAt(G.units, t.x, t.y);
    if (!occ) return true;
    return ab.target === "ally" ? occ.team === "hero" : occ.team === "foe";
  });
  const anyTarget = G.units.some((f) => f.hp > 0 &&
    (ab.target === "ally" ? f.team === "hero" : f.team === "foe") &&
    G.rangeTiles.some((t) => t.x === f.x && t.y === f.y));
  say(anyTarget
    ? u.name + " readies " + ab.name + " — " + ab.desc
    : "No target in range for " + ab.name + " — " + ab.desc);
  sfx.click();
}

function finishUnit(unit) {
  unit.acted = true;
  G.action = null; G.preview = null; G.rangeTiles = null; G.moveTiles = null;
  refreshIntents(G.map, G.units);
  if (checkBattleEnd()) return;
  const next = heroesAlive().find((u) => !u.acted);
  if (next) selectUnit(next);
  else {
    G.sel = null;
    say("Every lantern-keeper has acted. End the turn (E) and brace for the ash.",
      "Check the intent badges before you end the turn.");
  }
}

// ---------- animation helpers ----------
function tween(dur, fn) {
  return new Promise((resolve) => {
    G.tweens.push({ t0: performance.now(), dur, fn, resolve });
  });
}
const wait = (ms) => tween(ms, () => {});
function floater(x, y, text, color = "#fff3d0", size = 21) {
  G.floaters.push({ x, y, text, color, size, age: 0, life: 1.35 });
}
function burst(cx, cy, color, count = 16, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    G.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 1.6 + Math.random() * 2.6, color, age: 0, life: 0.5 + Math.random() * 0.55,
    });
  }
}

async function animateMove(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = { x: unit.px, y: unit.py };
    const to = path[i];
    sfx.step();
    await tween(88, (t) => {
      unit.px = from.x + (to.x - from.x) * t;
      unit.py = from.y + (to.y - from.y) * t;
    });
  }
  unit.x = unit.px = path[path.length - 1].x;
  unit.y = unit.py = path[path.length - 1].y;
}

async function animateStrike(attacker, target, fire) {
  const a = unitPixel(attacker), b = unitPixel(target);
  if (manhattan(attacker.x, attacker.y, target.x, target.y) > 1) {
    if (fire) sfx.fire(); else sfx.bow();
    const proj = { x: a.cx, y: a.cy - 18, tx: b.cx, ty: b.cy - 14, fire };
    G.projectiles.push(proj);
    await tween(280, (t) => {
      proj.x = a.cx + (b.cx - a.cx) * t;
      proj.y = (a.cy - 18) + (b.cy - 14 - (a.cy - 18)) * t - Math.sin(t * Math.PI) * 26;
      if (fire && Math.random() < 0.8) {
        G.particles.push({
          x: proj.x, y: proj.y, vx: -20 + Math.random() * 40, vy: 10,
          r: 2.4, color: "rgba(255,150,60,A)", age: 0, life: 0.4,
        });
      }
    });
    G.projectiles = G.projectiles.filter((p) => p !== proj);
  } else {
    sfx.blade();
    attacker.lungeDx = Math.sign(target.x - attacker.x);
    attacker.lungeDy = Math.sign(target.y - attacker.y);
    await tween(150, (t) => { attacker.lunge = Math.sin(t * Math.PI); });
    attacker.lunge = 0;
  }
}

function applyDamage(target, dmg, label, color = "#ffd97a") {
  target.hp -= dmg;
  target.flash = 1;
  const p = unitPixel(target);
  floater(p.cx, p.cy - 58, (label || "") + "-" + dmg, color, dmg >= 12 ? 27 : 22);
  burst(p.cx, p.cy - 12, "rgba(255,190,90,A)", 12, 110);
  if (target.hp <= 0) {
    target.hp = 0;
    burst(p.cx, p.cy - 10, target.team === "foe" ? "rgba(160,150,140,A)" : "rgba(255,220,150,A)", 30, 170);
    floater(p.cx, p.cy - 84, target.team === "foe" ? "FELLED" : "FALLEN", "#fff3d0", 19);
    sfx.death();
    log(target.name + (target.team === "foe" ? " is felled." : " has fallen!"),
      target.team === "foe" ? PALETTE.dim : PALETTE.blood);
    if (target.team === "foe") { G.kills += 1; G.xpPool += target.xp || 30; }
  }
}

// One full attack: preview maths, animation, result, counterattack.
async function performAttack(attacker, target, opts = {}) {
  const preview = previewAttack(G.map, G.units, attacker, target, opts);
  await animateStrike(attacker, target, attacker.fire);
  const result = resolveAttack(G.rng, preview);
  const tp = unitPixel(target);
  if (!result.hit) {
    sfx.miss();
    floater(tp.cx, tp.cy - 58, result.reason, "#b8c4d8", 17);
    log(attacker.name + " misses " + target.name + " (" + preview.hit + "% — " +
      result.reason.replace("Miss — ", "") + ").");
  } else {
    if (result.crit) { sfx.crit(); G.shake = Math.max(G.shake, 5); }
    else sfx.hit();
    applyDamage(target, result.dmg, result.crit ? "CRIT " : "");
    log(attacker.name + " hits " + target.name + " for " + result.dmg +
      (result.crit ? " (critical!)" : "") + ".");
    if (preview.ignites && target.hp > 0) {
      addStatus(target, "burning", 2);
      target.statuses = target.statuses.filter((s) => s.id !== "oiled");
      floater(tp.cx, tp.cy - 86, "IGNITED +6", "#ff9a3c", 20);
      burst(tp.cx, tp.cy - 16, "rgba(255,130,50,A)", 26, 150);
      sfx.fire();
      log("The oil on " + target.name + " ignites — burning!");
    }
    if (opts.onHit && target.hp > 0) opts.onHit(target);
  }
  await wait(260);
  // counterattack
  if (target.hp > 0 && attacker.hp > 0 && preview.counter && !opts.noCounter) {
    const counterPreview = previewAttack(G.map, G.units, target, attacker);
    counterPreview.dmg = preview.counter.dmg;
    counterPreview.hit = preview.counter.hit;
    log(target.name + " counters!");
    await animateStrike(target, attacker, target.fire);
    const counter = resolveAttack(G.rng, counterPreview);
    const ap = unitPixel(attacker);
    if (counter.hit) {
      sfx.hit();
      applyDamage(attacker, counter.dmg, "counter ");
    } else {
      sfx.miss();
      floater(ap.cx, ap.cy - 58, counter.reason, "#b8c4d8", 16);
    }
    await wait(300);
  }
}

// ---------- abilities ----------
async function useInstantAbility(unit, id) {
  G.busy = true;
  unit.cooldowns[id] = ABILITIES[id].cooldown;
  const p = unitPixel(unit);
  if (id === "shieldWall") {
    addStatus(unit, "guarding", 1);
    floater(p.cx, p.cy - 60, "SHIELD WALL", "#9ad8ff", 19);
    burst(p.cx, p.cy - 10, "rgba(140,200,255,A)", 18, 90);
    sfx.bless();
    log(unit.name + " raises the Shield Wall — neighbours guarded.");
  } else if (id === "cinderNova") {
    sfx.fire();
    G.shake = Math.max(G.shake, 6);
    burst(p.cx, p.cy - 14, "rgba(255,140,50,A)", 46, 230);
    floater(p.cx, p.cy - 64, "CINDER NOVA", "#ff9a3c", 21);
    for (const foe of foesAlive().filter((f) => manhattan(f.x, f.y, unit.x, unit.y) === 1)) {
      const ignite = hasStatus(foe, "oiled") ? 6 : 0;
      applyDamage(foe, 7 + ignite, ignite ? "IGNITED " : "", "#ffb347");
      if (ignite && foe.hp > 0) {
        addStatus(foe, "burning", 2);
        foe.statuses = foe.statuses.filter((s) => s.id !== "oiled");
      }
    }
    log(unit.name + " unleashes a Cinder Nova.");
    await wait(420);
  } else if (id === "lanternFlare") {
    sfx.bless();
    burst(p.cx, p.cy - 20, "rgba(255,240,190,A)", 40, 200);
    floater(p.cx, p.cy - 64, "LANTERN FLARE", "#ffe9a8", 20);
    for (const foe of foesAlive().filter((f) => manhattan(f.x, f.y, unit.x, unit.y) <= 2)) {
      addStatus(foe, "blinded", 1);
      const fp = unitPixel(foe);
      floater(fp.cx, fp.cy - 58, "BLINDED -30%", "#b8c4d8", 15);
    }
    log(unit.name + " flares the lantern — wraiths blinded.");
    await wait(380);
  }
  G.busy = false;
  finishUnit(unit);
}

async function useTargetAbility(unit, id, target) {
  G.busy = true;
  G.preview = null; G.rangeTiles = null;
  unit.cooldowns[id] = ABILITIES[id].cooldown;
  const tp = unitPixel(target);
  if (id === "markShot") {
    await animateStrike(unit, target, false);
    addStatus(target, "marked", 2);
    floater(tp.cx, tp.cy - 60, "MARKED", "#ff7a5c", 20);
    burst(tp.cx, tp.cy - 16, "rgba(255,110,80,A)", 12, 80);
    sfx.select();
    log(unit.name + " marks " + target.name + " — +20% hit, +3 damage for all.");
    await wait(320);
  } else if (id === "pinningShot") {
    await performAttack(unit, target, {
      dmgScale: ABILITIES.pinningShot.dmgScale,
      onHit: (t) => {
        addStatus(t, "pinned", 1);
        floater(tp.cx, tp.cy - 86, "PINNED -3 move", "#9ad8ff", 16);
      },
    });
  } else if (id === "oilFlask") {
    await animateStrike(unit, target, false);
    sfx.oil();
    const splashed = foesAlive().filter((f) => manhattan(f.x, f.y, target.x, target.y) <= 1);
    for (const foe of splashed) {
      addStatus(foe, "oiled", 2);
      const fp = unitPixel(foe);
      floater(fp.cx, fp.cy - 60, "OILED", "#e8c15a", 18);
      burst(fp.cx, fp.cy - 8, "rgba(232,193,90,A)", 12, 70);
    }
    log(unit.name + " soaks " + splashed.map((f) => f.name).join(", ") + " in lantern oil.");
    await wait(340);
  } else if (id === "shove") {
    sfx.shove();
    unit.lungeDx = Math.sign(target.x - unit.x);
    unit.lungeDy = Math.sign(target.y - unit.y);
    await tween(150, (t) => { unit.lunge = Math.sin(t * Math.PI); });
    unit.lunge = 0;
    if (target.cls === "brute" || target.cls === "cantor") {
      floater(tp.cx, tp.cy - 60, "TOO HEAVY!", "#b8c4d8", 18);
      log(target.name + " is too heavy to shove.");
      applyDamage(target, 2, "shove ");
    } else {
      const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
      const nx = target.x + dx, ny = target.y + dy;
      const terr = terrainAt(G.map, nx, ny);
      const occupant = unitAt(G.units, nx, ny);
      if (!terr.pass || occupant) {
        const dmg = occupant ? 3 : (terr.hazard || 4);
        floater(tp.cx, tp.cy - 86, "SLAMMED INTO " + terr.name.toUpperCase(), "#ffb347", 16);
        applyDamage(target, dmg, "");
        log(unit.name + " slams " + target.name + " into the " + terr.name.toLowerCase() + " for " + dmg + ".");
        if (occupant && occupant.team === "foe") applyDamage(occupant, 3, "crash ");
      } else {
        const from = { x: target.px, y: target.py };
        await tween(220, (t) => {
          target.px = from.x + (nx - from.x) * t;
          target.py = from.y + (ny - from.y) * t;
        });
        target.x = target.px = nx;
        target.y = target.py = ny;
        log(unit.name + " shoves " + target.name + " back.");
        if (terr.burn) {
          applyDamage(target, terr.hazard, "vent ");
          addStatus(target, "burning", 2);
          log(target.name + " lands on an ember vent!");
        } else applyDamage(target, 2, "shove ");
      }
    }
    await wait(320);
  } else if (id === "mend") {
    sfx.heal();
    const healed = Math.min(12, target.maxHp - target.hp);
    target.hp += healed;
    floater(tp.cx, tp.cy - 60, "+" + healed + " HP", "#8fd45e", 21);
    burst(tp.cx, tp.cy - 12, "rgba(140,230,160,A)", 18, 80);
    log(unit.name + " mends " + target.name + " for " + healed + ".");
    await wait(360);
  } else if (id === "bless") {
    sfx.bless();
    addStatus(target, "blessed", 2);
    floater(tp.cx, tp.cy - 60, "BLESSED +15%", "#ffe9a8", 18);
    burst(tp.cx, tp.cy - 16, "rgba(255,233,168,A)", 16, 80);
    log(unit.name + " blesses " + target.name + ".");
    await wait(340);
  }
  G.busy = false;
  finishUnit(unit);
}

// ---------- turn flow ----------
function phaseStartEffects(team) {
  for (const unit of G.units.filter((u) => u.team === team && u.hp > 0)) {
    const ch = tileChar(G.map, unit.x, unit.y);
    const terr = terrainAt(G.map, unit.x, unit.y);
    const p = unitPixel(unit);
    if (terr.heal) {
      const healed = Math.min(terr.heal, unit.maxHp - unit.hp);
      if (healed > 0) {
        unit.hp += healed;
        floater(p.cx, p.cy - 58, "shrine +" + healed, "#8fd45e", 16);
      }
      addStatus(unit, "blessed", 1);
    }
    if (terr.burn) {
      applyDamage(unit, terr.burn, "vent ");
      log(unit.name + " burns on the ember vent.");
    }
    if (hasStatus(unit, "burning")) {
      applyDamage(unit, 4, "burning ", "#ff8c42");
      log(unit.name + " burns.");
    }
    void ch;
  }
}

function requestEndTurn() {
  if (G.phase !== "player" || G.busy || G.screen !== "battle") return;
  const unacted = heroesAlive().filter((u) => !u.acted);
  if (unacted.length && !G.endTurnArmed) {
    G.endTurnArmed = true;
    say(unacted.length + " lantern-keeper" + (unacted.length > 1 ? "s have" : " has") +
      " not acted (" + unacted.map((u) => u.name).join(", ") +
      ") — press End Turn again to confirm.");
    sfx.click();
    return;
  }
  G.endTurnArmed = false;
  endTurn();
}

async function endTurn() {
  if (G.phase !== "player" || G.busy) return;
  G.sel = null; G.action = null; G.preview = null;
  G.moveTiles = null; G.rangeTiles = null;
  G.phase = "enemy";
  say("The ash moves…");
  log("— Wraiths move —", PALETTE.foe);
  sfx.turn();
  await wait(420);
  phaseStartEffects("foe");
  await wait(300);
  if (checkBattleEnd()) return;

  const order = foesAlive().sort((a, b) => b.speed - a.speed || a.uid - b.uid);
  for (const foe of order) {
    if (foe.hp <= 0) continue;
    if (!heroesAlive().length) break;
    const plan = planEnemy(G.map, G.units, foe);
    if (!plan) continue;
    G.sel = foe;
    if (plan.destX !== foe.x || plan.destY !== foe.y) {
      const path = pathTo(plan.range, plan.destX, plan.destY);
      if (path.length > 1) await animateMove(foe, path);
    }
    if (plan.target && plan.target.hp > 0 &&
        manhattan(foe.x, foe.y, plan.target.x, plan.target.y) >= foe.rangeMin &&
        manhattan(foe.x, foe.y, plan.target.x, plan.target.y) <= foe.rangeMax) {
      await performAttack(foe, plan.target);
    }
    await wait(90);
    if (checkBattleEnd()) return;
  }

  // end of round: statuses tick down
  for (const unit of G.units) {
    unit.statuses = unit.statuses
      .map((s) => ({ ...s, turns: s.turns - 1 }))
      .filter((s) => s.turns > 0);
  }
  G.round += 1;
  G.phase = "player";
  for (const hero of heroesAlive()) {
    hero.moved = false; hero.acted = false;
    for (const id of Object.keys(hero.cooldowns)) {
      if (hero.cooldowns[id] > 0) hero.cooldowns[id] -= 1;
    }
  }
  phaseStartEffects("hero");
  refreshIntents(G.map, G.units);
  log("— Round " + G.round + ": your move —", PALETTE.gold);
  say("Round " + G.round + " — your move. " + foesAlive().length + " wraiths remain.");
  sfx.turn();
  if (checkBattleEnd()) return;
  const first = heroesAlive().find((u) => !u.acted);
  if (first) selectUnit(first);
}

function checkBattleEnd() {
  if (G.screen !== "battle") return true;
  const cantorDown = G.map.id === "cantor" &&
    !G.units.some((u) => u.cls === "cantor" && u.hp > 0);
  if (foesAlive().length === 0 || cantorDown) { victory(); return true; }
  if (heroesAlive().length === 0) { defeat(); return true; }
  return false;
}

function victory() {
  const fallen = G.units.filter((u) => u.team === "hero" && u.hp <= 0).map((u) => u.key);
  const fallenNames = G.units.filter((u) => u.team === "hero" && u.hp <= 0).map((u) => u.name);
  const xpEach = Math.max(25, Math.round(G.xpPool / 3));
  const levelUps = awardXp(G.roster, xpEach, fallen);
  let gear = null;
  if (G.mode === "campaign") {
    gear = awardGear(G.roster, G.mapIndex);
    G.cleared = Math.max(G.cleared, G.mapIndex + 1);
  } else if (G.wave % 3 === 0) {
    gear = awardGear(G.roster, G.wave);
  }
  for (const entry of G.roster) if (!fallen.includes(entry.key)) entry.wounded = false;
  saveProgress();
  G.victoryInfo = {
    mapName: G.map.name, rounds: G.round, kills: G.kills, xp: xpEach,
    levelUps, gear, fallen: fallenNames, mode: G.mode,
    nextIndex: G.mode === "campaign" ? G.mapIndex + 1 : null,
  };
  G.screen = "victory";
  G.phase = "done";
  G.sel = null; G.action = null; G.preview = null;
  G.moveTiles = null; G.rangeTiles = null; G.endTurnArmed = false;
  say("Victory — the lantern burns again. Choose Next map or the Campaign map.",
    "Levels and relics carry to the next map.");
  sfx.victory();
  if (levelUps.length) setTimeout(() => sfx.levelUp(), 450);
  log("Victory on " + G.map.name + "!", PALETTE.gold);
}

function defeat() {
  for (const entry of G.roster) entry.wounded = true;
  saveProgress();
  G.screen = "defeat";
  G.phase = "done";
  G.sel = null; G.action = null; G.preview = null;
  G.moveTiles = null; G.rangeTiles = null; G.endTurnArmed = false;
  say("The lanterns fall — try again, or return to the Campaign map.",
    "Fallen heroes return wounded; levels and relics are kept.");
  sfx.defeat();
}

// ---------- pointer & keys ----------
function inRangeTiles(x, y) {
  return G.rangeTiles && G.rangeTiles.some((t) => t.x === x && t.y === y);
}

async function handleTileClick(tile) {
  if (G.screen !== "battle" || G.phase !== "player" || G.busy || G.help) return;
  const clicked = unitAt(G.units, tile.x, tile.y);
  const sel = G.sel;

  // confirming a pinned preview by clicking the target again
  // (a hover preview only pins on first click, so odds are read first)
  if (G.preview && G.preview.pinned && clicked === G.preview.target) {
    const { attacker, target, abilityId } = G.preview;
    G.busy = true; G.preview = null; G.rangeTiles = null;
    if (abilityId) { G.busy = false; await useTargetAbility(attacker, abilityId, target); }
    else {
      await performAttack(attacker, target);
      G.busy = false;
      finishUnit(attacker);
    }
    return;
  }

  // targeting modes
  if (sel && G.action && clicked) {
    if (G.action.type === "attack" && clicked.team === "foe" && inRangeTiles(tile.x, tile.y)) {
      G.preview = {
        attacker: sel, target: clicked, pinned: true,
        data: previewAttack(G.map, G.units, sel, clicked),
      };
      sfx.click();
      return;
    }
    if (G.action.type === "ability" && inRangeTiles(tile.x, tile.y)) {
      const ab = ABILITIES[G.action.id];
      const valid = ab.target === "enemy" ? clicked.team === "foe" : clicked.team === "hero";
      if (!valid) {
        say(ab.name + (ab.target === "enemy"
          ? " needs a wraith — allies cannot be targeted. Click a foe in the red corners, or Esc."
          : " needs an ally — click a lantern-keeper in the green corners, or Esc."));
        sfx.click();
        return;
      }
      if (valid) {
        if (G.action.id === "pinningShot") {
          G.preview = {
            attacker: sel, target: clicked, abilityId: "pinningShot", pinned: true,
            abilityName: "PINNING SHOT",
            data: previewAttack(G.map, G.units, sel, clicked, { dmgScale: ab.dmgScale }),
          };
          sfx.click();
        } else {
          await useTargetAbility(sel, G.action.id, clicked);
        }
        return;
      }
    }
  }

  // clicking an ally while an enemy ability is armed (ally tiles are not
  // highlighted, so this is checked by distance): feedback, stay armed
  if (sel && G.action && G.action.type === "ability" && clicked) {
    const ab = ABILITIES[G.action.id];
    const d = manhattan(sel.x, sel.y, clicked.x, clicked.y);
    const valid = ab.target === "enemy" ? clicked.team === "foe" : clicked.team === "hero";
    if (!valid && d >= ab.rangeMin && d <= ab.rangeMax) {
      say(ab.name + (ab.target === "enemy"
        ? " needs a wraith — allies cannot be targeted. Click a foe in the red corners, or Esc."
        : " needs an ally — click a lantern-keeper in the green corners, or Esc."));
      sfx.click();
      return;
    }
  }

  // selecting units
  if (clicked && clicked.team === "hero" && !clicked.acted) {
    audioInit(); sfx.select();
    selectUnit(clicked);
    return;
  }
  if (clicked && clicked.team === "foe") {
    // if a hero is selected and this foe is in weapon reach, go straight to odds
    if (sel && sel.team === "hero" && !sel.acted) {
      const d = manhattan(sel.x, sel.y, clicked.x, clicked.y);
      if (d >= sel.rangeMin && d <= sel.rangeMax + (terrainAt(G.map, sel.x, sel.y).elev && sel.rangeMax > 1 ? 1 : 0)) {
        beginAttack();
        G.preview = {
          attacker: sel, target: clicked, pinned: true,
          data: previewAttack(G.map, G.units, sel, clicked),
        };
        return;
      }
    }
    selectUnit(clicked);
    return;
  }

  // moving
  if (sel && sel.team === "hero" && !sel.moved && !sel.acted && G.moveRangeMap &&
      G.moveRangeMap.has(key(tile.x, tile.y)) && !(tile.x === sel.x && tile.y === sel.y)) {
    G.busy = true;
    const path = pathTo(G.moveRangeMap, tile.x, tile.y);
    G.moveTiles = null; G.pathPreview = null;
    await animateMove(sel, path);
    sel.moved = true;
    G.busy = false;
    refreshIntents(G.map, G.units);
    selectUnit(sel);
    say(sel.name + " moves to the " + terrainAt(G.map, sel.x, sel.y).name.toLowerCase() +
      " — now Attack, use an ability, or Wait.");
    return;
  }
}

function handleButton(id, data) {
  audioInit();
  if (id !== "endTurn") G.endTurnArmed = false;
  switch (id) {
    case "mute": G.muted = audioToggleMute(); break;
    case "help": G.help = true; sfx.click(); break;
    case "closeHelp": G.help = false; sfx.click(); break;
    case "campaign":
      if (G.screen === "battle" && G.busy) break;
      G.screen = "campaign"; G.help = false; sfx.click();
      break;
    case "playMap": startCampaignMap(data); sfx.select(); break;
    case "backToBattle":
      if (G.cleared >= 6) startSkirmish(1); else startCampaignMap(G.cleared);
      break;
    case "skirmish": startSkirmish(1); sfx.select(); break;
    case "restart":
      if (G.mode === "skirmish") startSkirmish(G.wave);
      else startCampaignMap(G.mapIndex);
      break;
    case "attack": beginAttack(); break;
    case "ability": beginAbility(data); break;
    case "wait":
      if (G.sel && G.sel.team === "hero") { sfx.click(); finishUnit(G.sel); }
      break;
    case "endTurn": requestEndTurn(); break;
    case "confirmAttack": {
      if (!G.preview || G.busy) break;
      const { attacker, target, abilityId } = G.preview;
      G.preview = null; G.rangeTiles = null;
      if (abilityId) useTargetAbility(attacker, abilityId, target);
      else {
        G.busy = true;
        performAttack(attacker, target).then(() => { G.busy = false; finishUnit(attacker); });
      }
      break;
    }
    case "nextMap":
      if (G.mode === "skirmish") startSkirmish(G.wave + 1);
      else if (G.mapIndex + 1 >= CAMPAIGN.length) startSkirmish(1);
      else startCampaignMap(G.mapIndex + 1);
      break;
    case "retryMap":
      if (G.mode === "skirmish") startSkirmish(G.wave);
      else startCampaignMap(G.mapIndex);
      break;
  }
}

function onClick(x, y, tile) {
  audioInit();
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleButton(b.id, b.data);
      return;
    }
  }
  if (tile) handleTileClick(tile);
}

function onMove(x, y, tile) {
  G.mouse = { x, y };
  G.hoverTile = tile;
  if (tile) G.cursor = tile;
  // path preview while choosing a move
  if (G.sel && G.moveRangeMap && tile && G.moveRangeMap.has(key(tile.x, tile.y)) &&
      !(tile.x === G.sel.x && tile.y === G.sel.y)) {
    G.pathPreview = pathTo(G.moveRangeMap, tile.x, tile.y);
  } else G.pathPreview = null;
  // hovering a wraith in attack mode shows the odds immediately
  if (G.action && G.action.type === "attack" && tile && !G.busy) {
    const hovered = unitAt(G.units, tile.x, tile.y);
    if (hovered && hovered.team === "foe" && inRangeTiles(tile.x, tile.y)) {
      if (!G.preview || G.preview.target !== hovered) {
        G.preview = {
          attacker: G.sel, target: hovered,
          data: previewAttack(G.map, G.units, G.sel, hovered),
        };
      }
    }
  }
}

function onKey(keyName) {
  audioInit();
  if (keyName === "h") { G.help = !G.help; return; }
  if (keyName === "m") { G.muted = audioToggleMute(); return; }
  if (G.help) { if (keyName === "escape" || keyName === "enter") G.help = false; return; }
  if (G.screen !== "battle") {
    if (keyName === "enter") {
      if (G.screen === "victory") handleButton("nextMap");
      else if (G.screen === "defeat") handleButton("retryMap");
      else if (G.screen === "campaign") handleButton("backToBattle");
    }
    return;
  }
  const dirs = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (dirs[keyName]) {
    const [dx, dy] = dirs[keyName];
    G.cursor = {
      x: Math.max(0, Math.min(11, G.cursor.x + dx)),
      y: Math.max(0, Math.min(8, G.cursor.y + dy)),
    };
    const c = tileCenter(G.cursor.x, G.cursor.y);
    onMove(c.cx, c.cy, { ...G.cursor });
    return;
  }
  if (keyName === "enter") { handleTileClick({ ...G.cursor }); return; }
  if (keyName === "escape") { clearAction(); return; }
  if (keyName === "tab") {
    const ready = heroesAlive().filter((u) => !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(G.sel);
      selectUnit(ready[(idx + 1) % ready.length]);
      sfx.select();
    }
    return;
  }
  if (keyName === "e") { requestEndTurn(); return; }
  if (keyName === " ") {
    if (G.sel && G.sel.team === "hero" && !G.sel.acted) finishUnit(G.sel);
    return;
  }
  if (["1", "2", "3"].includes(keyName) && G.sel && G.sel.team === "hero") {
    const abilities = CLASSES[G.sel.cls].abilities;
    const id = abilities[parseInt(keyName, 10) - 1];
    if (id) beginAbility(id);
  }
}

// ---------- rendering ----------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
fitCanvas(canvas);
attachInput(canvas, {
  onMove, onClick, onKey,
  onCancel: () => { if (!G.busy) clearAction(); },
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  // tweens
  for (const tw of [...G.tweens]) {
    const t = Math.min(1, (now - tw.t0) / tw.dur);
    tw.fn(t * t * (3 - 2 * t));
    if (t >= 1) {
      G.tweens = G.tweens.filter((x) => x !== tw);
      tw.resolve();
    }
  }
  for (const f of G.floaters) { f.age += dt; f.y -= dt * 34; }
  G.floaters = G.floaters.filter((f) => f.age < f.life);
  for (const p of G.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt;
  }
  G.particles = G.particles.filter((p) => p.age < p.life);
  for (const e of G.embers) {
    e.y -= e.vy * dt;
    e.x += (e.vx + Math.sin(now / 900 + e.phase) * 9) * dt;
    if (e.y < -6) { e.y = 726; e.x = Math.random() * 1280; }
    if (e.x < -6) e.x = 1286;
    if (e.x > 1286) e.x = -6;
  }
  for (const u of G.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3.2);
  G.shake = Math.max(0, G.shake - dt * 26);

  G.buttons = [];
  drawBackdrop(ctx, now);
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  if (G.screen === "campaign") {
    drawCampaign(G, ctx, now);
  } else {
    drawBoard(ctx, G.map, now);
    drawOverlays(ctx, {
      moveTiles: G.moveTiles,
      pathPreview: G.pathPreview,
      rangeTiles: G.rangeTiles,
      rangeKind: G.rangeKind,
      hover: G.hoverTile,
      cursor: G.screen === "battle" ? G.cursor : null,
    }, now);
    // enemy intent telegraphs: dashed ash-red lines to the intended victim
    if (G.screen === "battle" && G.phase === "player") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,90,70,0.42)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      for (const foe of G.units.filter((u) => u.team === "foe" && u.hp > 0 && u.intent && u.intent.targetKey)) {
        const victim = G.units.find((u) => u.key === foe.intent.targetKey && u.hp > 0);
        if (!victim) continue;
        const a = unitPixel(foe), b = unitPixel(victim);
        ctx.beginPath();
        ctx.moveTo(a.cx, a.cy - 6);
        ctx.lineTo(b.cx, b.cy - 6);
        ctx.stroke();
        const ang = Math.atan2(b.cy - a.cy, b.cx - a.cx);
        ctx.fillStyle = "rgba(255,90,70,0.75)";
        ctx.beginPath();
        ctx.moveTo(b.cx - Math.cos(ang) * 20, b.cy - 6 - Math.sin(ang) * 20);
        ctx.lineTo(b.cx - Math.cos(ang - 0.45) * 30, b.cy - 6 - Math.sin(ang - 0.45) * 30);
        ctx.lineTo(b.cx - Math.cos(ang + 0.45) * 30, b.cy - 6 - Math.sin(ang + 0.45) * 30);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    const sorted = [...G.units].filter((u) => u.hp > 0)
      .sort((a, b) => a.py - b.py);
    for (const unit of sorted) {
      drawUnit(ctx, unit, now, {
        selected: G.sel === unit && G.screen === "battle",
        targetable: !!(G.action && G.rangeTiles && unit.hp > 0 &&
          ((G.action.type === "attack" && unit.team === "foe") ||
           (G.action.type === "ability" &&
             (ABILITIES[G.action.id].target === "ally"
               ? unit.team === "hero" : unit.team === "foe"))) &&
          inRangeTiles(unit.x, unit.y)),
        showIntent: G.screen === "battle" && G.phase === "player",
      });
    }
    for (const proj of G.projectiles) {
      ctx.fillStyle = proj.fire ? "#ffb347" : "#e8e2d2";
      ctx.beginPath(); ctx.arc(proj.x, proj.y, proj.fire ? 5 : 3, 0, Math.PI * 2); ctx.fill();
    }
    drawParticles(G, ctx);
    drawTopBar(G, ctx);
    drawTurnOrder(G, ctx, now);
    drawLeftPanel(G, ctx, now);
    drawRightPanel(G, ctx, now);
    drawBottomHint(G, ctx);
    drawFloaters(G, ctx);
    if (G.screen === "victory") drawVictory(G, ctx, now);
    if (G.screen === "defeat") drawDefeat(G, ctx);
  }
  ctx.restore();
  drawEmbers(ctx, G.embers);
  if (G.help) { G.buttons = G.buttons.filter((b) => b.id === "closeHelp" || b.id === "mute"); drawHelp(G, ctx); }
  requestAnimationFrame(frame);
}

// ---------- staged screenshot poses (same render code, rich state) ----------
function stageShot(name) {
  if (name === "cover") {
    startCampaignMap(1);
    const place = (unit, x, y, hp) => { unit.x = unit.px = x; unit.y = unit.py = y; if (hp) unit.hp = hp; };
    const [brann, sella, odric, wren, mira] = G.units.filter((u) => u.team === "hero");
    const foes = G.units.filter((u) => u.team === "foe");
    place(brann, 6, 4, 27); place(sella, 4, 3); place(odric, 4, 6, 16);
    place(wren, 7, 6); place(mira, 3, 5);
    place(foes[0], 8, 3, 11); place(foes[1], 7, 1); place(foes[2], 7, 4, 13);
    place(foes[3], 8, 6); place(foes[4], 10, 5); place(foes[5], 9, 3, 9);
    addStatus(foes[2], "marked", 2);
    addStatus(foes[4], "oiled", 2);
    addStatus(brann, "guarding", 1);
    G.round = 3;
    G.log = [
      { text: "2 · Pinewood Ambush — Shades in the trees", color: PALETTE.gold },
      { text: "Sella marks Ash Husk — +20% hit, +3 damage." },
      { text: "Odric soaks Cinder Spitter in lantern oil." },
      { text: "Brann raises the Shield Wall." },
      { text: "Vale Shade hits Wren for 5." },
      { text: "— Round 3: your move —", color: PALETTE.gold },
    ];
    refreshIntents(G.map, G.units);
    selectUnit(brann);
    G.cursor = { x: foes[2].x, y: foes[2].y };
    say("Brann holds the line — the marked husk is ripe, and every wraith shows its intent.",
      "Forest cover -20% hit · marked prey +20% · oil + fire = +6 and burning.");
  } else if (name === "preview") {
    startCampaignMap(2);
    const place = (unit, x, y, hp) => { unit.x = unit.px = x; unit.y = unit.py = y; if (hp) unit.hp = hp; };
    const [brann, sella, odric, wren, mira] = G.units.filter((u) => u.team === "hero");
    const foes = G.units.filter((u) => u.team === "foe");
    place(brann, 4, 4, 30); place(sella, 8, 2); place(odric, 3, 6);
    place(wren, 5, 2); place(mira, 2, 5);
    place(foes[0], 5, 1, 31); // brute in the pinewood
    place(foes[1], 8, 5); place(foes[2], 9, 6, 12);
    place(foes[3], 11, 3); place(foes[4], 11, 6); place(foes[5], 10, 8);
    addStatus(foes[0], "marked", 2);
    addStatus(sella, "blessed", 2);
    G.round = 4;
    G.log = [
      { text: "3 · Ruins of Ael — The brute wakes", color: PALETTE.gold },
      { text: "Mira blesses Sella (+15% hit)." },
      { text: "Sella marks the Ashen Brute." },
      { text: "Wren slips in to flank it." },
      { text: "— Round 4: your move —", color: PALETTE.gold },
    ];
    refreshIntents(G.map, G.units);
    selectUnit(sella);
    beginAttack();
    G.preview = {
      attacker: sella, target: foes[0],
      data: previewAttack(G.map, G.units, sella, foes[0]),
    };
    G.cursor = { x: foes[0].x, y: foes[0].y };
    say("Every modifier, itemised — cover, high ground, flank, mark, blessing. Click to loose.");
  } else if (name === "campaign") {
    G.cleared = 3;
    const levels = [3, 4, 3, 3, 4];
    const xps = [40, 95, 12, 70, 130];
    const gearIds = ["ironWeave", "keenEye", "emberCharm", null, null];
    G.roster.forEach((entry, i) => {
      entry.level = levels[i]; entry.xp = xps[i]; entry.gear = gearIds[i];
    });
    G.screen = "campaign";
  } else if (name === "victory") {
    startCampaignMap(3);
    const place = (unit, x, y, hp) => { unit.x = unit.px = x; unit.y = unit.py = y; if (hp) unit.hp = hp; };
    const heroes = G.units.filter((u) => u.team === "hero");
    place(heroes[0], 6, 4, 19); place(heroes[1], 5, 3); place(heroes[2], 5, 6, 14);
    place(heroes[3], 7, 5); place(heroes[4], 4, 5);
    for (const foe of G.units.filter((u) => u.team === "foe")) foe.hp = 0;
    G.round = 6; G.kills = 7;
    G.victoryInfo = {
      mapName: G.map.name, rounds: 6, kills: 7, xp: 64,
      levelUps: [
        { name: "Sella", cls: "archer", level: 4 },
        { name: "Odric", cls: "pyre", level: 3 },
      ],
      gear: { gear: { name: "Ashwalker Boots", desc: "+1 move" }, holder: "Wren" },
      fallen: [], mode: "campaign", nextIndex: 4,
    };
    G.screen = "victory";
    G.phase = "done";
    G.sel = null; G.moveTiles = null; G.rangeTiles = null; G.action = null;
    G.log = [
      { text: "4 · The Ember Vents — Mind the ground", color: PALETTE.gold },
      { text: "The vale breathes fire here. Shove them onto the vents." },
      { text: "Wren shoves Ash Husk onto the ember vent (+6)." },
      { text: "Odric ignites the oiled Cinder Spitter — burning!" },
      { text: "Victory on 4 · The Ember Vents!", color: PALETTE.gold },
    ];
    say("Victory — the lantern burns again. Choose Next map or the Campaign map.",
      "Levels and relics carry to the next map.");
    const p = tileCenter(7, 3);
    burst(p.cx, p.cy, "rgba(255,180,80,A)", 40, 180);
    floater(p.cx, p.cy - 30, "IGNITED +6", "#ff9a3c", 22);
  }
}

// ---------- boot ----------
loadProgress();
if (shot) stageShot(shot);
else startCampaignMap(Math.min(G.cleared, CAMPAIGN.length - 1));
requestAnimationFrame(frame);
