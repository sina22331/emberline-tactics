// Emberline — the five lantern-keeper classes, the ash-wraith bestiary,
// the nine abilities, and the relic gear the warband carries between maps.
// Pure data: no rendering, no state. Everything else reads from here.

export const CLASSES = {
  warden: {
    id: "warden", name: "Warden", role: "Shield of the line",
    hp: 34, atk: 9, def: 4, move: 4, speed: 5, acc: 88, crit: 5,
    rangeMin: 1, rangeMax: 1, weapon: "Oathblade", fire: false,
    cloak: "#3d5a80", trim: "#e8c15a", skin: "#d9a877",
    blurb: "Holds the choke point. Allies beside her take less harm.",
    abilities: ["shieldWall"],
  },
  archer: {
    id: "archer", name: "Archer", role: "Eyes of the vale",
    hp: 22, atk: 9, def: 1, move: 5, speed: 8, acc: 86, crit: 15,
    rangeMin: 2, rangeMax: 4, weapon: "Yew longbow", fire: false,
    cloak: "#4a6741", trim: "#d8e6c3", skin: "#c98d5f",
    blurb: "Marks prey for the whole warband, then pins it in place.",
    abilities: ["markShot", "pinningShot"],
  },
  pyre: {
    id: "pyre", name: "Pyre-mage", role: "Keeper of the flame",
    hp: 20, atk: 11, def: 0, move: 4, speed: 6, acc: 84, crit: 10,
    rangeMin: 2, rangeMax: 3, weapon: "Ember bolt", fire: true,
    cloak: "#8c3b2e", trim: "#ffb347", skin: "#e0b48c",
    blurb: "Soaks wraiths in lantern oil, then sets the oil alight.",
    abilities: ["oilFlask", "cinderNova"],
  },
  scout: {
    id: "scout", name: "Scout", role: "Knife in the ash",
    hp: 24, atk: 8, def: 2, move: 7, speed: 10, acc: 90, crit: 20,
    rangeMin: 1, rangeMax: 1, weapon: "Ash dagger", fire: false,
    cloak: "#5b4a68", trim: "#cfc4e8", skin: "#b97f52",
    blurb: "Fastest feet in the vale. Shoves wraiths into river and vent.",
    abilities: ["shove"],
  },
  cleric: {
    id: "cleric", name: "Cleric", role: "Bearer of the standard",
    hp: 24, atk: 7, def: 2, move: 5, speed: 7, acc: 85, crit: 5,
    rangeMin: 1, rangeMax: 2, weapon: "Radiant smite", fire: false,
    cloak: "#e6ddc8", trim: "#c9973f", skin: "#d9a877",
    blurb: "Mends wounds, blesses aim, blinds the ash with lantern light.",
    abilities: ["mend", "bless", "lanternFlare"],
  },
};

export const HEROES = [
  { key: "brann", name: "Brann", cls: "warden" },
  { key: "sella", name: "Sella", cls: "archer" },
  { key: "odric", name: "Odric", cls: "pyre" },
  { key: "wren", name: "Wren", cls: "scout" },
  { key: "mira", name: "Mira", cls: "cleric" },
];

export const ENEMIES = {
  husk: {
    id: "husk", name: "Ash Husk", role: "Shambling remnant",
    hp: 18, atk: 8, def: 1, move: 4, speed: 4, acc: 80, crit: 5,
    rangeMin: 1, rangeMax: 1, weapon: "Raking claws", fire: false, xp: 30,
    cloak: "#4a4442", trim: "#9a8f85", skin: "#8d857c",
    blurb: "Slow, numerous, and hungry for lantern light.",
  },
  spitter: {
    id: "spitter", name: "Cinder Spitter", role: "Ranged ash",
    hp: 15, atk: 8, def: 0, move: 4, speed: 6, acc: 82, crit: 5,
    rangeMin: 2, rangeMax: 3, weapon: "Cinder spit", fire: true, xp: 40,
    cloak: "#6b4a35", trim: "#ff8c42", skin: "#a08b74",
    blurb: "Lobs burning cinders from behind the husk line.",
  },
  brute: {
    id: "brute", name: "Ashen Brute", role: "Wall of slag",
    hp: 38, atk: 12, def: 3, move: 3, speed: 3, acc: 78, crit: 5,
    rangeMin: 1, rangeMax: 1, weapon: "Slag maul", fire: false, xp: 70,
    cloak: "#3a3436", trim: "#c2543a", skin: "#7a6f66",
    blurb: "Too heavy to shove. Crack its guard with a mark first.",
    shoveResist: true,
  },
  shade: {
    id: "shade", name: "Vale Shade", role: "Flanking terror",
    hp: 16, atk: 10, def: 0, move: 7, speed: 11, acc: 88, crit: 20,
    rangeMin: 1, rangeMax: 1, weapon: "Grave knife", fire: false, xp: 55,
    cloak: "#2e2a3a", trim: "#8f7fd8", skin: "#b8b0c8",
    blurb: "Circles wide and strikes the lantern-bearers first.",
  },
  cantor: {
    id: "cantor", name: "The Ashen Cantor", role: "Voice of the ash",
    hp: 62, atk: 13, def: 3, move: 4, speed: 7, acc: 86, crit: 10,
    rangeMin: 1, rangeMax: 3, weapon: "Ashen hymn", fire: true, xp: 200,
    cloak: "#241f2e", trim: "#e04f3a", skin: "#cbb8a8",
    blurb: "Its hymn sets the whole vale smouldering. End the song.",
    boss: true, shoveResist: true,
  },
};

