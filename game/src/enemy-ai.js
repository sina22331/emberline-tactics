// Emberline — ash-wraith brains. Each wraith scores every hero it could
// reach and strike this turn (kills first, then the wounded, then the
// lantern-bearers), walks the best path, and attacks. The same scoring
// drives the intent telegraphs shown during the player phase, so what the
// icon promises is what the wraith tries to do.

import { moveRange, manhattan, key } from "./pathfinding.js";
import { previewAttack, hasStatus } from "./combat-preview.js";
import { terrainAt } from "./maps-and-terrain.js";

function effectiveMove(unit) {
  return Math.max(1, unit.move - (hasStatus(unit, "pinned") ? 3 : 0));
}

// Best (destination, target) pair for one wraith, or a step toward the
// nearest hero when nothing is in reach yet.
export function planEnemy(map, units, foe) {
  const heroes = units.filter((u) => u.team === "hero" && u.hp > 0);
  if (!heroes.length) return null;
  const range = moveRange(map, units, foe, effectiveMove(foe));
  let best = null;

  for (const node of range.values()) {
    const ghost = { ...foe, x: node.x, y: node.y };
    for (const hero of heroes) {
      const dist = manhattan(node.x, node.y, hero.x, hero.y);
      if (dist < foe.rangeMin || dist > foe.rangeMax) continue;
      const preview = previewAttack(map, units, ghost, hero);
      let score = preview.dmg * (preview.hit / 100);
      if (preview.lethal) score += 60;
      score += (1 - hero.hp / hero.maxHp) * 14;          // finish the wounded
      if (hero.cls === "cleric") score += 9;              // silence the mender
      if (hero.cls === "pyre") score += 6;
      if (terrainAt(map, node.x, node.y).cover > 0) score += 3;
      if (terrainAt(map, node.x, node.y).elev > 0) score += 3;
      score -= node.cost * 0.4;
      if (!best || score > best.score) {
        best = { score, destX: node.x, destY: node.y, target: hero, range };
      }
    }
  }
  if (best) return best;

  // Nothing in reach: close on the nearest hero, preferring cover.
  const nearest = heroes.sort((a, b) =>
    manhattan(foe.x, foe.y, a.x, a.y) - manhattan(foe.x, foe.y, b.x, b.y))[0];
  let bestStep = null;
  for (const node of range.values()) {
    const dist = manhattan(node.x, node.y, nearest.x, nearest.y);
    let score = -dist * 2 - node.cost * 0.3;
    if (terrainAt(map, node.x, node.y).cover > 0) score += 2;
    if (terrainAt(map, node.x, node.y).burn) score -= 8;
    if (!bestStep || score > bestStep.score) {
      bestStep = { score, destX: node.x, destY: node.y, target: null, range };
    }
  }
  if (bestStep) bestStep.advanceTarget = nearest;
  return bestStep || { destX: foe.x, destY: foe.y, target: null, range, advanceTarget: nearest };
}

// Refresh every wraith's telegraphed intent for the player phase.
export function refreshIntents(map, units) {
  for (const foe of units.filter((u) => u.team === "foe" && u.hp > 0)) {
    const plan = planEnemy(map, units, foe);
    foe.intent = plan && plan.target
      ? { targetName: plan.target.name, targetKey: plan.target.key, advanceName: null }
      : { targetName: null, targetKey: null,
          advanceName: plan && plan.advanceTarget ? plan.advanceTarget.name : null,
          advanceKey: plan && plan.advanceTarget ? plan.advanceTarget.key : null };
  }
}

export { effectiveMove, key };
