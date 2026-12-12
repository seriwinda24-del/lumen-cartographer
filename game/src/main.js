// Lumen Cartographer: game state, movement, shades, scoring and the main loop.
// Walk the labyrinth, ink the automap, spend keys on shortcuts, dodge the shades,
// and reach the moon-gate EXIT before par runs out.
import { LEVELS, LANTERN_RADIUS, PLAYER_SPEED, SCORE, SHADE_PENALTY_SECONDS, VIEW } from './config.js';
import { DIR, canPass, cellIndex, gateOn, generateMaze } from './maze-gen.js';
import { findPath } from './pathfind.js';
import { drawMazeView, mazeGeometry, cellCenter } from './render-maze.js';
import { drawClearCard, drawPanel, drawPauseCard, drawTitleCard, drawVictoryCard, formatTime } from './render-panel.js';
import { attachInput } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(location.search);

const state = {
  screen: 'title', levelIndex: 0, level: LEVELS[0], maze: null,
  player: { x: 0, y: 0, dir: null, facing: 1, moving: false },
  shades: [], explored: null, walked: new Set(),
  keysHeld: 0, inkGot: 0, score: 0, time: 0, steps: 0, mapPct: 0,
  totalTime: 0, totalSteps: 0, message: '', messageT: 0,
  popups: [], shake: 0, flash: 0, hintPath: null, hintT: 0,
  autoPath: [], wantedDir: null, shadeCooldown: 0, bumpCooldown: 0,
  seed: Number(params.get('seed')) || (Date.now() % 1000000007), lastResult: null,
};

function say(message, seconds = 2.6) { state.message = message; state.messageT = seconds; }

function popup(cellX, cellY, text, color = '#ffd98a') {
  const geo = mazeGeometry(state.maze);
  const { px, py } = cellCenter(geo, cellX, cellY);
  state.popups.push({ px, py: py - geo.cell * 0.4, text, color, age: 0 });
}

function revealAround(cx, cy, radius) {
  const { maze } = state;
  for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(maze.rows - 1, Math.ceil(cy + radius)); y++) {
    for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(maze.cols - 1, Math.ceil(cx + radius)); x++) {
      if (Math.hypot(x - cx, y - cy) <= radius) state.explored[cellIndex(maze, x, y)] = 1;
    }
  }
  let seen = 0;
  for (const flag of state.explored) seen += flag;
  state.mapPct = (seen / state.explored.length) * 100;
}

export function startLevel(levelIndex, { keepScore = true } = {}) {
  state.levelIndex = levelIndex;
  state.level = LEVELS[levelIndex];
  state.maze = generateMaze(state.level, state.seed + levelIndex * 7919);
  state.player = { x: state.maze.start.x, y: state.maze.start.y, dir: null, facing: 1, moving: false };
  state.explored = new Uint8Array(state.maze.cols * state.maze.rows);
  state.walked = new Set([`${state.maze.start.x},${state.maze.start.y}`]);
  state.shades = state.maze.shadeSpawns.map((spawn, i) => ({
    x: spawn.x, y: spawn.y, cellX: spawn.x, cellY: spawn.y, target: null,
    phase: i * 1.7, hunting: false, speed: 2.05 + levelIndex * 0.22,
  }));
  state.keysHeld = 0; state.inkGot = 0; state.time = 0; state.steps = 0;
  state.autoPath = []; state.hintPath = null; state.popups = [];
  state.shadeCooldown = 0; state.shake = 0; state.flash = 0;
  if (!keepScore) { state.score = 0; state.totalTime = 0; state.totalSteps = 0; }
  revealAround(state.player.x, state.player.y, LANTERN_RADIUS);
  statusLine.textContent = `${state.level.name}. Find the moon-gate exit.`;
}

function playerCell() { return { x: Math.round(state.player.x), y: Math.round(state.player.y) }; }

