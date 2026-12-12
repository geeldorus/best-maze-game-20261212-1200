// Seeded maze generation: a recursive-backtracker maze, braided with loops so a
// wrong turn costs time instead of ending the run, then doors, keys, shards,
// traps, timed gates, pickups and warden posts placed so the maze is always
// solvable — every key sits in the region reachable before its door.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function cellKey(x, y) { return x + ',' + y; }
export function edgeKey(x, y, dir) {
  // Canonical key for the edge leaving (x,y) in direction dir (0..3).
  if (dir === 1) return 'v' + (x + 1) + ',' + y;
  if (dir === 3) return 'v' + x + ',' + y;
  if (dir === 2) return 'h' + x + ',' + (y + 1);
  return 'h' + x + ',' + y;
}

function carveMaze(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !at(nx, ny).seen;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const next = at(cur.x + d.dx, cur.y + d.dy);
    cur.walls[d.wall] = false;
    next.walls[d.opp] = false;
    next.seen = true;
    stack.push(next);
  }
  return cells;
}

function braid(cells, cols, rows, rng, fraction) {
  const at = (x, y) => cells[y * cols + x];
  for (const c of cells) {
    const closed = DIRS.filter((d) => c.walls[d.wall] && c.x + d.dx >= 0 && c.y + d.dy >= 0 && c.x + d.dx < cols && c.y + d.dy < rows);
    const degree = 4 - DIRS.filter((d) => c.walls[d.wall]).length;
    if (degree <= 1 && closed.length && rng() < fraction) {
      const d = closed[Math.floor(rng() * closed.length)];
      c.walls[d.wall] = false;
      at(c.x + d.dx, c.y + d.dy).walls[d.opp] = false;
    }
  }
}

