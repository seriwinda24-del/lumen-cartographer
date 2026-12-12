// Keyboard and mouse input: WASD/arrows steer, clicks walk, single keys act.
export const KEY_DIRS = {
  ArrowUp: 'N', KeyW: 'N', ArrowRight: 'E', KeyD: 'E',
  ArrowDown: 'S', KeyS: 'S', ArrowLeft: 'W', KeyA: 'W',
};

export function attachInput(canvas, handlers) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!held.includes(dir)) held.push(dir);
      handlers.onDirection(dir, held);
      return;
    }
    if (['Space', 'Enter'].includes(event.code)) event.preventDefault();
    if (!event.repeat) handlers.onAction(event.code);
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.code];
    if (!dir) return;
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
    handlers.onDirection(held[held.length - 1] || null, held);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    handlers.onClick(
      (event.clientX - rect.left) * (canvas.width / rect.width),
      (event.clientY - rect.top) * (canvas.height / rect.height),
    );
  });
  return held;
}
