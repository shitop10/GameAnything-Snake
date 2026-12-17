// Informed baseline: plan a safe route to the nearest reachable orb, read gates by the hour each orb sets.
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ORDER = ['up', 'down', 'left', 'right'];

function blockedSet(snake) {
  const set = new Set();
  for (const seg of snake) set.add(seg.x + ',' + seg.y);
  return set;
}

function walkable(S, x, y, phase, blocked) {
  if (x < 0 || y < 0 || x >= S.w || y >= S.h) return false;
  if (blocked.has(x + ',' + y)) return false;
  for (const o of S.obstacles) {
    if (o.x === x && o.y === y) {
      const solid = (o.kind === 'yang') === (phase === 'day');
      if (solid) return false;
    }
  }
  return true;
}

function explore(S, start, phase, blocked) {
  const dist = new Map();
  const queue = [start];
  dist.set(start.x + ',' + start.y, 0);
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    const d = dist.get(cur.x + ',' + cur.y);
    for (const id of ORDER) {
      const [dx, dy] = DIRS[id];
      const nx = cur.x + dx, ny = cur.y + dy;
      const key = nx + ',' + ny;
      if (dist.has(key)) continue;
      if (!walkable(S, nx, ny, phase, blocked)) continue;
      dist.set(key, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

function evaluate(S, move) {
  const [dx, dy] = DIRS[move];
  const head = S.snake[0];
  const nx = head.x + dx, ny = head.y + dy;
  const body = blockedSet(S.snake.slice(0, S.snake.length - 1));
  if (!walkable(S, nx, ny, S.phase, body)) return null;
  const ate = S.foods.find((f) => f.x === nx && f.y === ny);
  const grows = Boolean(ate);
  const nextSnake = [{ x: nx, y: ny }, ...S.snake];
  if (!grows) nextSnake.pop();
  const phase = ate ? ate.kind : S.phase;
  const blocked = blockedSet(grows ? nextSnake : nextSnake.slice(0, nextSnake.length - 1));
  const dist = explore(S, { x: nx, y: ny }, phase, blocked);
  const free = dist.size;
  let nearest = Infinity;
  for (const f of S.foods) {
    if (ate && f === ate) continue;
    const key = f.x + ',' + f.y;
    if (dist.has(key)) nearest = Math.min(nearest, dist.get(key));
  }
  const tail = nextSnake[nextSnake.length - 1];
  const tailOk = dist.has(tail.x + ',' + tail.y);
  const safe = free >= nextSnake.length + 3 && (grows || tailOk);
  return { nearest, free, ate: ate ? 1 : 0, safe: safe ? 1 : 0 };
}

export function act({ observation, legal }) {
  const S = observation;
  const ids = legal.map((a) => a.id).filter((id) => Object.hasOwn(DIRS, id));
  if (!ids.length) return legal.length ? legal[0].id : 'tick';
  const options = [];
  for (const id of ORDER) {
    if (!ids.includes(id)) continue;
    const score = evaluate(S, id);
    if (score) options.push({ id, ...score });
  }
  if (!options.length) return ids[0];
  const safe = options.filter((o) => o.safe);
  const pool = safe.length ? safe : options;
  pool.sort((a, b) => (safe.length ? 0 : b.free - a.free) ||
    b.ate - a.ate || a.nearest - b.nearest || b.free - a.free ||
    ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  return pool[0].id;
}