// Breadth-first distances over open edges; `blocked` is a Set of edgeKeys treated
// as shut (locked doors, closed gates), `extraOpen` edges forced open (hammered).
export function bfsDistances(maze, sx, sy, blocked, extraOpen) {
  const { cols, rows, cells } = maze;
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const prev = new Map();
  const queue = [[sx, sy]];
  let head = 0;
  while (head < queue.length) {
    const [x, y] = queue[head++];
    const cell = cells[y * cols + x];
    for (let di = 0; di < 4; di++) {
      const d = DIRS[di];
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ek = edgeKey(x, y, di);
      const open = extraOpen && extraOpen.has(ek) ? true : !cell.walls[d.wall] && !(blocked && blocked.has(ek));
      if (!open || dist.has(cellKey(nx, ny))) continue;
      dist.set(cellKey(nx, ny), dist.get(cellKey(x, y)) + 1);
      prev.set(cellKey(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  return { dist, prev };
}

export function pathTo(maze, sx, sy, tx, ty, blocked, extraOpen) {
  const { dist, prev } = bfsDistances(maze, sx, sy, blocked, extraOpen);
  if (!dist.has(cellKey(tx, ty))) return null;
  const path = [[tx, ty]];
  let cur = [tx, ty];
  while (!(cur[0] === sx && cur[1] === sy)) {
    cur = prev.get(cellKey(cur[0], cur[1]));
    path.push(cur);
  }
  return path.reverse();
}

const PICKUP_POOL = ['oil', 'hourglass', 'heart', 'chalk', 'compass', 'shield', 'veil',
  'frostBell', 'hammer', 'rune', 'mapInk', 'magnet', 'sunSeed', 'oil', 'chalk', 'shield'];
const UPGRADE_POOL = ['boots', 'lantern', 'satchel'];

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = level;
  const cells = carveMaze(cols, rows, rng);
  braid(cells, cols, rows, rng, level.braid);
  const maze = { cols, rows, cells, seed };
  const start = { x: 0, y: rows - 1 };
  const exit = { x: cols - 1, y: 0 };

  // Doors sit on the solution path, spaced apart; each key is placed in the
  // region reachable with that door (and every later door) still shut.
  const solution = pathTo(maze, start.x, start.y, exit.x, exit.y) || [];
  const doors = [];
  const doorEdges = new Set();
  const keyKinds = ['brass', 'silver', 'moon', 'star'];
  for (let i = 0; i < level.doors; i++) {
    const atFrac = (i + 1) / (level.doors + 1);
    let idx = Math.min(solution.length - 2, Math.max(1, Math.floor(solution.length * atFrac)));
    while (idx < solution.length - 1) {
      const [x, y] = solution[idx];
      const [nx, ny] = solution[idx + 1];
      const di = DIRS.findIndex((d) => d.dx === nx - x && d.dy === ny - y);
      const ek = edgeKey(x, y, di);
      if (!doorEdges.has(ek)) {
        doorEdges.add(ek);
        doors.push({ edge: ek, x, y, dir: di, kind: keyKinds[i % 4], open: false });
        break;
      }
      idx++;
    }
  }

  const occupied = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const pickCell = (candidates) => {
    const free = candidates.filter(([x, y]) => !occupied.has(cellKey(x, y)));
    if (!free.length) return null;
    const [x, y] = free[Math.floor(rng() * free.length)];
    occupied.add(cellKey(x, y));
    return { x, y };
  };
  const allCells = cells.map((c) => [c.x, c.y]);
  const deadEnds = cells.filter((c) => DIRS.filter((d) => !c.walls[d.wall]).length === 1).map((c) => [c.x, c.y]);

  const items = [];
  // Keys: reachable region with all not-yet-opened doors shut, preferring dead ends.
  const shut = new Set(doorEdges);
  for (const door of doors) {
    const { dist } = bfsDistances(maze, start.x, start.y, shut);
    const reachable = allCells.filter(([x, y]) => dist.has(cellKey(x, y)) && dist.get(cellKey(x, y)) > 2);
    const dead = deadEnds.filter(([x, y]) => dist.has(cellKey(x, y)));
    const spot = pickCell(dead.length && rng() < 0.8 ? dead : reachable) || pickCell(reachable);
    if (spot) items.push({ kind: door.kind + 'Key', x: spot.x, y: spot.y, taken: false });
    shut.delete(door.edge);
  }
  // Shards: far from the start, favouring dead ends — worth the detour.
  const { dist: distAll } = bfsDistances(maze, start.x, start.y);
  const far = allCells.filter(([x, y]) => (distAll.get(cellKey(x, y)) || 0) > (cols + rows) / 3);
  for (let i = 0; i < level.shards; i++) {
    const spot = pickCell(rng() < 0.7 ? deadEnds.filter(([x, y]) => far.some(([fx, fy]) => fx === x && fy === y)) : far) || pickCell(far);
    if (spot) items.push({ kind: 'shard', x: spot.x, y: spot.y, taken: false });
  }
  // One permanent upgrade per maze from level 2 on, then the tool pool.
  if (level.id !== 1) {
    const spot = pickCell(deadEnds) || pickCell(far);
    if (spot) items.push({ kind: UPGRADE_POOL[(level.id + seed) % 3], x: spot.x, y: spot.y, taken: false });
  }
  for (let i = items.length; i < level.pickups + level.doors + level.shards; i++) {
    const spot = pickCell(rng() < 0.55 ? deadEnds : allCells);
    if (!spot) break;
    items.push({ kind: PICKUP_POOL[Math.floor(rng() * PICKUP_POOL.length)], x: spot.x, y: spot.y, taken: false });
  }

  // Traps on corridors (never on start/exit/item cells).
  const traps = [];
  const trapKinds = ['thorn', 'ember', 'snare'];
  for (let i = 0; i < level.traps; i++) {
    const spot = pickCell(allCells.filter(([x, y]) => (distAll.get(cellKey(x, y)) || 0) > 4));
    if (spot) traps.push({ kind: trapKinds[i % 3], x: spot.x, y: spot.y, phase: rng() * 4 });
  }

  // Timed portcullises on loop edges off the solution path, so a shut gate
  // reroutes you rather than sealing the maze.
  const solutionEdges = new Set();
  for (let i = 0; i + 1 < solution.length; i++) {
    const [x, y] = solution[i]; const [nx, ny] = solution[i + 1];
    solutionEdges.add(edgeKey(x, y, DIRS.findIndex((d) => d.dx === nx - x && d.dy === ny - y)));
  }
  const gateCandidates = [];
  for (const c of cells) for (let di = 0; di < 4; di++) {
    const d = DIRS[di];
    if (c.walls[d.wall]) continue;
    const ek = edgeKey(c.x, c.y, di);
    if (!solutionEdges.has(ek) && !doorEdges.has(ek) && (di === 1 || di === 2)) gateCandidates.push({ edge: ek, x: c.x, y: c.y, dir: di });
  }
  const gates = [];
  for (let i = 0; i < level.gates && gateCandidates.length; i++) {
    const g = gateCandidates.splice(Math.floor(rng() * gateCandidates.length), 1)[0];
    gates.push({ ...g, period: 7 + rng() * 4, phase: rng() * 7 });
  }

  // Warden posts: far from the start, spread apart, each with patrol waypoints.
  const posts = [];
  const farCells = allCells.filter(([x, y]) => (distAll.get(cellKey(x, y)) || 0) > (cols + rows) / 2.4);
  for (let i = 0; i < level.wardens; i++) {
    const spread = farCells.filter(([x, y]) => posts.every((p) => Math.abs(p.x - x) + Math.abs(p.y - y) > 6));
    const spot = pickCell(spread.length ? spread : farCells);
    if (!spot) break;
    const waypoints = [];
    for (let w = 0; w < 4; w++) {
      const wx = Math.max(0, Math.min(cols - 1, spot.x + Math.floor(rng() * 11) - 5));
      const wy = Math.max(0, Math.min(rows - 1, spot.y + Math.floor(rng() * 9) - 4));
      waypoints.push([wx, wy]);
    }
    posts.push({ x: spot.x, y: spot.y, waypoints });
  }

  return { ...maze, start, exit, doors, items, traps, gates, posts, solutionLength: solution.length };
}

export function gateIsOpen(gate, t) {
  return ((t + gate.phase) % gate.period) < gate.period * 0.55;
}