// Trying a locked gate spends a brass key if you carry one; that shortcut is the decision.
function tryGate(cell, dirName) {
  const gate = gateOn(state.maze, cell.x, cell.y, dirName);
  if (!gate || gate.open) return true;
  if (state.keysHeld > 0) {
    gate.open = true;
    state.keysHeld -= 1;
    state.score += SCORE.gate;
    say('Brass gate opened — shortcut charted! +75');
    popup(cell.x, cell.y, '+75 GATE', '#e8b64c');
    sfx.gate();
    return true;
  }
  if (state.bumpCooldown <= 0) { say('Locked brass gate — find a key in a dead end'); sfx.locked(); state.bumpCooldown = 0.9; }
  return false;
}

function passableFrom(cell, dirName) {
  if (canPass(state.maze, cell.x, cell.y, dirName)) return true;
  const gate = gateOn(state.maze, cell.x, cell.y, dirName);
  return Boolean(gate && !gate.open && tryGate(cell, dirName));
}

function enterCell(cell) {
  const key = `${cell.x},${cell.y}`;
  if (!state.walked.has(key)) { state.walked.add(key); }
  state.steps += 1;
  revealAround(cell.x, cell.y, LANTERN_RADIUS);
  sfx.step();
  for (const vial of state.maze.ink) {
    if (!vial.taken && vial.x === cell.x && vial.y === cell.y) {
      vial.taken = true; state.inkGot += 1; state.score += SCORE.ink;
      popup(cell.x, cell.y, '+150 INK', '#ff8fbf'); say('Ink vial charted! +150'); sfx.ink();
    }
  }
  for (const brassKey of state.maze.keys) {
    if (!brassKey.taken && brassKey.x === cell.x && brassKey.y === cell.y) {
      brassKey.taken = true; state.keysHeld += 1; state.score += SCORE.key;
      popup(cell.x, cell.y, '+50 KEY', '#e8b64c'); say('Brass key! Spend it on a locked gate'); sfx.key();
    }
  }
  if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) clearLevel();
}

function clearLevel() {
  const timeBonus = Math.max(0, Math.round((state.level.par - state.time) * 10));
  const clearBonus = SCORE.clear + Math.round(state.mapPct * 2);
  state.score += clearBonus + timeBonus;
  state.totalTime += state.time;
  state.totalSteps += state.steps;
  state.lastResult = {
    time: state.time, steps: state.steps, mapPct: state.mapPct,
    inkGot: state.inkGot, inkTotal: state.maze.ink.length,
    braziersLit: state.maze.braziers.filter((b) => b.lit).length,
    braziersTotal: state.maze.braziers.length,
    clearBonus, timeBonus,
    stars: state.time <= state.level.par ? 3 : state.time <= state.level.par * 1.6 ? 2 : 1,
  };
  state.screen = 'clear';
  state.autoPath = [];
  sfx.clear();
  statusLine.textContent = `Chart complete in ${formatTime(state.time)}, ${state.steps} steps.`;
}

function lightNearestBrazier() {
  const cell = playerCell();
  const brazier = state.maze.braziers.find((b) => !b.lit && Math.abs(b.x - cell.x) + Math.abs(b.y - cell.y) <= 1);
  if (!brazier) { say('No unlit brazier within reach — stand beside one, press E'); return; }
  brazier.lit = true;
  state.score += SCORE.brazier;
  revealAround(brazier.x, brazier.y, 4.6);
  popup(brazier.x, brazier.y, '+100 LIT', '#ff9d45');
  say('Brazier lit — the automap blooms! +100');
  sfx.brazier();
}

function showHint() {
  const cell = playerCell();
  state.hintPath = findPath(state.maze, cell, state.maze.exit) || findPath(state.maze, cell, state.maze.exit, { throughGates: true });
  state.hintT = 4;
  say(state.hintPath ? 'Moon-thread shows the way — briefly' : 'No open route — a gate bars the way');
  sfx.click();
}

