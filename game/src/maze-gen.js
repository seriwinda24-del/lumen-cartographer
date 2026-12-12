// Labyrinth generation: recursive-backtracker maze, braided loops, then fair placement
// of the moon-gate, ink vials in dead ends, brass keys, locked shortcut gates and braziers.
import { makeRng, rngInt, shuffle } from './rng.js';

export const DIR = {
  N: { dx: 0, dy: -1, bit: 1, opposite: 'S' },
  E: { dx: 1, dy: 0, bit: 2, opposite: 'W' },
  S: { dx: 0, dy: 1, bit: 4, opposite: 'N' },
  W: { dx: -1, dy: 0, bit: 8, opposite: 'E' },
};
export const DIR_NAMES = Object.keys(DIR);

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function edgeKey(x, y, dirName) {
  // One canonical key per shared edge, whichever side asks.
  if (dirName === 'E') return `${x},${y},E`;
  if (dirName === 'W') return `${x - 1},${y},E`;
  if (dirName === 'S') return `${x},${y},S`;
  return `${x},${y - 1},S`;
}
export function hasWall(maze, x, y, dirName) {
  return (maze.walls[cellIndex(maze, x, y)] & DIR[dirName].bit) !== 0;
}
export function gateOn(maze, x, y, dirName) { return maze.gates.get(edgeKey(x, y, dirName)) || null; }
export function canPass(maze, x, y, dirName, { throughGates = false } = {}) {
  const d = DIR[dirName];
  if (!inBounds(maze, x + d.dx, y + d.dy) || hasWall(maze, x, y, dirName)) return false;
  const gate = gateOn(maze, x, y, dirName);
  return !gate || gate.open || throughGates;
}
export function openNeighbours(maze, x, y, options) {
  return DIR_NAMES.filter((name) => canPass(maze, x, y, name, options))
    .map((name) => ({ x: x + DIR[name].dx, y: y + DIR[name].dy, dir: name }));
}
export function degree(maze, x, y) { return openNeighbours(maze, x, y, { throughGates: true }).length; }

function carvePassage(maze, x, y, dirName) {
  const d = DIR[dirName];
  maze.walls[cellIndex(maze, x, y)] &= ~d.bit;
  maze.walls[cellIndex(maze, x + d.dx, y + d.dy)] &= ~DIR[d.opposite].bit;
}

function carvePerfectMaze(maze, rng) {
  const visited = new Uint8Array(maze.cols * maze.rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIR_NAMES.filter((name) => {
      const nx = cell.x + DIR[name].dx, ny = cell.y + DIR[name].dy;
      return inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const dirName = options[rngInt(rng, options.length)];
    carvePassage(maze, cell.x, cell.y, dirName);
    const next = { x: cell.x + DIR[dirName].dx, y: cell.y + DIR[dirName].dy };
    visited[cellIndex(maze, next.x, next.y)] = 1;
    stack.push(next);
  }
}

// Braiding knocks extra walls down so the maze has loops: shortcuts worth locking,
// and escape routes when a shade corners you. Returns the loop edges it opened.
function braidLoops(maze, rng, wanted) {
  const candidates = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    for (const name of ['E', 'S']) {
      const nx = x + DIR[name].dx, ny = y + DIR[name].dy;
      if (inBounds(maze, nx, ny) && hasWall(maze, x, y, name)) candidates.push({ x, y, dir: name });
    }
  }
  shuffle(rng, candidates);
  const opened = [];
  for (const edge of candidates) {
    if (opened.length >= wanted) break;
    // Prefer knocking through between two corridors, not into a dead end's back.
    if (degree(maze, edge.x, edge.y) < 2) continue;
    carvePassage(maze, edge.x, edge.y, edge.dir);
    opened.push(edge);
  }
  return opened;
}

export function distancesFrom(maze, start, options) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const next of openNeighbours(maze, cell.x, cell.y, options)) {
      const i = cellIndex(maze, next.x, next.y);
      if (dist[i] === -1) { dist[i] = dist[cellIndex(maze, cell.x, cell.y)] + 1; queue.push(next); }
    }
  }
  return dist;
}

