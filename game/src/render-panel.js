// The cartographer's parchment panel: automap that fills as you explore, brass
// meters for time / steps / score, and the title, clear and victory cards.
import { LEVELS, PALETTE, VIEW } from './config.js';
import { cellIndex, hasWall } from './maze-gen.js';

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawParchment(ctx) {
  const x = VIEW.panelX;
  const grad = ctx.createLinearGradient(x, 0, VIEW.width, VIEW.height);
  grad.addColorStop(0, '#f6e3b2'); grad.addColorStop(0.55, PALETTE.parchment); grad.addColorStop(1, '#e8cf96');
  ctx.fillStyle = grad;
  ctx.fillRect(x, 0, VIEW.width - x, VIEW.height);
  ctx.fillStyle = PALETTE.brassDark;
  ctx.fillRect(x, 0, 5, VIEW.height);
  ctx.fillStyle = 'rgba(154,111,30,0.5)';
  ctx.fillRect(x + 9, 0, 1.5, VIEW.height);
  // aged blotches
  ctx.fillStyle = 'rgba(180,140,70,0.13)';
  for (const [bx, by, br] of [[980, 120, 70], [1210, 640, 90], [1040, 730, 55], [1240, 90, 48]]) {
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
  }
}

// The automap: unexplored parchment is blank; explored corridors are inked in,
// walked cells gilded, with player, exit, keys and braziers marked as found.
export function drawAutomap(ctx, state, box) {
  const { maze } = state;
  ctx.fillStyle = '#e9d29b';
  roundRect(ctx, box.x - 8, box.y - 8, box.w + 16, box.h + 16, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 2;
  roundRect(ctx, box.x - 8, box.y - 8, box.w + 16, box.h + 16, 10); ctx.stroke();
  const cell = Math.min(box.w / maze.cols, box.h / maze.rows);
  const ox = box.x + (box.w - cell * maze.cols) / 2;
  const oy = box.y + (box.h - cell * maze.rows) / 2;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!state.explored[cellIndex(maze, x, y)]) continue;
    const px = ox + x * cell, py = oy + y * cell;
    ctx.fillStyle = state.walked.has(`${x},${y}`) ? '#c99b4a' : '#f8ecc4';
    ctx.fillRect(px, py, cell, cell);
  }
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1.6, cell * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!state.explored[cellIndex(maze, x, y)]) continue;
    const px = ox + x * cell, py = oy + y * cell;
    if (hasWall(maze, x, y, 'N')) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (hasWall(maze, x, y, 'W')) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (x === maze.cols - 1 && hasWall(maze, x, y, 'E')) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (y === maze.rows - 1 && hasWall(maze, x, y, 'S')) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();
  const mark = (cx, cy, draw) => draw(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell);
  for (const brazier of maze.braziers) {
    if (!state.explored[cellIndex(maze, brazier.x, brazier.y)]) continue;
    mark(brazier.x, brazier.y, (px, py) => {
      ctx.fillStyle = brazier.lit ? PALETTE.flame : '#a08b5a';
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.4, cell * 0.24), 0, Math.PI * 2); ctx.fill();
    });
  }
  for (const key of maze.keys) {
    if (key.taken || !state.explored[cellIndex(maze, key.x, key.y)]) continue;
    mark(key.x, key.y, (px, py) => {
      ctx.fillStyle = PALETTE.brassDark;
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.6, cell * 0.26), 0, Math.PI * 2); ctx.fill();
    });
  }
  // exit crescent is charted from the start: the way out is always worth finding
  mark(maze.exit.x, maze.exit.y, (px, py) => {
    ctx.fillStyle = PALETTE.exitDeep;
    ctx.beginPath(); ctx.arc(px, py, Math.max(6, cell * 0.55), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9d29b';
    ctx.beginPath(); ctx.arc(px + cell * 0.2, py - cell * 0.13, Math.max(4.8, cell * 0.44), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.exitDeep;
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = px > box.x + box.w - 52 ? 'right' : 'left';
    ctx.fillText('EXIT', px + (ctx.textAlign === 'right' ? -10 : 10), py + 4);
  });
  mark(Math.round(state.player.x), Math.round(state.player.y), (px, py) => {
    ctx.fillStyle = '#d63b3b';
    ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, Math.max(4, cell * 0.4), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
}

function meter(ctx, x, y, w, label, value, accent = PALETTE.ink) {
  ctx.fillStyle = 'rgba(255,250,230,0.75)';
  roundRect(ctx, x, y, w, 58, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(154,111,30,0.65)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, 58, 9); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = '700 12px Georgia, serif';
  ctx.fillText(label, x + w / 2, y + 19);
  ctx.fillStyle = accent;
  ctx.font = '700 27px Georgia, serif';
  ctx.fillText(value, x + w / 2, y + 48);
}

export function drawPanel(ctx, state, time) {
  drawParchment(ctx);
  const x = VIEW.panelX + 26;
  const w = VIEW.width - VIEW.panelX - 52;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 31px Georgia, serif';
  ctx.fillText('LUMEN', x + w / 2, 46);
  ctx.font = '700 25px Georgia, serif';
  ctx.fillText('CARTOGRAPHER', x + w / 2, 76);
  ctx.fillStyle = PALETTE.brassDark;
  ctx.fillRect(x + 30, 88, w - 60, 2.5);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(state.level.name, x + w / 2, 112);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('AUTOMAP — fills as you explore', x, 140);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.exitDeep;
  ctx.fillText(`${Math.round(state.mapPct)}% charted`, x + w, 140);
  drawAutomap(ctx, state, { x, y: 152, w, h: 300 });

  const gap = 10;
  const mw = (w - gap * 2) / 3;
  const overPar = state.time > state.level.par;
  meter(ctx, x, 476, mw, 'TIME', formatTime(state.time), overPar ? '#b23b3b' : PALETTE.ink);
  meter(ctx, x + mw + gap, 476, mw, 'STEPS', String(state.steps));
  meter(ctx, x + (mw + gap) * 2, 476, mw, 'SCORE', String(state.score), PALETTE.brassDark);
  meter(ctx, x, 544, mw, 'KEYS', `${state.keysHeld} held`);
  meter(ctx, x + mw + gap, 544, mw, 'INK', `${state.inkGot}/${state.maze.ink.length}`);
  meter(ctx, x + (mw + gap) * 2, 544, mw, 'PAR', formatTime(state.level.par));

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 16px Georgia, serif';
  const objective = state.screen === 'title'
    ? 'Chart the labyrinth. Reach the moon-gate.'
    : `Reach the EXIT moon-gate · Chart ${state.levelIndex + 1} of ${LEVELS.length}`;
  ctx.fillText(objective, x + w / 2, 632);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText('WASD / arrows move · click a corridor to walk', x + w / 2, 658);
  ctx.fillText('E lights a brazier · H hint thread · R restart', x + w / 2, 680);
  ctx.fillText('Ink hides in dead ends. Shades steal 8 seconds.', x + w / 2, 702);

  if (state.message && state.messageT > 0) {
    ctx.globalAlpha = Math.min(1, state.messageT);
    ctx.fillStyle = PALETTE.ink;
    roundRect(ctx, x + 6, 720, w - 12, 38, 9); ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.font = '700 16px Georgia, serif';
    ctx.fillText(state.message, x + w / 2, 745);
    ctx.globalAlpha = 1;
  }
}

function card(ctx, cx, cy, w, h) {
  ctx.fillStyle = 'rgba(6,9,30,0.55)';
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  ctx.fillStyle = PALETTE.parchment;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 4;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 18); ctx.stroke();
  ctx.strokeStyle = 'rgba(154,111,30,0.55)'; ctx.lineWidth = 1.6;
  roundRect(ctx, cx - w / 2 + 10, cy - h / 2 + 10, w - 20, h - 20, 13); ctx.stroke();
}

export function drawTitleCard(ctx, state, time) {
  card(ctx, VIEW.mazeWidth / 2, 400, 620, 520);
  const cx = VIEW.mazeWidth / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.brassDark;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('✦  A LANTERN MAZE IN EIGHT CHARTS  ✦', cx, 208);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('Lumen', cx, 278);
  ctx.fillText('Cartographer', cx, 344);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('You are the mapmaker. Your lantern inks the automap', cx, 392);
  ctx.fillText('as you walk — find the glowing moon-gate EXIT.', cx, 420);
  ctx.font = '17.5px Georgia, serif';
  ctx.fillStyle = PALETTE.ink;
  const lines = [
    '🗝  Brass keys open locked shortcut gates',
    '🖋  Ink vials in dead ends pay 150 — wrong turns pay',
    '🔥  Light braziers (E) to chart a whole neighbourhood',
    '👻  Violet shades hunt you: a touch steals 8 seconds',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 462 + i * 32));
  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.exitDeep;
  ctx.font = '700 25px Georgia, serif';
  ctx.fillText('Press ENTER or click to begin Chart I', cx, 618);
  ctx.globalAlpha = 1;
}

export function drawClearCard(ctx, state) {
  card(ctx, VIEW.mazeWidth / 2, 400, 560, 470);
  const cx = VIEW.mazeWidth / 2;
  const r = state.lastResult;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.brassDark;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('✦  MOON-GATE REACHED  ✦', cx, 228);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 46px Georgia, serif';
  ctx.fillText(`${state.level.name.split('·')[1]?.trim() || 'Chart'} charted!`, cx, 286);
  ctx.font = '40px Georgia, serif';
  ctx.fillStyle = PALETTE.brass;
  ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), cx, 340);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '20px Georgia, serif';
  const rows = [
    [`Time ${formatTime(r.time)}  ·  Steps ${r.steps}  ·  Map ${Math.round(r.mapPct)}%`, 392],
    [`Ink ${r.inkGot}/${r.inkTotal}  ·  Braziers lit ${r.braziersLit}/${r.braziersTotal}`, 428],
    [`Clear bonus +${r.clearBonus}  ·  Time bonus +${r.timeBonus}`, 464],
  ];
  for (const [text, y] of rows) ctx.fillText(text, cx, y);
  ctx.font = '700 27px Georgia, serif';
  ctx.fillStyle = PALETTE.brassDark;
  ctx.fillText(`Score ${state.score}`, cx, 516);
  ctx.fillStyle = PALETTE.exitDeep;
  ctx.font = '700 23px Georgia, serif';
  ctx.fillText(state.levelIndex + 1 >= LEVELS.length ? 'Press ENTER for the Atlas ending' : 'Press ENTER or click for the next chart', cx, 572);
}

export function drawVictoryCard(ctx, state) {
  card(ctx, VIEW.mazeWidth / 2, 400, 600, 500);
  const cx = VIEW.mazeWidth / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.brassDark;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('✦  THE ATLAS IS COMPLETE  ✦', cx, 218);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText('Every chart inked!', cx, 292);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('Eight labyrinths walked, every moon-gate found,', cx, 348);
  ctx.fillText('and the automap glows from edge to edge.', cx, 378);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '22px Georgia, serif';
  ctx.fillText(`Total time ${formatTime(state.totalTime)}  ·  Total steps ${state.totalSteps}`, cx, 442);
  ctx.font = '700 34px Georgia, serif';
  ctx.fillStyle = PALETTE.brassDark;
  ctx.fillText(`Final score ${state.score}`, cx, 504);
  ctx.fillStyle = PALETTE.exitDeep;
  ctx.font = '700 23px Georgia, serif';
  ctx.fillText('Press ENTER to chart a fresh atlas', cx, 576);
}

export function drawPauseCard(ctx) {
  card(ctx, VIEW.mazeWidth / 2, 400, 420, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('Paused', VIEW.mazeWidth / 2, 392);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('P or click to keep walking', VIEW.mazeWidth / 2, 442);
}
