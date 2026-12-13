// Emberline — terrain rules, the six hand-made campaign maps, and the
// endless-skirmish generator. Maps are 12x9 string grids; one char per tile.

export const COLS = 12;
export const ROWS = 9;

export const TERRAIN = {
  ".": { name: "Ashen grass", cost: 1, cover: 0, elev: 0, pass: true,
         note: "Open ground." },
  "f": { name: "Pinewood", cost: 2, cover: 20, elev: 0, pass: true,
         note: "Cover: attackers suffer -20% hit." },
  "h": { name: "Hill", cost: 2, cover: 0, elev: 1, pass: true,
         note: "High ground: +15% hit, +2 damage, +1 range." },
  "~": { name: "River", cost: 99, cover: 0, elev: 0, pass: false, hazard: 8,
         note: "Impassable. Shoved in: 8 damage." },
  "=": { name: "Bridge", cost: 1, cover: 0, elev: 0, pass: true,
         note: "A plank bridge. A fine choke point." },
  "r": { name: "Ruins", cost: 2, cover: 10, elev: 0, pass: true,
         note: "Broken stone: -10% to be hit here." },
  "s": { name: "Ember shrine", cost: 1, cover: 0, elev: 0, pass: true, heal: 5,
         note: "Heals 5 HP and blesses aim at turn start." },
  "v": { name: "Ember vent", cost: 2, cover: 0, elev: 0, pass: true, hazard: 6, burn: 4,
         note: "Burns for 4 at turn start. Shoved in: +6." },
  "#": { name: "Slag rock", cost: 99, cover: 0, elev: 0, pass: false, hazard: 4,
         note: "Solid slag. Shoved into it: 4 damage." },
};

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TERRAIN["#"];
  return TERRAIN[map.grid[y][x]] || TERRAIN["."];
}
export function tileChar(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return "#";
  return map.grid[y][x];
}