function farthestCell(maze, dist, taken) {
  let best = null, bestDist = -1;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const d = dist[cellIndex(maze, x, y)];
    if (d > bestDist && !taken.has(`${x},${y}`)) { bestDist = d; best = { x, y }; }
  }
  return best;
}

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const maze = {
    cols: level.cols, rows: level.rows,
    walls: new Uint8Array(level.cols * level.rows).fill(15),
    gates: new Map(), start: { x: 0, y: level.rows - 1 }, exit: null,
    ink: [], keys: [], braziers: [], shadeSpawns: [], solutionLength: 0,
  };
  carvePerfectMaze(maze, rng);
  const loopEdges = braidLoops(maze, rng, level.loops);

  // The moon-gate sits at the far end of the longest honest walk from the start.
  const fromStart = distancesFrom(maze, maze.start, { throughGates: true });
  const taken = new Set([`${maze.start.x},${maze.start.y}`]);
  maze.exit = farthestCell(maze, fromStart, taken);
  maze.solutionLength = fromStart[cellIndex(maze, maze.exit.x, maze.exit.y)];
  taken.add(`${maze.exit.x},${maze.exit.y}`);

  // Dead ends pay: ink vials wait where a wrong turn ends, keys deeper still.
  const deadEnds = [];
  const junctions = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (taken.has(`${x},${y}`)) continue;
    const deg = degree(maze, x, y);
    if (deg === 1) deadEnds.push({ x, y, dist: fromStart[cellIndex(maze, x, y)] });
    if (deg >= 3) junctions.push({ x, y, dist: fromStart[cellIndex(maze, x, y)] });
  }
  deadEnds.sort((a, b) => b.dist - a.dist);
  const keySpots = deadEnds.slice(0, Math.max(level.keys * 3, level.keys));
  shuffle(rng, keySpots);
  for (const spot of keySpots.slice(0, level.keys)) {
    maze.keys.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(`${spot.x},${spot.y}`);
  }
  // A handful of vials, spread through the dead ends: each one is a deliberate detour.
  const inkPool = deadEnds.filter((spot) => !taken.has(`${spot.x},${spot.y}`));
  shuffle(rng, inkPool);
  inkPool.sort((a, b) => b.dist - a.dist);
  const stride = Math.max(1, Math.floor(inkPool.length / Math.max(1, level.ink)));
  for (let i = 0; i < inkPool.length && maze.ink.length < level.ink; i += stride) {
    const spot = inkPool[i];
    maze.ink.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(`${spot.x},${spot.y}`);
  }

  // Locked gates guard braided shortcuts only, so the chart is always solvable keyless;
  // a key turns a long detour into a short one. That is the route decision.
  shuffle(rng, loopEdges);
  for (const edge of loopEdges.slice(0, level.keys)) {
    maze.gates.set(edgeKey(edge.x, edge.y, edge.dir), { x: edge.x, y: edge.y, dir: edge.dir, open: false });
  }

  shuffle(rng, junctions);
  for (const spot of junctions) {
    if (maze.braziers.length >= level.braziers) break;
    if (spot.dist < 4 || taken.has(`${spot.x},${spot.y}`)) continue;
    if (maze.braziers.some((b) => Math.abs(b.x - spot.x) + Math.abs(b.y - spot.y) < 6)) continue;
    maze.braziers.push({ x: spot.x, y: spot.y, lit: false });
    taken.add(`${spot.x},${spot.y}`);
  }

  // Shades wake far from the start, spread apart, never on the exit's doorstep.
  const spawnPool = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const d = fromStart[cellIndex(maze, x, y)];
    if (d > maze.solutionLength * 0.45 && !taken.has(`${x},${y}`)) spawnPool.push({ x, y, dist: d });
  }
  shuffle(rng, spawnPool);
  for (const spot of spawnPool) {
    if (maze.shadeSpawns.length >= level.shades) break;
    if (maze.shadeSpawns.some((s) => Math.abs(s.x - spot.x) + Math.abs(s.y - spot.y) < 7)) continue;
    maze.shadeSpawns.push({ x: spot.x, y: spot.y });
  }
  return maze;
}