// The nine abilities. `target` says what the player clicks after choosing it:
// enemy / ally / self / none (immediate). Cooldowns tick at the owner's phase.
export const ABILITIES = {
  shieldWall: {
    id: "shieldWall", name: "Shield Wall", target: "none", cooldown: 3,
    desc: "Guard: you and adjacent allies take 4 less damage until your next turn.",
  },
  markShot: {
    id: "markShot", name: "Mark Shot", target: "enemy", cooldown: 2,
    rangeMin: 2, rangeMax: 4,
    desc: "No damage. Marked foe: +20% to be hit, +3 damage taken, 2 turns.",
  },
  pinningShot: {
    id: "pinningShot", name: "Pinning Shot", target: "enemy", cooldown: 3,
    rangeMin: 2, rangeMax: 4, dmgScale: 0.6,
    desc: "Light shot that pins: foe loses 3 move next turn.",
  },
  oilFlask: {
    id: "oilFlask", name: "Oil Flask", target: "enemy", cooldown: 2,
    rangeMin: 1, rangeMax: 3,
    desc: "Soak a foe (and splash its neighbours) in lantern oil for 2 turns.",
  },
  cinderNova: {
    id: "cinderNova", name: "Cinder Nova", target: "none", cooldown: 4,
    desc: "Fire burst: every adjacent foe takes 7 fire damage. Ignites oil.",
  },
  shove: {
    id: "shove", name: "Shove", target: "enemy", cooldown: 1,
    rangeMin: 1, rangeMax: 1,
    desc: "Push a foe 1 tile. River +8, ember vent +6, wall +4 damage.",
  },
  mend: {
    id: "mend", name: "Mend", target: "ally", cooldown: 1,
    rangeMin: 1, rangeMax: 3,
    desc: "Restore 12 HP to an ally within 3 tiles.",
  },
  bless: {
    id: "bless", name: "Bless", target: "ally", cooldown: 3,
    rangeMin: 1, rangeMax: 3,
    desc: "Ally gains +15% hit and +2 damage for 2 turns.",
  },
  lanternFlare: {
    id: "lanternFlare", name: "Lantern Flare", target: "none", cooldown: 4,
    desc: "Blinding light: foes within 2 tiles suffer -30% hit for 1 turn.",
  },
};

export const GEAR = [
  { id: "emberCharm", name: "Ember Charm", desc: "+2 damage", stat: "atk", amount: 2 },
  { id: "oakHeart", name: "Oakheart Sigil", desc: "+8 max HP", stat: "hp", amount: 8 },
  { id: "swiftBoots", name: "Ashwalker Boots", desc: "+1 move", stat: "move", amount: 1 },
  { id: "keenEye", name: "Keen-eye Lens", desc: "+8% hit", stat: "acc", amount: 8 },
  { id: "ironWeave", name: "Ironweave Cloak", desc: "+2 defence", stat: "def", amount: 2 },
  { id: "shrineBell", name: "Shrine Bell", desc: "+1 range", stat: "rangeMax", amount: 1 },
];

export function classOf(unit) {
  return unit.team === "hero" ? CLASSES[unit.cls] : ENEMIES[unit.cls];
}