function updatePlayer(dt) {
  const player = state.player;
  let distance = PLAYER_SPEED * dt;
  let guard = 0;
  while (distance > 0 && guard++ < 8) {
    const atCenter = Number.isInteger(player.x) && Number.isInteger(player.y);
    if (atCenter) {
      const cell = playerCell();
      let nextDir = null;
      if (state.autoPath.length) {
        const target = state.autoPath[0];
        nextDir = Object.keys(DIR).find((name) => cell.x + DIR[name].dx === target.x && cell.y + DIR[name].dy === target.y);
        if (!nextDir) state.autoPath = [];
      } else if (state.wantedDir && passableFrom(cell, state.wantedDir)) {
        nextDir = state.wantedDir;
      } else if (player.dir && state.wantedDir && passableFrom(cell, player.dir)) {
        nextDir = player.dir; // keep gliding while the wanted turn is still walled
      }
      if (!nextDir) {
        if (state.wantedDir && state.bumpCooldown <= 0 && !state.autoPath.length) {
          passableFrom(cell, state.wantedDir); // surfaces the locked-gate message
          if (!gateOn(state.maze, cell.x, cell.y, state.wantedDir)) { sfx.bump(); state.bumpCooldown = 0.45; }
        }
        player.dir = null; player.moving = false;
        return;
      }
      if (state.autoPath.length && !passableFrom(cell, nextDir)) { state.autoPath = []; player.dir = null; return; }
      player.dir = nextDir;
      if (DIR[nextDir].dx) player.facing = DIR[nextDir].dx;
    }
    const d = DIR[player.dir];
    const targetX = d.dx > 0 ? Math.ceil(player.x + 0.001) : d.dx < 0 ? Math.floor(player.x - 0.001) : player.x;
    const targetY = d.dy > 0 ? Math.ceil(player.y + 0.001) : d.dy < 0 ? Math.floor(player.y - 0.001) : player.y;
    const remaining = Math.abs(targetX - player.x) + Math.abs(targetY - player.y);
    const step = Math.min(distance, remaining);
    player.x += d.dx * step;
    player.y += d.dy * step;
    player.moving = true;
    distance -= step;
    if (step >= remaining - 1e-9) {
      player.x = targetX; player.y = targetY;
      if (state.autoPath.length && state.autoPath[0].x === player.x && state.autoPath[0].y === player.y) state.autoPath.shift();
      enterCell(playerCell());
      if (state.screen !== 'play') return;
    }
  }
}

function updateShades(dt) {
  const cell = playerCell();
  for (const shade of state.shades) {
    if (!shade.target) {
      const huntPath = findPath(state.maze, { x: shade.cellX, y: shade.cellY }, cell);
      shade.hunting = Boolean(huntPath && huntPath.length <= 8 && huntPath.length > 0);
      if (shade.hunting) {
        shade.target = huntPath[0];
      } else {
        const options = Object.keys(DIR)
          .filter((name) => canPass(state.maze, shade.cellX, shade.cellY, name))
          .map((name) => ({ x: shade.cellX + DIR[name].dx, y: shade.cellY + DIR[name].dy }));
        shade.target = options[Math.floor(Math.random() * options.length)] || null;
      }
      if (!shade.target) continue;
    }
    const speed = shade.speed * (shade.hunting ? 1.18 : 0.72);
    const dx = shade.target.x - shade.x, dy = shade.target.y - shade.y;
    const dist = Math.hypot(dx, dy);
    const step = Math.min(dist, speed * dt);
    if (dist > 0) { shade.x += (dx / dist) * step; shade.y += (dy / dist) * step; }
    if (dist <= step + 1e-9) {
      shade.cellX = shade.target.x; shade.cellY = shade.target.y;
      shade.x = shade.cellX; shade.y = shade.cellY; shade.target = null;
    }
    if (state.shadeCooldown <= 0 && Math.hypot(shade.x - state.player.x, shade.y - state.player.y) < 0.55) {
      state.shadeCooldown = 2.2;
      state.time += SHADE_PENALTY_SECONDS;
      state.score = Math.max(0, state.score + SCORE.shadeHit);
      state.shake = 9; state.flash = 0.4;
      popup(cell.x, cell.y, `+${SHADE_PENALTY_SECONDS}s SHADE!`, '#c4a6ff');
      say(`A shade stole ${SHADE_PENALTY_SECONDS} seconds! Break its line of hunt`);
      sfx.shadeHit();
      // the shade recoils to its spawn so one touch never chain-stuns
      const spawn = state.maze.shadeSpawns[state.shades.indexOf(shade)];
      shade.x = shade.cellX = spawn.x; shade.y = shade.cellY = spawn.y; shade.target = null;
    }
  }
}

