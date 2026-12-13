// Emberline — the warband between battles: roster, levels, relic gear,
// campaign progress, and turning roster entries into battlefield units.
// Fallen heroes are never lost for good: they return wounded next map.

import { CLASSES, ENEMIES, GEAR, HEROES } from "./classes-and-enemies.js";

export function freshRoster() {
  return HEROES.map((h) => ({
    key: h.key, name: h.name, cls: h.cls,
    level: 1, xp: 0, gear: null, wounded: false, kills: 0,
  }));
}

export const xpForLevel = (level) => 80 + (level - 1) * 60;

// Stats for a roster hero at their level, with gear folded in.
export function heroStats(entry) {
  const base = CLASSES[entry.cls];
  const lv = entry.level - 1;
  const stats = {
    hp: base.hp + lv * 4,
    atk: base.atk + Math.floor(lv * 1.2),
    def: base.def + Math.floor(lv / 2),
    move: base.move,
    speed: base.speed,
    acc: base.acc + lv,
    crit: base.crit,
    rangeMin: base.rangeMin,
    rangeMax: base.rangeMax,
  };
  if (entry.gear) {
    const gear = GEAR.find((g) => g.id === entry.gear);
    if (gear) stats[gear.stat] += gear.amount;
  }
  if (entry.wounded) stats.move = Math.max(3, stats.move - 1);
  return stats;
}

let unitSeq = 0;
export function spawnHero(entry, x, y) {
  const base = CLASSES[entry.cls];
  const stats = heroStats(entry);
  return {
    uid: ++unitSeq, team: "hero", key: entry.key, name: entry.name, cls: entry.cls,
    role: base.role, weapon: base.weapon, fire: base.fire,
    cloak: base.cloak, trim: base.trim, skin: base.skin,
    x, y, px: x, py: y, ...stats, maxHp: stats.hp,
    moved: false, acted: false, statuses: [], cooldowns: {}, flash: 0, lunge: 0,
  };
}

export function spawnEnemy(kind, x, y, waveScale = 0) {
  const base = ENEMIES[kind];
  const hp = base.hp + waveScale * 3;
  return {
    uid: ++unitSeq, team: "foe", key: kind, name: base.name, cls: kind,
    role: base.role, weapon: base.weapon, fire: base.fire,
    cloak: base.cloak, trim: base.trim, skin: base.skin,
    x, y, px: x, py: y,
    hp, maxHp: hp, atk: base.atk + Math.floor(waveScale / 2), def: base.def,
    move: base.move, speed: base.speed, acc: base.acc, crit: base.crit,
    rangeMin: base.rangeMin, rangeMax: base.rangeMax, xp: base.xp,
    moved: false, acted: false, statuses: [], cooldowns: {}, flash: 0, lunge: 0,
    intent: null,
  };
}

// Award XP after a battle; returns the list of level-ups for the victory card.
export function awardXp(roster, xpPool, fallenKeys) {
  const events = [];
  for (const entry of roster) {
    const share = fallenKeys.includes(entry.key) ? Math.floor(xpPool / 2) : xpPool;
    entry.xp += share;
    entry.wounded = fallenKeys.includes(entry.key);
    while (entry.xp >= xpForLevel(entry.level)) {
      entry.xp -= xpForLevel(entry.level);
      entry.level += 1;
      events.push({ name: entry.name, cls: entry.cls, level: entry.level });
    }
  }
  return events;
}

// One relic per cleared map, handed to the hero who can use it best.
export function awardGear(roster, mapIndex) {
  const gear = GEAR[mapIndex % GEAR.length];
  const order = ["warden", "archer", "pyre", "scout", "cleric"];
  const candidates = roster
    .filter((e) => !e.gear)
    .sort((a, b) => order.indexOf(a.cls) - order.indexOf(b.cls));
  const holder = candidates[0] || roster[mapIndex % roster.length];
  holder.gear = gear.id;
  return { gear, holder: holder.name };
}

export function gearOf(entry) {
  return entry.gear ? GEAR.find((g) => g.id === entry.gear) : null;
}
