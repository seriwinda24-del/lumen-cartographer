// Breadth-first routes over the corridor graph: click-to-walk, shade hunting, hint thread.
import { cellIndex, openNeighbours } from './maze-gen.js';

// Shortest corridor path from start to goal as a list of cells (start excluded),
// or null when a locked gate or wall makes the goal unreachable.
export function findPath(maze, start, goal, options = {}) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-2);
  cameFrom[cellIndex(maze, start.x, start.y)] = -1;
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const next of openNeighbours(maze, cell.x, cell.y, options)) {
      const i = cellIndex(maze, next.x, next.y);
      if (cameFrom[i] !== -2) continue;
      cameFrom[i] = cellIndex(maze, cell.x, cell.y);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [];
        let cursor = i;
        while (cursor !== -1 && cameFrom[cursor] !== -1) {
          path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
          cursor = cameFrom[cursor];
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

export function pathDistance(maze, start, goal, options = {}) {
  const path = findPath(maze, start, goal, options);
  return path === null ? Infinity : path.length;
}
