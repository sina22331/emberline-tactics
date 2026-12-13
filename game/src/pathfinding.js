// Emberline — grid movement: Dijkstra move ranges with terrain costs,
// path reconstruction for the slide animation, and Manhattan range tiles.

import { COLS, ROWS, terrainAt } from "./maps-and-terrain.js";

export const key = (x, y) => x + "," + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Every tile `unit` can reach this turn: map of "x,y" -> {cost, prev}.
// Friendly units may be passed through but not stopped on; foes block fully.
export function moveRange(map, units, unit, budget) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { cost: 0, prev: null, x: unit.x, y: unit.y }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terr = terrainAt(map, nx, ny);
      if (!terr.pass) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.team !== unit.team) continue;
      const cost = cur.cost + terr.cost;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { cost, prev: key(cur.x, cur.y), x: nx, y: ny });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Cannot end the move standing on a friendly unit.
  for (const [k, node] of [...best]) {
    if (k === start) continue;
    const occupant = unitAt(units, node.x, node.y);
    if (occupant) best.delete(k);
  }
  return best;
}

export function pathTo(range, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && range.has(k)) {
    const node = range.get(k);
    path.unshift({ x: node.x, y: node.y });
    k = node.prev;
  }
  return path;
}

// Tiles an attack or ability can reach from (x, y): a Manhattan ring.
// Hills extend ranged reach by one — high ground sees further.
export function rangeTiles(map, x, y, rangeMin, rangeMax) {
  const bonus = terrainAt(map, x, y).elev > 0 && rangeMax > 1 ? 1 : 0;
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= rangeMin && d <= rangeMax + bonus) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

export function effectiveRangeMax(map, unit) {
  const bonus = terrainAt(map, unit.x, unit.y).elev > 0 && unit.rangeMax > 1 ? 1 : 0;
  return unit.rangeMax + bonus;
}
