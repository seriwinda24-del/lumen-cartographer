// The labyrinth view: moonlit stone corridors, lantern light, and every actor drawn
// as bold vector sprites so walls, exit, shades and pickups read at a glance.
import { PALETTE, VIEW } from './config.js';
import { DIR, cellIndex, gateOn, hasWall } from './maze-gen.js';
import { cellHash } from './rng.js';

export function mazeGeometry(maze) {
  const cell = Math.floor(Math.min((VIEW.mazeWidth - 56) / maze.cols, (VIEW.height - 56) / maze.rows));
  return {
    cell,
    ox: Math.round((VIEW.mazeWidth - cell * maze.cols) / 2),
    oy: Math.round((VIEW.height - cell * maze.rows) / 2),
  };
}
export function cellCenter(geo, x, y) { return { px: geo.ox + (x + 0.5) * geo.cell, py: geo.oy + (y + 0.5) * geo.cell }; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloors(ctx, state, geo) {
  const { maze } = state;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
    const seen = state.explored[cellIndex(maze, x, y)];
    const walked = state.walked.has(`${x},${y}`);
    ctx.fillStyle = walked ? PALETTE.trailFloor : seen ? PALETTE.exploredFloor : ((x + y) % 2 ? PALETTE.floorA : PALETTE.floorB);
    ctx.fillRect(px, py, geo.cell, geo.cell);
    if (walked) { // inked trail: a gilded thread along the route you actually charted
      ctx.fillStyle = 'rgba(232,182,76,0.5)';
      const inset = geo.cell * 0.34;
      ctx.beginPath();
      ctx.arc(px + geo.cell / 2, py + geo.cell / 2, geo.cell * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(px + inset, py + geo.cell * 0.46, geo.cell - inset * 2, geo.cell * 0.08);
    }
    if (cellHash(x, y, 7) > 0.82) { // worn flagstone fleck
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(px + geo.cell * 0.18, py + geo.cell * 0.62, geo.cell * 0.3, 2);
    }
  }
}

function drawWalls(ctx, state, geo) {
  const { maze } = state;
  const t = Math.max(5, geo.cell * 0.24);
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
    for (const name of ['N', 'W']) { // each shared wall once, plus the far borders below
      if (!hasWall(maze, x, y, name)) continue;
      const horizontal = name === 'N';
      const wx = horizontal ? px - t / 2 : px - t / 2;
      const wy = horizontal ? py - t / 2 : py - t / 2;
      const ww = horizontal ? geo.cell + t : t;
      const wh = horizontal ? t : geo.cell + t;
      ctx.fillStyle = PALETTE.wallEdge;
      roundRect(ctx, wx, wy + 2, ww, wh, t / 2); ctx.fill();
      ctx.fillStyle = PALETTE.wall;
      roundRect(ctx, wx, wy, ww, wh, t / 2); ctx.fill();
      ctx.fillStyle = PALETTE.wallTop;
      if (horizontal) ctx.fillRect(wx + 2, wy + 1, ww - 4, Math.max(2, t * 0.32));
      else ctx.fillRect(wx + 1, wy + 2, Math.max(2, t * 0.32), wh - 4);
      if (cellHash(x, y, name === 'N' ? 11 : 13) > 0.78) { // moss on the stone
        ctx.fillStyle = PALETTE.moss;
        ctx.beginPath();
        ctx.arc(px + geo.cell * cellHash(x, y, 17), py + (horizontal ? 0 : geo.cell * 0.5), Math.max(2, t * 0.34), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (x === maze.cols - 1 && hasWall(maze, x, y, 'E')) drawBorder(ctx, px + geo.cell - t / 2, py - t / 2, t, geo.cell + t);
    if (y === maze.rows - 1 && hasWall(maze, x, y, 'S')) drawBorder(ctx, px - t / 2, py + geo.cell - t / 2, geo.cell + t, t);
  }
}
function drawBorder(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.wallEdge; roundRect(ctx, x, y + 2, w, h, Math.min(w, h) / 2); ctx.fill();
  ctx.fillStyle = PALETTE.wall; roundRect(ctx, x, y, w, h, Math.min(w, h) / 2); ctx.fill();
}

function drawGate(ctx, geo, gate, time) {
  const a = cellCenter(geo, gate.x, gate.y);
  const d = DIR[gate.dir];
  const cx = a.px + d.dx * geo.cell / 2, cy = a.py + d.dy * geo.cell / 2;
  const horizontal = gate.dir === 'S';
  const span = geo.cell * 0.94, thick = Math.max(6, geo.cell * 0.3);
  ctx.save();
  ctx.translate(cx, cy);
  if (!horizontal) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = gate.open ? 'rgba(154,111,30,0.35)' : PALETTE.brassDark;
  roundRect(ctx, -span / 2, -thick / 2, span, thick, 4); ctx.fill();
  if (!gate.open) {
    ctx.fillStyle = PALETTE.brass;
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * span / 5 - 2, -thick / 2, 4, thick);
    // padlock, unmistakable at thumbnail size
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -2, 6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#fff3cf'; roundRect(ctx, -7, -2, 14, 12, 3); ctx.fill();
    ctx.fillStyle = PALETTE.brassDark;
    ctx.beginPath(); ctx.arc(0, 4, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawExit(ctx, state, geo, time) {
  const { px, py } = cellCenter(geo, state.maze.exit.x, state.maze.exit.y);
  const r = geo.cell * 0.46;
  const pulse = 1 + Math.sin(time * 3.2) * 0.07;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, r * 3.4);
  glow.addColorStop(0, 'rgba(78,240,208,0.55)');
  glow.addColorStop(1, 'rgba(78,240,208,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, r * 3.4, 0, Math.PI * 2); ctx.fill();
  // moon-gate arch
  ctx.strokeStyle = PALETTE.exit; ctx.lineWidth = Math.max(4, geo.cell * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(px, py + r * 0.35, r * pulse, Math.PI, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px - r * pulse, py + r * 0.35); ctx.lineTo(px - r * pulse, py + r * 1.05);
  ctx.moveTo(px + r * pulse, py + r * 0.35); ctx.lineTo(px + r * pulse, py + r * 1.05);
  ctx.stroke();
  // crescent moon inside the arch
  ctx.fillStyle = '#eafff8';
  ctx.beginPath(); ctx.arc(px, py - r * 0.05, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.deepFloor;
  ctx.beginPath(); ctx.arc(px + r * 0.2, py - r * 0.16, r * 0.36, 0, Math.PI * 2); ctx.fill();
  ctx.font = `700 ${Math.max(11, geo.cell * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#06231d';
  const labelW = ctx.measureText('EXIT').width + 12;
  roundRect(ctx, px - labelW / 2, py + r * 1.12, labelW, Math.max(15, geo.cell * 0.52), 7); ctx.fill();
  ctx.fillStyle = PALETTE.exit;
  ctx.fillText('EXIT', px, py + r * 1.12 + Math.max(12, geo.cell * 0.4));
}

function drawInkVial(ctx, geo, vial, time) {
  const { px, py } = cellCenter(geo, vial.x, vial.y);
  const bob = Math.sin(time * 2.6 + vial.x * 1.7 + vial.y) * geo.cell * 0.05;
  const s = geo.cell * 0.3;
  ctx.save(); ctx.translate(px, py + bob);
  ctx.fillStyle = 'rgba(255,95,162,0.28)';
  ctx.beginPath(); ctx.arc(0, 0, s * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.vial;
  roundRect(ctx, -s * 0.55, -s * 0.35, s * 1.1, s * 1.25, s * 0.4); ctx.fill();
  ctx.fillStyle = '#ffd3e6'; roundRect(ctx, -s * 0.3, -s * 0.75, s * 0.6, s * 0.45, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-s * 0.18, s * 0.05, s * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBrassKey(ctx, geo, key, time) {
  const { px, py } = cellCenter(geo, key.x, key.y);
  const bob = Math.sin(time * 2.2 + key.x) * geo.cell * 0.05;
  const s = geo.cell * 0.34;
  ctx.save(); ctx.translate(px, py + bob); ctx.rotate(-0.6);
  ctx.fillStyle = 'rgba(232,182,76,0.3)';
  ctx.beginPath(); ctx.arc(0, 0, s * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = Math.max(3, s * 0.3); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.55, 0, s * 0.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.1, 0); ctx.lineTo(s * 1.05, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.65, 0); ctx.lineTo(s * 0.65, s * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 1.0, 0); ctx.lineTo(s * 1.0, s * 0.62); ctx.stroke();
  ctx.restore();
}

function drawBrazier(ctx, geo, brazier, time) {
  const { px, py } = cellCenter(geo, brazier.x, brazier.y);
  const s = geo.cell * 0.36;
  if (brazier.lit) {
    const glow = ctx.createRadialGradient(px, py, 2, px, py, geo.cell * 2.6);
    glow.addColorStop(0, 'rgba(255,157,69,0.4)'); glow.addColorStop(1, 'rgba(255,157,69,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, geo.cell * 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#4a3620';
  ctx.beginPath(); ctx.moveTo(px - s, py); ctx.lineTo(px + s, py); ctx.lineTo(px + s * 0.45, py + s * 0.8); ctx.lineTo(px - s * 0.45, py + s * 0.8); ctx.closePath(); ctx.fill();
  ctx.fillRect(px - 2, py + s * 0.8, 4, s * 0.7);
  if (brazier.lit) {
    const flicker = 1 + Math.sin(time * 11 + brazier.x * 3) * 0.16;
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.5 * flicker);
    ctx.quadraticCurveTo(px + s * 0.62, py - s * 0.4, px + s * 0.4, py);
    ctx.quadraticCurveTo(px, py + s * 0.25, px - s * 0.4, py);
    ctx.quadraticCurveTo(px - s * 0.62, py - s * 0.4, px, py - s * 1.5 * flicker);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath(); ctx.arc(px, py - s * 0.28, s * 0.3, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#8d93b8';
    ctx.font = `700 ${Math.max(10, geo.cell * 0.36)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('E', px, py - s * 0.55);
  }
}

function drawShade(ctx, geo, shade, time) {
  const px = geo.ox + (shade.x + 0.5) * geo.cell;
  const py = geo.oy + (shade.y + 0.5) * geo.cell + Math.sin(time * 3 + shade.phase) * 2;
  const r = geo.cell * 0.4;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, r * 2.2);
  glow.addColorStop(0, 'rgba(139,92,246,0.5)'); glow.addColorStop(1, 'rgba(139,92,246,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, r * 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade.hunting ? '#a678ff' : PALETTE.shade;
  ctx.beginPath();
  ctx.moveTo(px - r, py + r * 0.9);
  ctx.quadraticCurveTo(px - r * 1.05, py - r * 0.9, px, py - r * 1.05);
  ctx.quadraticCurveTo(px + r * 1.05, py - r * 0.9, px + r, py + r * 0.9);
  for (let i = 0; i < 4; i++) { // tattered hem
    const hx = px + r - (i + 0.5) * (r / 2);
    ctx.lineTo(hx, py + r * (i % 2 ? 0.55 : 1.05));
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.shadeDark;
  ctx.beginPath(); ctx.arc(px, py - r * 0.25, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade.hunting ? '#ffe066' : '#e9d5ff';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(px + side * r * 0.24, py - r * 0.28, r * 0.13, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCartographer(ctx, geo, player, time) {
  const px = geo.ox + (player.x + 0.5) * geo.cell;
  const py = geo.oy + (player.y + 0.5) * geo.cell;
  const r = geo.cell * 0.42;
  const bob = player.moving ? Math.abs(Math.sin(time * 13)) * r * 0.14 : Math.sin(time * 2.4) * r * 0.04;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + r * 0.95, r * 0.72, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(px, py - bob);
  if (player.facing < 0) ctx.scale(-1, 1);
  // cloak
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15);
  ctx.quadraticCurveTo(r * 0.95, -r * 0.7, r * 0.82, r * 0.95);
  ctx.quadraticCurveTo(0, r * 1.18, -r * 0.82, r * 0.95);
  ctx.quadraticCurveTo(-r * 0.95, -r * 0.7, 0, -r * 1.15);
  ctx.fill();
  ctx.fillStyle = '#0b7a6b';
  ctx.beginPath(); ctx.moveTo(0, -r * 1.15); ctx.quadraticCurveTo(r * 0.95, -r * 0.7, r * 0.82, r * 0.95);
  ctx.quadraticCurveTo(r * 0.3, r * 1.05, r * 0.12, r * 0.2); ctx.quadraticCurveTo(r * 0.1, -r * 0.6, 0, -r * 1.15); ctx.fill();
  // face + hood rim
  ctx.fillStyle = '#f6c99b';
  ctx.beginPath(); ctx.arc(r * 0.08, -r * 0.62, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0b7a6b'; ctx.lineWidth = r * 0.22;
  ctx.beginPath(); ctx.arc(r * 0.05, -r * 0.66, r * 0.5, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  ctx.fillStyle = '#26305e';
  ctx.beginPath(); ctx.arc(r * 0.24, -r * 0.64, r * 0.07, 0, Math.PI * 2); ctx.fill();
  // scarf
  ctx.fillStyle = PALETTE.scarf;
  roundRect(ctx, -r * 0.42, -r * 0.28, r * 0.95, r * 0.3, r * 0.14); ctx.fill();
  // map satchel
  ctx.fillStyle = '#b07a3f'; roundRect(ctx, -r * 0.78, r * 0.18, r * 0.55, r * 0.6, 4); ctx.fill();
  ctx.fillStyle = PALETTE.parchment; roundRect(ctx, -r * 0.72, r * 0.05, r * 0.42, r * 0.3, 3); ctx.fill();
  // lantern arm
  const swing = player.moving ? Math.sin(time * 13) * r * 0.12 : 0;
  ctx.strokeStyle = PALETTE.cloak; ctx.lineWidth = r * 0.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r * 0.45, -r * 0.05); ctx.lineTo(r * 0.95, r * 0.28 + swing); ctx.stroke();
  const lx = r * 1.05, ly = r * 0.52 + swing;
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 2.5;
  ctx.strokeRect(lx - r * 0.24, ly - r * 0.3, r * 0.48, r * 0.62);
  ctx.fillStyle = PALETTE.lantern;
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.flame;
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLanternLight(ctx, state, geo) {
  const px = geo.ox + (state.player.x + 0.5) * geo.cell;
  const py = geo.oy + (state.player.y + 0.5) * geo.cell;
  const radius = geo.cell * 4.6;
  const warm = ctx.createRadialGradient(px, py, geo.cell * 0.4, px, py, radius);
  warm.addColorStop(0, 'rgba(255,205,110,0.34)');
  warm.addColorStop(0.55, 'rgba(255,180,90,0.13)');
  warm.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  // night presses in at the edges, but the maze and exit stay readable
  const dark = ctx.createRadialGradient(px, py, radius * 0.75, px, py, radius * 2.5);
  dark.addColorStop(0, 'rgba(5,8,28,0)');
  dark.addColorStop(1, 'rgba(5,8,28,0.42)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
}

function drawHintThread(ctx, state, geo, time) {
  if (!state.hintPath || state.hintPath.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(78,240,208,0.85)';
  ctx.lineWidth = 3; ctx.setLineDash([2, 9]); ctx.lineDashOffset = -time * 26; ctx.lineCap = 'round';
  ctx.beginPath();
  const start = cellCenter(geo, Math.round(state.player.x), Math.round(state.player.y));
  ctx.moveTo(start.px, start.py);
  for (const cell of state.hintPath) { const c = cellCenter(geo, cell.x, cell.y); ctx.lineTo(c.px, c.py); }
  ctx.stroke();
  ctx.restore();
}

export function drawMazeView(ctx, state, time) {
  const geo = mazeGeometry(state.maze);
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  const backdrop = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  backdrop.addColorStop(0, '#141c48'); backdrop.addColorStop(1, '#0a0f2e');
  ctx.fillStyle = backdrop;
  ctx.fillRect(-12, -12, VIEW.mazeWidth + 24, VIEW.height + 24);
  // starfield over the labyrinth walls
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 70; i++) {
    const sx = cellHash(i, 3, 29) * VIEW.mazeWidth, sy = cellHash(i, 5, 31) * VIEW.height;
    ctx.fillRect(sx, sy, cellHash(i, 7, 37) > 0.8 ? 2.4 : 1.4, 1.4);
  }
  drawFloors(ctx, state, geo);
  drawHintThread(ctx, state, geo, time);
  for (const vial of state.maze.ink) if (!vial.taken) drawInkVial(ctx, geo, vial, time);
  for (const key of state.maze.keys) if (!key.taken) drawBrassKey(ctx, geo, key, time);
  for (const brazier of state.maze.braziers) drawBrazier(ctx, geo, brazier, time);
  drawWalls(ctx, state, geo);
  drawExit(ctx, state, geo, time); // after walls: the EXIT label is never buried
  for (const gate of state.maze.gates.values()) drawGate(ctx, geo, gate, time);
  for (const shade of state.shades) drawShade(ctx, geo, shade, time);
  drawCartographer(ctx, geo, state.player, time);
  drawLanternLight(ctx, state, geo);
  // floating score popups
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    ctx.font = '700 19px Georgia, serif';
    ctx.fillStyle = pop.color;
    ctx.globalAlpha = Math.max(0, 1 - pop.age / 1.25);
    ctx.fillText(pop.text, pop.px, pop.py - pop.age * 42);
    ctx.globalAlpha = 1;
  }
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(139,92,246,${Math.min(0.4, state.flash)})`;
    ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  }
  ctx.restore();
  return geo;
}