function update(dt) {
  state.messageT = Math.max(0, state.messageT - dt);
  state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);
  state.shadeCooldown = Math.max(0, state.shadeCooldown - dt);
  state.shake = Math.max(0, state.shake - dt * 26);
  state.flash = Math.max(0, state.flash - dt * 1.4);
  if (state.hintT > 0) { state.hintT -= dt; if (state.hintT <= 0) state.hintPath = null; }
  for (const pop of state.popups) pop.age += dt;
  state.popups = state.popups.filter((pop) => pop.age < 1.25);
  if (state.screen !== 'play') return;
  state.time += dt;
  updatePlayer(dt);
  if (state.screen === 'play') updateShades(dt);
}

function draw(now) {
  const time = now / 1000;
  drawMazeView(ctx, state, time);
  drawPanel(ctx, state, time);
  if (state.screen === 'title') drawTitleCard(ctx, state, time);
  if (state.screen === 'clear') drawClearCard(ctx, state);
  if (state.screen === 'victory') drawVictoryCard(ctx, state);
  if (state.screen === 'pause') drawPauseCard(ctx);
}

function advance() {
  if (state.screen === 'title') { state.screen = 'play'; say('Chart I — follow the ink, find the EXIT'); sfx.click(); }
  else if (state.screen === 'clear') {
    if (state.levelIndex + 1 >= LEVELS.length) { state.screen = 'victory'; }
    else { startLevel(state.levelIndex + 1); state.screen = 'play'; say(`${state.level.name} — par ${formatTime(state.level.par)}`); }
    sfx.click();
  } else if (state.screen === 'victory') {
    state.seed = (Date.now() % 1000000007);
    startLevel(0, { keepScore: false });
    state.screen = 'play';
  } else if (state.screen === 'pause') state.screen = 'play';
}

attachInput(canvas, {
  onDirection(dir) {
    state.wantedDir = dir;
    if (dir) state.autoPath = [];
    if (state.screen === 'title' && dir) advance();
  },
  onAction(code) {
    if (code === 'Enter' || code === 'Space') advance();
    else if (code === 'KeyE' && state.screen === 'play') lightNearestBrazier();
    else if (code === 'KeyH' && state.screen === 'play') showHint();
    else if (code === 'KeyR' && ['play', 'pause'].includes(state.screen)) {
      const scoreBefore = state.score;
      startLevel(state.levelIndex);
      state.score = scoreBefore;
      state.screen = 'play';
      say('Chart restarted — same labyrinth, fresh ink');
    } else if (code === 'KeyP') {
      if (state.screen === 'play') state.screen = 'pause';
      else if (state.screen === 'pause') state.screen = 'play';
    } else if (code === 'KeyM') { setMuted(!isMuted()); say(isMuted() ? 'Sound off' : 'Sound on'); }
  },
  onClick(px, py) {
    if (state.screen !== 'play') { advance(); return; }
    if (px >= VIEW.panelX) return;
    const geo = mazeGeometry(state.maze);
    const cellX = Math.floor((px - geo.ox) / geo.cell);
    const cellY = Math.floor((py - geo.oy) / geo.cell);
    if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return;
    const cell = playerCell();
    const brazier = state.maze.braziers.find((b) => !b.lit && b.x === cellX && b.y === cellY);
    if (brazier && Math.abs(cellX - cell.x) + Math.abs(cellY - cell.y) <= 1) { lightNearestBrazier(); return; }
    const path = findPath(state.maze, cell, { x: cellX, y: cellY });
    if (path && path.length) {
      state.autoPath = path;
      state.wantedDir = null;
      say(`Walking the charted route — ${path.length} steps`);
      sfx.click();
    } else if (path) {
      say('You are standing there');
    } else {
      say('No open route there — a locked gate may bar it');
      sfx.locked();
    }
  },
});

startLevel(0, { keepScore: false });
if (params.get('shot')) applyShotScene(state, params.get('shot'), { startLevel, revealAround, enterCell, say });
window.__lumen = { state, startLevel, update, findPath, advance };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
