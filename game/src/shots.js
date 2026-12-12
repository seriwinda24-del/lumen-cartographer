// Deterministic screenshot scenes (?shot=start|cover|deep|win&seed=N): each one
// plays the real game forward along real corridor paths, so every screenshot is
// an honest render of a run in progress — explored automap, pickups and all.
import { findPath } from './pathfind.js';

function walkAlong(state, api, path) {
  for (const cell of path) {
    state.player.x = cell.x;
    state.player.y = cell.y;
    api.enterCell(cell);
    if (state.screen !== 'play') break;
  }
}

function walkTo(state, api, goal) {
  const from = { x: Math.round(state.player.x), y: Math.round(state.player.y) };
  const path = findPath(state.maze, from, goal, { throughGates: true });
  if (path) walkAlong(state, api, path);
  return path;
}

// A detour into the nearest ink dead end and back: wrong turns that pay.
function inkDetour(state, api) {
  const from = { x: Math.round(state.player.x), y: Math.round(state.player.y) };
  const candidates = state.maze.ink
    .filter((vial) => !vial.taken)
    .map((vial) => ({ vial, path: findPath(state.maze, from, vial, { throughGates: true }) }))
    .filter((entry) => entry.path && entry.path.length >= 2 && entry.path.length <= 16)
    .sort((a, b) => a.path.length - b.path.length);
  if (!candidates.length) return;
  walkAlong(state, api, candidates[0].path);
  walkTo(state, api, from);
}

// Fetch the nearest brass key and return, so the meters show a key in hand.
function keyDetour(state, api) {
  const from = { x: Math.round(state.player.x), y: Math.round(state.player.y) };
  const candidates = state.maze.keys
    .filter((key) => !key.taken)
    .map((key) => ({ key, path: findPath(state.maze, from, key, { throughGates: true }) }))
    .filter((entry) => entry.path && entry.path.length <= 24)
    .sort((a, b) => a.path.length - b.path.length);
  if (!candidates.length) return;
  walkAlong(state, api, candidates[0].path);
  walkTo(state, api, from);
}

function lightBrazierNearRoute(state, api) {
  const brazier = state.maze.braziers.find((b) => !b.lit);
  if (!brazier) return;
  brazier.lit = true;
  state.score += 100;
  api.revealAround(brazier.x, brazier.y, 4.6);
}

function placeShadeAhead(state, path, ahead) {
  if (!state.shades.length || !path.length) return;
  const spot = path[Math.min(ahead, path.length - 1)];
  const shade = state.shades[0];
  shade.x = shade.cellX = spot.x;
  shade.y = shade.cellY = spot.y;
  shade.target = null;
  shade.hunting = true;
}

export function applyShotScene(state, name, api) {
  if (name === 'start') {
    api.startLevel(0, { keepScore: false });
    state.screen = 'play';
    const path = findPath(state.maze, state.maze.start, state.maze.exit, { throughGates: true }) || [];
    walkAlong(state, api, path.slice(0, 9));
    state.time = 0; state.steps = 0; state.score = 0;
    state.screen = 'title';
    return;
  }
  if (name === 'cover') {
    api.startLevel(2, { keepScore: false });
    state.screen = 'play';
    const path = findPath(state.maze, state.maze.start, state.maze.exit, { throughGates: true }) || [];
    walkAlong(state, api, path.slice(0, Math.floor(path.length * 0.34)));
    inkDetour(state, api);
    keyDetour(state, api);
    const rest = findPath(state.maze, { x: Math.round(state.player.x), y: Math.round(state.player.y) }, state.maze.exit, { throughGates: true }) || [];
    walkAlong(state, api, rest.slice(0, Math.floor(rest.length * 0.42)));
    lightBrazierNearRoute(state, api);
    const ahead = findPath(state.maze, { x: Math.round(state.player.x), y: Math.round(state.player.y) }, state.maze.exit, { throughGates: true }) || [];
    placeShadeAhead(state, ahead, 5);
    state.hintPath = ahead.slice(0, 7);
    state.hintT = 999;
    state.time = 84;
    state.popups = [];
    api.say('A shade hunts — ink the map, reach the EXIT', 999);
    return;
  }
  if (name === 'deep') {
    api.startLevel(5, { keepScore: false });
    state.screen = 'play';
    const path = findPath(state.maze, state.maze.start, state.maze.exit, { throughGates: true }) || [];
    walkAlong(state, api, path.slice(0, Math.floor(path.length * 0.3)));
    inkDetour(state, api);
    const rest = findPath(state.maze, { x: Math.round(state.player.x), y: Math.round(state.player.y) }, state.maze.exit, { throughGates: true }) || [];
    walkAlong(state, api, rest.slice(0, Math.floor(rest.length * 0.3)));
    lightBrazierNearRoute(state, api);
    // one shortcut gate already spent open, key in hand for the next
    const gate = [...state.maze.gates.values()][0];
    if (gate) gate.open = true;
    if (state.keysHeld === 0) state.keysHeld = 1;
    const ahead = findPath(state.maze, { x: Math.round(state.player.x), y: Math.round(state.player.y) }, state.maze.exit, { throughGates: true }) || [];
    placeShadeAhead(state, ahead, 6);
    if (state.shades[1]) {
      const spot = ahead[Math.min(11, ahead.length - 1)] || ahead[0];
      if (spot) { state.shades[1].x = state.shades[1].cellX = spot.x; state.shades[1].y = state.shades[1].cellY = spot.y; }
    }
    state.time = 132;
    state.popups = [];
    api.say('Chart VI — three shades in the violet deep', 999);
    return;
  }
  if (name === 'win') {
    api.startLevel(3, { keepScore: false });
    state.screen = 'play';
    state.score = 1250;
    const path = findPath(state.maze, state.maze.start, state.maze.exit, { throughGates: true }) || [];
    walkAlong(state, api, path.slice(0, -1));
    inkDetour(state, api);
    lightBrazierNearRoute(state, api);
    state.time = 118;
    walkTo(state, api, state.maze.exit); // final step triggers the real clear card
    state.popups = [];
    api.say('Moon-gate reached — chart complete!', 999);
  }
}