// Hero spawn order is always Brann, Sella, Odric, Wren, Mira.
export const CAMPAIGN = [
  {
    id: "ford", name: "1 · Lantern Ford", sub: "Hold the bridge",
    objective: "Defeat every ash-wraith",
    intro: "The wraiths come for the ford lanterns. Hold the bridge.",
    grid: [
      "....f~~.....",
      "..f...~~..f.",
      ".....f~~....",
      ".h....~~.r..",
      "......==....",
      "..r...~~..h.",
      "....f.~~....",
      ".f....~~.f..",
      "....s.~~....",
    ],
    heroes: [[1, 3], [0, 2], [0, 5], [2, 4], [1, 6]],
    foes: [["husk", 8, 3], ["husk", 9, 5], ["husk", 8, 6], ["spitter", 10, 4], ["husk", 10, 2]],
  },
  {
    id: "pinewood", name: "2 · Pinewood Ambush", sub: "Shades in the trees",
    objective: "Defeat every ash-wraith",
    intro: "Shades nest in the pines. Forest cover cuts both ways.",
    grid: [
      ".ff....ff...",
      "ff..hh...f..",
      ".f..hh..ff..",
      "....rr...f..",
      "..f.rr....h.",
      ".ff....ff...",
      "f...s....ff.",
      "..ff...f....",
      "....f....f..",
    ],
    heroes: [[1, 4], [0, 3], [0, 6], [2, 5], [1, 7]],
    foes: [["shade", 9, 2], ["shade", 10, 6], ["husk", 8, 4], ["husk", 9, 5], ["spitter", 11, 4], ["husk", 7, 1]],
  },
  {
    id: "ruins", name: "3 · Ruins of Ael", sub: "The brute wakes",
    objective: "Defeat every ash-wraith",
    intro: "Something heavy stirs in the old stones. Mark it, oil it, burn it.",
    grid: [
      "..rr....rr..",
      ".r..ff....r.",
      "....ff..h...",
      ".h...rr.....",
      ".....rr..v..",
      "..v......r..",
      "....ff......",
      ".r..ff...h..",
      "..s....rr...",
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [2, 5], [1, 8]],
    foes: [["brute", 9, 4], ["husk", 8, 2], ["husk", 8, 6], ["spitter", 11, 3], ["spitter", 11, 6], ["shade", 10, 8]],
  },
  {
    id: "vents", name: "4 · The Ember Vents", sub: "Mind the ground",
    objective: "Defeat every ash-wraith",
    intro: "The vale breathes fire here. Shove them onto the vents.",
    grid: [
      "....v....v..",
      ".f.....f....",
      "...vv....h..",
      "..h...v.....",
      "....f...vv..",
      ".v....f.....",
      ".....h...v..",
      "..f......f..",
      "....s...v...",
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [2, 3], [1, 7]],
    foes: [["husk", 8, 3], ["husk", 9, 5], ["brute", 10, 4], ["spitter", 11, 2], ["shade", 9, 7], ["husk", 7, 6], ["spitter", 11, 7]],
  },
  {
    id: "causeway", name: "5 · The Long Causeway", sub: "Two bridges, one line",
    objective: "Defeat every ash-wraith",
    intro: "Two crossings, one warband. Split the line and trust the shrine.",
    grid: [
      "...~~....f..",
      ".f.~~..h....",
      "...==.......",
      "..h~~...rr..",
      "s..~~...rr..",
      "...~~....h..",
      ".f.==...f...",
      "....~~......",
      "..f.~~...s..",
    ],
    heroes: [[1, 2], [0, 1], [0, 6], [1, 5], [0, 4]],
    foes: [["brute", 8, 2], ["husk", 7, 4], ["husk", 9, 6], ["shade", 10, 3], ["shade", 10, 7], ["spitter", 11, 5], ["husk", 8, 8]],
  },
  {
    id: "cantor", name: "6 · The Ashen Cantor", sub: "End the song",
    objective: "Silence the Ashen Cantor",
    intro: "The Cantor sings the vale to ash. Every lantern, together, now.",
    grid: [
      ".f...rr...f.",
      "....r..r....",
      "..h..ss..h..",
      ".....vv.....",
      ".r...vv...r.",
      ".....ff.....",
      "..h......h..",
      ".f...rr...f.",
      "....s....s..",
    ],
    heroes: [[2, 7], [1, 6], [1, 8], [3, 6], [2, 8]],
    foes: [["cantor", 6, 1], ["brute", 5, 3], ["brute", 7, 3], ["shade", 3, 2], ["shade", 9, 2], ["spitter", 4, 1], ["spitter", 8, 1]],
  },
];

// Endless skirmish: a fresh vale each wave, wraiths scaling with the wave.
export function skirmishMap(rng, wave) {
  const grid = [];
  for (let y = 0; y < ROWS; y++) {
    let row = "";
    for (let x = 0; x < COLS; x++) {
      const r = rng();
      if (x < 3 || x > 8) row += r < 0.10 ? "f" : r < 0.14 ? "h" : ".";
      else row += r < 0.14 ? "f" : r < 0.20 ? "h" : r < 0.25 ? "r" : r < 0.29 ? "v" : ".";
    }
    grid.push(row);
  }
  const put = (x, y, ch) => { grid[y] = grid[y].slice(0, x) + ch + grid[y].slice(x + 1); };
  put(5, 4, "s");
  const heroes = [[1, 3], [0, 2], [0, 6], [2, 4], [1, 5]];
  for (const [x, y] of heroes) put(x, y, ".");
  const kinds = ["husk", "husk", "spitter", "shade", "husk", "brute"];
  const count = Math.min(5 + wave, 10);
  const foes = [];
  let guard = 0;
  while (foes.length < count && guard++ < 200) {
    const x = 8 + Math.floor(rng() * 4);
    const y = Math.floor(rng() * ROWS);
    if (foes.some((f) => f[1] === x && f[2] === y)) continue;
    put(x, y, ".");
    foes.push([kinds[Math.floor(rng() * kinds.length)], x, y]);
  }
  if (wave % 3 === 0) foes.push(["cantor", 11, 4]);
  return {
    id: "skirmish" + wave, name: "Skirmish · Wave " + wave,
    sub: "Endless ash", objective: "Survive wave " + wave,
    intro: "The ash keeps coming. How many waves can the lanterns hold?",
    grid, heroes, foes, wave,
  };
}
