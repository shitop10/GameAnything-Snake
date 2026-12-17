// Pure rules for Zhulong: Day-Night Run. No DOM, no Math.random, no Date.
// 钟山符阵盘上的灵蛇烛阴：吞昼灵睁眼入昼、吞夜灵闭眼入夜；阳障昼实夜虚，阴障夜实昼虚。
(() => {
  const W = 19;
  const H = 13;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const BEATS = ['qi', 'foundation', 'core', 'nascent', 'spirit'];
  // Slower opening beat: the first decision is readable at human speed and an
  // input arrives before the next auto step. Each realm still quickens the beat.
  const TICKS = [2600, 2300, 2100, 1950, 1800];
  const MAX_TURNS = 840;
  const DEFAULT_TARGET = 18;
  const GROWTH = 1;
  // 山海经灵蛇烛阴的排盘：两两成对的阳障（赤焰）与阴障（玄冰）门阵，随境界逐组显现。
  // 两列相位门墙：x=6 上阳下阴，x=13 上阴下阳；随境界逐段显现，满墙后只有被当前时辰虚化的半墙可穿。
  const POOL = [
    { x: 6, y: 5, kind: 'yang' }, { x: 6, y: 6, kind: 'yin' }, { x: 6, y: 7, kind: 'yin' },
    { x: 6, y: 4, kind: 'yang' }, { x: 6, y: 8, kind: 'yin' }, { x: 6, y: 3, kind: 'yang' },
    { x: 6, y: 9, kind: 'yin' }, { x: 6, y: 2, kind: 'yang' },
    { x: 6, y: 1, kind: 'yang' }, { x: 6, y: 0, kind: 'yang' }, { x: 6, y: 10, kind: 'yin' },
    { x: 6, y: 11, kind: 'yin' }, { x: 6, y: 12, kind: 'yin' },
    { x: 13, y: 6, kind: 'yin' }, { x: 13, y: 7, kind: 'yang' }, { x: 13, y: 5, kind: 'yin' },
    { x: 13, y: 8, kind: 'yang' }, { x: 13, y: 4, kind: 'yin' },
    { x: 13, y: 9, kind: 'yang' }, { x: 13, y: 3, kind: 'yin' }, { x: 13, y: 10, kind: 'yang' },
    { x: 13, y: 2, kind: 'yin' }, { x: 13, y: 11, kind: 'yang' }, { x: 13, y: 1, kind: 'yin' },
    { x: 13, y: 12, kind: 'yang' }, { x: 13, y: 0, kind: 'yin' }
  ];
  const DIR_IDS = ['up', 'down', 'left', 'right'];
  const DIFFICULTY_TARGETS = { 1: 3, 2: 6, 3: 10 };
  const TURN_BEATS = [0, 2, 8, 25, 60];
  // 可干预的结构参数：K1.nightOpensYang = 1 表示入夜虚化阳障（本作借用规则）；干预案例可改为 0。
  const structure = { K1: { nightOpensYang: 1 } };
  const isSolid = (ob, phase) => ob.kind === 'yang'
    ? (phase === 'day' ? true : structure.K1.nightOpensYang === 0)
    : phase === 'night';

  const realmStepFor = (S) => Math.max(3, Math.ceil((S.target || DEFAULT_TARGET) / 5));
  const realmFor = (S) => Math.min(4, Math.floor(S.foodsEaten / realmStepFor(S)));
  const OB_COUNTS = [8, 13, 18, 22, 26];
  const obstacleCount = (S) => OB_COUNTS[Math.min(S.realm, OB_COUNTS.length - 1)];
  const tickMsFor = (S) => TICKS[Math.min(S.realm, TICKS.length - 1)];
  const cellKey = (x, y) => `${x},${y}`;
  const inside = (x, y) => x >= 0 && x < W && y >= 0 && y < H;

  function terrain(S, x, y) {
    if (!inside(x, y)) return 'wall';
    if (S.snake.some((seg, index) => seg.x === x && seg.y === y && !(index === S.snake.length - 1 && S.grow === 0))) return 'body';
    const ob = S.obstacles.find((o) => o.x === x && o.y === y);
    if (ob) return isSolid(ob, S.phase) ? 'solid' : 'open';
    const food = S.foods.find((f) => f.x === x && f.y === y);
    if (food) return food.kind === 'day' ? 'day-food' : 'night-food';
    return 'clear';
  }

  function freeCells(S) {
    const taken = new Set();
    for (const s of S.snake) taken.add(cellKey(s.x, s.y));
    for (const o of S.obstacles) taken.add(cellKey(o.x, o.y));
    for (const f of S.foods) taken.add(cellKey(f.x, f.y));
    const out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!taken.has(cellKey(x, y))) out.push({ x, y });
    return out;
  }

  function spawnFood(S, kind, t) {
    const cells = freeCells(S);
    if (!cells.length) return;
    const cell = t.pick(cells);
    S.foods.push({ kind, x: cell.x, y: cell.y });
  }

  function headToward(S, action) {
    const dir = action && DIRS[action.id] && action.id !== OPP[S.dir] ? action.id : S.dir;
    const [dx, dy] = DIRS[dir];
    return { x: S.snake[0].x + dx, y: S.snake[0].y + dy, dir };
  }

  function end(S, cause) {
    S.dead = true;
    S.cause = cause;
    S.outcome = 'lost';
    S.events.push({ kind: 'end', cause });
  }

  function faceDir(S, kind) {
    const head = S.snake[0];
    const food = S.foods.find((f) => f.kind === kind);
    if (!food) return 'none';
    const dx = food.x - head.x;
    const dy = food.y - head.y;
    if (dx === 0 && dy === 0) return 'here';
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  }

  function nearestFoodDistance(S) {
    const head = S.snake[0];
    const blocked = new Uint8Array(W * H);
    for (let i = 0; i < S.snake.length - 1; i++) blocked[S.snake[i].y * W + S.snake[i].x] = 1;
    for (const o of S.obstacles) {
      if (isSolid(o, S.phase)) blocked[o.y * W + o.x] = 1;
    }
    const start = head.y * W + head.x;
    const dist = new Int16Array(W * H).fill(-1);
    const queue = [start];
    dist[start] = 0;
    const foodAt = new Set(S.foods.map((f) => f.y * W + f.x));
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      if (foodAt.has(cur) && dist[cur] > 0) return dist[cur];
      const cx = cur % W, cy = (cur - cx) / W;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (dist[ni] !== -1 || blocked[ni]) continue;
        dist[ni] = dist[cur] + 1;
        queue.push(ni);
      }
    }
    return -1;
  }

  const rules = {
    init(seed, t) {
      const snake = [{ x: 4, y: 6 }, { x: 3, y: 6 }, { x: 2, y: 6 }];
      const S = {
        w: W, h: H, snake, dir: 'right', phase: 'day',
        foodsEaten: 0, score: 0, realm: 0, target: DEFAULT_TARGET,
        grow: 0, foods: [], obstacles: [], cause: null, dead: false, won: false,
        events: [], lastAction: null, lastEat: null, realmStep: 4, gatesPassed: 0, outcome: 'playing'
      };
      S.realmStep = realmStepFor(S);
      S.obstacles = POOL.slice(0, obstacleCount(S))
        .filter((o) => !snake.some((s) => s.x === o.x && s.y === o.y))
        .map((o) => ({ x: o.x, y: o.y, kind: o.kind }));
      spawnFood(S, 'day', t);
      spawnFood(S, 'night', t);
      return S;
    },

    actions(S) {
      const out = DIR_IDS.filter((id) => id !== OPP[S.dir]).map((id) => ({ id, type: 'turn' }));
      out.push({ id: 'tick', idle: true, type: 'tick', input: { kind: 'time', everyMs: TICKS[0] } });
      return out;
    },

    apply(S, a, t) {
      S.events = [];
      S.lastAction = a.id;
      const next = headToward(S, a);
      S.dir = next.dir;
      const cell = terrain(S, next.x, next.y);
      if (cell === 'wall') { end(S, 'wall'); return; }
      if (cell === 'solid') {
        const ob = S.obstacles.find((o) => o.x === next.x && o.y === next.y);
        end(S, ob.kind === 'yang' ? 'yang' : 'yin');
        return;
      }
      if (cell === 'body') { end(S, 'self'); return; }
      if (cell === 'open') S.gatesPassed += 1;
      S.snake.unshift({ x: next.x, y: next.y });
      const eaten = S.foods.find((f) => f.x === next.x && f.y === next.y);
      if (eaten) {
        S.grow += GROWTH;
        S.foods = S.foods.filter((f) => f !== eaten);
        S.foodsEaten += 1;
        S.score = S.foodsEaten;
        const prevPhase = S.phase;
        S.phase = eaten.kind;
        S.lastEat = eaten.kind;
        S.events.push({ kind: 'eat', food: eaten.kind, x: next.x, y: next.y });
        if (prevPhase !== S.phase) S.events.push({ kind: 'flip', phase: S.phase });
        if (S.foodsEaten >= S.target) {
          S.won = true;
          S.outcome = 'won';
          S.events.push({ kind: 'win' });
          if (S.grow > 0) S.grow -= 1; else S.snake.pop();
          return;
        }
        spawnFood(S, eaten.kind, t);
        const nextRealm = realmFor(S);
        if (nextRealm > S.realm) {
          S.realm = nextRealm;
          S.events.push({ kind: 'realm', realm: S.realm });
          const want = obstacleCount(S);
          const have = new Set(S.obstacles.map((o) => cellKey(o.x, o.y)));
          for (const o of POOL) {
            if (S.obstacles.length >= want) break;
            if (have.has(cellKey(o.x, o.y))) continue;
            if (S.snake.some((s) => s.x === o.x && s.y === o.y)) continue;
            if (S.foods.some((f) => f.x === o.x && f.y === o.y)) continue;
            S.obstacles.push({ x: o.x, y: o.y, kind: o.kind });
            have.add(cellKey(o.x, o.y));
          }
        }
      }
      if (S.grow > 0) S.grow -= 1; else S.snake.pop();
      if (S.turn + 1 >= MAX_TURNS) { end(S, 'limit'); return; }
      S.events.push({ kind: 'move' });
    },

    status(S) {
      if (S.dead) return 'lost';
      if (S.won || S.foodsEaten >= S.target) return 'won';
      return 'playing';
    },

    phase(S) {
      const turn = S.turn || 0;
      let band = 0;
      for (let i = 0; i < TURN_BEATS.length; i++) if (turn >= TURN_BEATS[i]) band = i;
      return BEATS[Math.min(Math.max(band, S.realm), BEATS.length - 1)];
    },

    progress(S) {
      if (S.foodsEaten >= S.target) return 1;
      const nearest = nearestFoodDistance(S);
      const pull = nearest > 0 ? Math.max(0, 1 - nearest / (W + H - 2)) * 0.45 : 0;
      return (S.foodsEaten + pull) / S.target;
    },

    tickMs: tickMsFor,
    realmStepFor,
    obstaclesForRealm: (S) => obstacleCount(S),

    tags(S, a) {
      const next = headToward(S, a);
      const cell = terrain(S, next.x, next.y);
      if (cell === 'wall' || cell === 'body') return ['K2:violate'];
      // 撞上当前时辰实化的障门：既是 K2 的失误，也正演出了 K1 的误解（以为门还照旧可穿/不辨时辰）。
      if (cell === 'solid') return ['K1:violate', 'K2:violate'];
      // K1 视为昼，瞑为夜：穿入虚化障门、或吞灵换时辰，都是把时辰规则用对。
      if (cell === 'open') return ['K1:follow'];
      if (S.foods.some((f) => f.x === next.x && f.y === next.y)) return ['K1:follow'];
      if (!DIR_IDS.includes(a.id)) return [];
      // 误解：把入夜当成只是画面变暗、门仍堵着，于是站在虚化障门旁却转向绕开它。
      const head = S.snake[0];
      let openGate = null;
      for (const id of DIR_IDS) {
        if (id === OPP[S.dir]) continue;
        const [dx, dy] = DIRS[id];
        const nx = head.x + dx, ny = head.y + dy;
        const gate = S.obstacles.find((q) => q.x === nx && q.y === ny);
        if (gate && !isSolid(gate, S.phase)) { openGate = id; break; }
      }
      if (openGate && a.id !== openGate) return ['K1:violate'];
      return [];
    },

    env: {
      observe(S) {
        const ahead = (dir) => {
          const [dx, dy] = DIRS[dir];
          return terrain(S, S.snake[0].x + dx, S.snake[0].y + dy);
        };
        const leftOf = { up: 'left', left: 'down', down: 'right', right: 'up' }[S.dir];
        const rightOf = { up: 'right', right: 'down', down: 'left', left: 'up' }[S.dir];
        return {
          w: S.w, h: S.h, dir: S.dir, phase: S.phase, realm: S.realm,
          foodsEaten: S.foodsEaten, target: S.target, score: S.score,
          snake: S.snake.map(({ x, y }) => ({ x, y })),
          foods: S.foods.map(({ kind, x, y }) => ({ kind, x, y })),
          obstacles: S.obstacles.map(({ x, y, kind }) => ({ x, y, kind })),
          front: ahead(S.dir), left: ahead(leftOf), right: ahead(rightOf),
          dayDir: faceDir(S, 'day'), nightDir: faceDir(S, 'night')
        };
      },
      task({ seed, split, difficulty, scenario }) {
        const target = DIFFICULTY_TARGETS[difficulty] ?? DEFAULT_TARGET;
        return { target, difficulty };
      },
      setup(S, { spec }) {
        const target = spec?.target ?? DEFAULT_TARGET;
        S.target = target;
        S.realmStep = Math.max(3, Math.ceil(target / 5));
        S.realm = 0;
      },
      verify(S) {
        const outcome = rules.status(S);
        return { success: outcome === 'won', outcome, score: S.foodsEaten };
      },
      counterfactual(S) {
        return [
          { ...S, seed: (S.seed ^ 1) >>> 0 },
          { ...S, _rng: (S._rng ^ 1) >>> 0 }
        ];
      }
    }
  };

  rules.structureParameters = () => JSON.parse(JSON.stringify(structure));
  rules.setStructureParameter = (ruleId, key, value) => { if (structure[ruleId] && Object.hasOwn(structure[ruleId], key)) structure[ruleId][key] = value; };
  rules.resetStructure = () => { structure.K1.nightOpensYang = 1; };

  window.GAME_RULES = rules;
})();
