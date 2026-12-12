// Lumen Cartographer tuning: canvas geometry, palette, and the eight-chart campaign.
export const VIEW = { width: 1280, height: 800, mazeWidth: 892, panelX: 892 };

export const PALETTE = {
  night: '#0d1230', deepFloor: '#17204a', floorA: '#1d2a5e', floorB: '#1a2654',
  exploredFloor: '#2c3a78', trailFloor: '#453a6e',
  wall: '#3d4c96', wallTop: '#5d71c4', wallEdge: '#10173f', moss: '#3fae8a',
  parchment: '#f2dfae', parchmentDark: '#e3c98d', ink: '#26305e', inkSoft: '#5a4a2a',
  brass: '#e8b64c', brassDark: '#9a6f1e', lantern: '#ffd98a', flame: '#ff9d45',
  exit: '#4ef0d0', exitDeep: '#0e7d6b', shade: '#8b5cf6', shadeDark: '#3b1d7a',
  vial: '#ff5fa2', cloak: '#0e9b8a', scarf: '#ffcf5c', danger: '#ff6b6b',
};

// Each chart grows, braids more loops, and wakes more shades; par is the bonus clock.
export const LEVELS = [
  { name: 'Chart I · First Ink',      cols: 17, rows: 15, ink: 6, loops: 6,  shades: 1, keys: 1, braziers: 2, par: 75 },
  { name: 'Chart II · Hedge Rows',    cols: 19, rows: 17, ink: 7, loops: 9,  shades: 1, keys: 1, braziers: 2, par: 95 },
  { name: 'Chart III · Brass Locks',  cols: 21, rows: 19, ink: 8, loops: 12, shades: 2, keys: 2, braziers: 3, par: 120 },
  { name: 'Chart IV · Shade Hollow',  cols: 23, rows: 21, ink: 9, loops: 15, shades: 2, keys: 2, braziers: 3, par: 145 },
  { name: 'Chart V · The Long Ink',   cols: 26, rows: 23, ink: 10, loops: 19, shades: 3, keys: 2, braziers: 4, par: 175 },
  { name: 'Chart VI · Violet Deep',   cols: 28, rows: 25, ink: 11, loops: 23, shades: 3, keys: 3, braziers: 4, par: 205 },
  { name: 'Chart VII · Moonless',     cols: 30, rows: 27, ink: 12, loops: 28, shades: 4, keys: 3, braziers: 5, par: 240 },
  { name: 'Chart VIII · The Atlas',   cols: 32, rows: 29, ink: 13, loops: 34, shades: 4, keys: 3, braziers: 5, par: 280 },
];

export const SCORE = { ink: 150, brazier: 100, key: 50, gate: 75, clear: 500, shadeHit: -100 };
export const PLAYER_SPEED = 5.4;      // cells per second
export const LANTERN_RADIUS = 2.35;   // cells the lantern reveals on the automap
export const SHADE_PENALTY_SECONDS = 8;
