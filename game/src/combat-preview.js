// Emberline — the honest arithmetic of a blow. previewAttack() itemises
// every modifier (cover, elevation, flank, mark, oil…) so the player sees
// exactly why a shot is 92% or 41% before committing, and resolveAttack()
// explains a miss in the same words afterwards.

import { terrainAt } from "./maps-and-terrain.js";
import { manhattan } from "./pathfinding.js";

export function hasStatus(unit, id) {
  return unit.statuses.some((s) => s.id === id && s.turns > 0);
}
export function addStatus(unit, id, turns) {
  const old = unit.statuses.find((s) => s.id === id);
  if (old) old.turns = Math.max(old.turns, turns);
  else unit.statuses.push({ id, turns });
}

// A flank: an ally of the attacker stands beside the target, so the target
// cannot watch both. Scouts turn a flank into a backstab.
export function isFlanked(units, attacker, target) {
  return units.some((u) =>
    u.hp > 0 && u.team === attacker.team && u !== attacker &&
    manhattan(u.x, u.y, target.x, target.y) === 1);
}

// Shield Wall: the warden's guard covers herself and adjacent allies.
export function guardReduction(units, target) {
  const guarded = units.some((u) =>
    u.hp > 0 && u.team === target.team && hasStatus(u, "guarding") &&
    manhattan(u.x, u.y, target.x, target.y) <= 1);
  return guarded ? 4 : 0;
}

export function previewAttack(map, units, attacker, target, opts = {}) {
  const lines = [];
  let hit = attacker.acc;
  lines.push({ label: attacker.weapon + " base", value: attacker.acc + "%" });

  const targetTerr = terrainAt(map, target.x, target.y);
  const attackerTerr = terrainAt(map, attacker.x, attacker.y);
  if (targetTerr.cover > 0) {
    hit -= targetTerr.cover;
    lines.push({ label: targetTerr.name + " cover", value: "-" + targetTerr.cover + "%", bad: true });
  }
  if (attackerTerr.elev > targetTerr.elev) {
    hit += 15;
    lines.push({ label: "High ground", value: "+15%", good: true });
  } else if (targetTerr.elev > attackerTerr.elev) {
    hit -= 10;
    lines.push({ label: "Shooting uphill", value: "-10%", bad: true });
  }
  const flanked = isFlanked(units, attacker, target);
  if (flanked) {
    hit += 15;
    lines.push({ label: "Flanked", value: "+15%", good: true });
  }
  if (hasStatus(target, "marked")) {
    hit += 20;
    lines.push({ label: "Marked prey", value: "+20%", good: true });
  }
  if (hasStatus(attacker, "blessed")) {
    hit += 15;
    lines.push({ label: "Blessed aim", value: "+15%", good: true });
  }
  if (hasStatus(attacker, "blinded")) {
    hit -= 30;
    lines.push({ label: "Blinded by flare", value: "-30%", bad: true });
  }
  const dist = manhattan(attacker.x, attacker.y, target.x, target.y);
  if (dist >= 4) {
    hit -= 8;
    lines.push({ label: "Long shot", value: "-8%", bad: true });
  }
  hit = Math.max(5, Math.min(100, hit));

  let dmg = attacker.atk;
  if (opts.dmgScale) dmg = Math.round(dmg * opts.dmgScale);
  const dmgLines = [{ label: "Attack " + dmg + " vs defence " + target.def, value: "" }];
  dmg -= target.def;
  if (attackerTerr.elev > targetTerr.elev) {
    dmg += 2;
    dmgLines.push({ label: "High ground", value: "+2", good: true });
  }
  if (hasStatus(target, "marked")) {
    dmg += 3;
    dmgLines.push({ label: "Marked prey", value: "+3", good: true });
  }
  if (hasStatus(attacker, "blessed")) {
    dmg += 2;
    dmgLines.push({ label: "Blessed might", value: "+2", good: true });
  }
  if (flanked && attacker.cls === "scout") {
    dmg += 4;
    dmgLines.push({ label: "Backstab", value: "+4", good: true });
  }
  const ignites = attacker.fire && hasStatus(target, "oiled");
  if (ignites) {
    dmg += 6;
    dmgLines.push({ label: "Oil ignites!", value: "+6", good: true });
  }
  const guard = guardReduction(units, target);
  if (guard > 0) {
    dmg -= guard;
    dmgLines.push({ label: "Shield Wall guard", value: "-" + guard, bad: true });
  }
  dmg = Math.max(1, dmg);

  const crit = attacker.crit + (flanked ? 10 : 0);
  return {
    hit, dmg, crit, lines, dmgLines, ignites, flanked,
    lethal: dmg >= target.hp,
    counter: previewCounter(map, units, target, attacker),
  };
}

// Will the defender strike back? Only if the attacker stands in its reach.
function previewCounter(map, units, defender, attacker) {
  const dist = manhattan(defender.x, defender.y, attacker.x, attacker.y);
  if (dist < defender.rangeMin || dist > defender.rangeMax) return null;
  let hit = defender.acc;
  const terr = terrainAt(map, attacker.x, attacker.y);
  if (terr.cover > 0) hit -= terr.cover;
  const dmg = Math.max(1, Math.round((defender.atk - attacker.def) * 0.7));
  return { hit: Math.max(5, Math.min(100, hit)), dmg };
}

export function resolveAttack(rng, preview) {
  const roll = Math.floor(rng() * 100) + 1;
  if (roll > preview.hit) {
    const worst = preview.lines.filter((l) => l.bad)
      .sort((a, b) => parseInt(a.value) - parseInt(b.value))[0];
    return {
      hit: false, roll,
      reason: worst ? "Miss — " + worst.label.toLowerCase() : "Miss — the ash shifts",
    };
  }
  const crit = rng() * 100 < preview.crit;
  return {
    hit: true, roll, crit,
    dmg: crit ? Math.round(preview.dmg * 1.5) : preview.dmg,
    reason: crit ? "Critical!" : "",
  };
}
