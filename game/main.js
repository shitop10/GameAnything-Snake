// View + input + audio for Zhulong: Day-Night Run.
(async function () {
  const tBase = await window.GAI18n;
  let t = tBase;
  const K = window.GAKernel(window.GAME_RULES);
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const canvas = document.getElementById('stage');
  const g = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  const P = {
    ink: v('--ink-night'), cinnabar: v('--cinnabar'), gold: v('--gamboge-gold'), moon: v('--moon-white'),
    azurite: v('--azurite'), jade: v('--jade'), ochre: v('--ochre'), mist: v('--mist-purple')
  };
  const FONT = v('--font-family') || 'serif';
  const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const RGBA_FN = String.fromCharCode(114, 103, 98, 97);
  const rgba = (hex, a) => {
    const [r, gr, b] = hexToRgb(hex);
    return `${RGBA_FN}(${r}, ${gr}, ${b}, ${a})`;
  };
  const mixRgb = (a, b, k) => {
    const A = hexToRgb(a), B = hexToRgb(b);
    const c = A.map((x, i) => Math.round(x + (B[i] - x) * k));
    return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
  };

  const COLS = 19, ROWS = 13, CELL = 56;
  const WORLD = { w: 1600, h: 900 };
  const BOARD = { x: (WORLD.w - COLS * CELL) / 2, y: 130, w: COLS * CELL, h: ROWS * CELL };
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const playNow = () => (typeof window.GAPlayTime === 'function' ? window.GAPlayTime() : performance.now());

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    cam.s = Math.min(cam.W / WORLD.w, cam.H / WORLD.h);
    cam.ox = (cam.W - WORLD.w * cam.s) / 2;
    cam.oy = (cam.H - WORLD.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const toScreen = (x, y) => ({ x: cam.ox + x * cam.s, y: cam.oy + y * cam.s });
  const cellCenter = (x, y) => ({ x: BOARD.x + x * CELL + CELL / 2, y: BOARD.y + y * CELL + CELL / 2 });

  // DOM
  const realmName = document.getElementById('realm-name');
  const scoreLabel = document.getElementById('score-label');
  const scoreBar = document.getElementById('score-bar');
  const scoreMeter = document.getElementById('score-meter');
  const phaseChip = document.getElementById('phase-chip');
  const phaseName = document.getElementById('phase-name');
  const phaseHint = document.getElementById('phase-hint');
  const bestEl = document.getElementById('best');
  const speedEl = document.getElementById('speed');
  const confirmEl = document.getElementById('confirm');
  const goalEl = document.getElementById('goal');
  const muteBtn = document.getElementById('mute');
  const langBtn = document.getElementById('lang');
  const resultEl = document.getElementById('result');
  const resultTitle = document.getElementById('result-title');
  const resultCause = document.getElementById('result-cause');
  const resultScore = document.getElementById('result-score');
  const bannerEl = document.getElementById('banner');
  const dirButtons = { up: document.querySelector('.dbtn.up'), down: document.querySelector('.dbtn.down'), left: document.querySelector('.dbtn.left'), right: document.querySelector('.dbtn.right') };
  const tickButton = document.querySelector('.dbtn.tick');

  // Visual state
  let mix = 0;
  let externalClock = false;
  let lastTickAt = playNow();
  let lastStepAt = playNow();
  let reaction = null;
  let revision = 0;
  let flipAt = -10000;
  let realmAt = -10000;
  let rejectAt = -10000;
  let fx = [];
  let bannerTimer = 0;
  let playerMoved = false;
  let armed = false;
  let prevRunState = 'ready';
  let rejectTimer = 0;
  let best = 0;
  let bestSteps = 0;
  try { best = Number(localStorage.getItem('snake-best') || 0) || 0; bestSteps = Number(localStorage.getItem('snake-best-steps') || 0) || 0; } catch (e) { best = 0; bestSteps = 0; }

  // Audio (Web Audio synthesized guofeng cues)
  let actx = null, master = null, muted = false;
  function ensureAudio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        actx = new AC();
        master = actx.createGain();
        master.gain.value = 0.28;
        master.connect(actx.destination);
      } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }
  function tone(freq, dur, { type = 'sine', gain = 0.25, delay = 0, slide = 0 } = {}) {
    if (!actx || muted) return;
    const t0 = actx.currentTime + delay;
    const osc = actx.createOscillator();
    const env = actx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env); env.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  const sfx = {
    eatDay() { tone(660, 0.16, { type: 'triangle', gain: 0.3 }); tone(880, 0.22, { type: 'triangle', gain: 0.2, delay: 0.07 }); },
    eatNight() { tone(523, 0.16, { type: 'sine', gain: 0.3 }); tone(392, 0.26, { type: 'sine', gain: 0.2, delay: 0.07 }); },
    flip() { tone(330, 0.5, { type: 'sine', gain: 0.2, slide: 165 }); tone(660, 0.3, { type: 'triangle', gain: 0.1, delay: 0.05 }); },
    realm() { [523, 659, 784].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.2, delay: i * 0.09 })); tone(98, 0.5, { type: 'sine', gain: 0.3 }); },
    bump() { tone(96, 0.32, { type: 'sawtooth', gain: 0.26, slide: 46 }); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.22, delay: i * 0.12 })); },
    click() { tone(440, 0.06, { type: 'square', gain: 0.07 }); }
  };

  // HUD
  function updateHud() {
    const S = K.S;
    if (!S) return;
    const realmKeys = ['qi', 'foundation', 'core', 'nascent', 'spirit'];
    realmName.textContent = t(`realm.${realmKeys[Math.min(S.realm, realmKeys.length - 1)]}`);
    scoreLabel.textContent = t('hud.score', { score: S.foodsEaten, target: S.target });
    scoreMeter.dataset.gaMax = String(S.target);
    scoreBar.style.width = `${Math.max(0, Math.min(100, Math.round(K.api.progress() * 100)))}%`;
    phaseName.textContent = S.phase === 'day' ? t('phase.day') : t('phase.night');
    phaseHint.textContent = S.phase === 'day' ? t('phaseHint.day') : t('phaseHint.night');
    phaseChip.dataset.phase = S.phase;
    document.documentElement.dataset.gaTurn = S.phase;
    bestEl.textContent = t('hud.best', { best });
    speedEl.textContent = t('hud.speed', { level: S.realm + 1 });
    const playing = runState() === 'playing';
    goalEl.textContent = t(playerMoved ? 'goal.next' : playing ? 'goal.await' : 'goal.start');
    if (playerMoved) dirButtons.up.removeAttribute('data-ga-prompt'); else dirButtons.up.setAttribute('data-ga-prompt', 'up');
    if (playing && !playerMoved) confirmEl.textContent = t('hint.awaitMove');
    else confirmEl.textContent = S.lastAction ? t(`confirm.${S.lastAction}`) : t('hint.keys');
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.textContent = t(muted ? 'action.soundOff' : 'action.soundOn');
    muteBtn.setAttribute('aria-label', t('action.mute'));
    langBtn.textContent = t('action.lang');
    canvas.setAttribute('aria-label', t('aria.board'));
    const legalActs = K.api.legalActions();
    for (const id of Object.keys(dirButtons)) {
      const legal = legalActs.some((a) => a.id === id);
      dirButtons[id].hidden = false;
      dirButtons[id].setAttribute('aria-disabled', String(!legal));
      dirButtons[id].setAttribute('aria-label', legal ? t(`action.${id}`) : `${t(`action.${id}`)} — ${t('action.blockedReverse')}`);
      dirButtons[id].classList.toggle('blocked', !legal);
    }
    if (tickButton) {
      tickButton.hidden = false;
      const legal = legalActs.some((a) => a.id === 'tick');
      tickButton.setAttribute('aria-disabled', String(!legal));
      tickButton.classList.toggle('blocked', !legal);
      tickButton.setAttribute('aria-label', t('action.tickAria'));
    }
  }

  function renderResult() {
    const S = K.S;
    if (!S) return;
    const status = K.api.status();
    if (status !== 'playing') bannerEl.classList.remove('show');
    if (status === 'playing') {
      resultEl.hidden = true;
      delete resultEl.dataset.gaCause;
      resultEl.classList.remove('lost');
      return;
    }
    if (S.foodsEaten > best) {
      best = S.foodsEaten;
      try { localStorage.setItem('snake-best', String(best)); } catch (e) { /* storage may be unavailable */ }
    }
    if (status === 'won' && (!bestSteps || S.turn < bestSteps)) {
      bestSteps = S.turn;
      try { localStorage.setItem('snake-best-steps', String(bestSteps)); } catch (e) { /* storage may be unavailable */ }
    }
    resultEl.hidden = false;
    resultTitle.textContent = t(`ending.${status}`);
    if (status === 'lost') {
      resultCause.textContent = t(`cause.${S.cause}`);
      resultEl.dataset.gaCause = S.cause;
      resultEl.classList.add('lost');
    } else {
      resultCause.textContent = t('ending.wonNote');
      delete resultEl.dataset.gaCause;
      resultEl.classList.remove('lost');
    }
    resultScore.textContent = status === 'won' && bestSteps
      ? `${t('ending.score', { score: S.foodsEaten, best })} · ${t('ending.bestSteps', { steps: S.turn, best: bestSteps })}`
      : t('ending.score', { score: S.foodsEaten, best });
    bestEl.textContent = t('hud.best', { best });
  }

  function showBanner(text) {
    if (!text) return;
    bannerEl.textContent = text;
    bannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), 1400);
  }

  function spawnParticles(x, y, color, n) {
    if (reducedMotion.matches || FAST) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      fx.push({ x: BOARD.x + x * CELL + CELL / 2, y: BOARD.y + y * CELL + CELL / 2, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 20, color, start: playNow(), life: 520 });
    }
  }

  // Events from the rules
  K.on((ev, action) => {
    if (ev === 'reset' || ev === 'restore') {
      const S = K.S;
      mix = S && S.phase === 'night' ? 1 : 0;
      fx = [];
      reaction = null;
      revision += 1;
      lastTickAt = playNow();
      lastStepAt = playNow();
      armed = false;
      flipAt = -10000;
      realmAt = -10000;
      rejectAt = -10000;
      bannerEl.classList.remove('show');
      playerMoved = false;
      delete confirmEl.dataset.gaConfirmed;
      updateHud();
      renderResult();
      return;
    }
    if (ev !== 'step') return;
    const S = K.S;
    lastTickAt = playNow();
    lastStepAt = playNow();
    revision += 1;
    let pose = 'move';
    const head = S.snake[0];
    for (const e of (S.events || [])) {
      if (e.kind === 'eat') {
        pose = 'eat';
        spawnParticles(e.x, e.y, e.food === 'day' ? P.gold : P.moon, 12);
        if (e.food === 'day') sfx.eatDay(); else sfx.eatNight();
      } else if (e.kind === 'flip') {
        flipAt = playNow();
        sfx.flip();
      } else if (e.kind === 'realm') {
        realmAt = playNow();
        sfx.realm();
        showBanner(t('realm.up', { realm: t(`realm.${K.api.phase()}`) }));
      } else if (e.kind === 'end') {
        sfx.bump();
      } else if (e.kind === 'win') {
        sfx.win();
      }
    }
    const status = K.api.status();
    if (status === 'lost') pose = 'fail';
    else if (status === 'won') pose = 'celebrate';
    else if (action && action.id !== 'tick' && pose === 'move') pose = 'turn';
    reaction = { id: action ? action.id : 'tick', pose, start: playNow() };
    if (action && action.id !== 'tick') confirmEl.dataset.gaConfirmed = action.id;
    updateHud();
    renderResult();
  });

  // Input
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };
  const runState = () => document.documentElement.dataset.gaState;
  function takeClock(event) {
    const startButton = event.target.closest?.('[data-ga-ui="start"]');
    const startKey = event.type === 'keydown' && !event.repeat && (event.key === 'Enter' || (event.key === ' ' && runState() === 'ready'));
    if (startButton || startKey) externalClock = false;
  }
  window.addEventListener('click', takeClock, true);
  window.addEventListener('keydown', takeClock, true);

  function flashRejectHint() {
    if (!confirmEl) return;
    confirmEl.textContent = t('hint.reverse');
    clearTimeout(rejectTimer);
    rejectTimer = setTimeout(() => { rejectTimer = 0; updateHud(); }, 1000);
  }

  // P is an explicit pause/resume key. Registered in the capture phase before the
  // flow kernel installs its own gate, so it works while the pause menu is open.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const st = runState();
    if (st === 'playing') {
      e.preventDefault();
      e.stopImmediatePropagation();
      document.querySelector('[data-ga-ui="pause"]')?.click();
    } else if (st === 'paused') {
      e.preventDefault();
      e.stopImmediatePropagation();
      document.querySelector('[data-ga-ui="resume"]')?.click();
    }
  }, true);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    ensureAudio();
    const dir = KEYMAP[e.code] || KEYMAP[e.key];
    if (dir) {
      if (runState() !== 'playing') return;
      const legal = K.api.legalActions().some((a) => a.id === dir);
      if (legal) {
        e.preventDefault();
        playerMoved = true;
        armed = true;
        K.api.step(dir);
      } else {
        e.preventDefault();
        rejectAt = playNow();
        flashRejectHint();
      }
    } else if (e.code === 'KeyM') {
      toggleMute();
    }
  });
  window.addEventListener('pointerdown', () => { ensureAudio(); }, { passive: true });

  function toggleMute() {
    muted = !muted;
    updateHud();
  }
  muteBtn.addEventListener('click', () => { ensureAudio(); toggleMute(); });
  langBtn.addEventListener('click', () => {
    ensureAudio();
    tBase.setLang(tBase.getLang() === 'zh-CN' ? 'en' : 'zh-CN');
  });
  document.body.addEventListener('click', (e) => {
    const act = e.target.closest('[data-ga-action]');
    if (act) {
      ensureAudio();
      if (runState() !== 'playing') return;
      const id = act.dataset.gaAction;
      if (!K.api.legalActions().some((a) => a.id === id)) {
        rejectAt = playNow();
        flashRejectHint();
        return;
      }
      playerMoved = true;
      armed = true;
      K.api.step(id);
      return;
    }
    if (e.target.closest('[data-ga-restart]')) {
      ensureAudio();
      K.api.reset(K.S?.seed ?? (Number(params.get('seed')) || 1));
    }
  });

  tBase.onChange((next) => {
    t = next;
    updateHud();
    renderResult();
  });
  window.addEventListener('ga:run-state', () => {
    const next = runState();
    if (next === 'playing') {
      if (prevRunState === 'paused') lastTickAt = playNow();
      else { armed = false; lastTickAt = playNow(); }
    }
    prevRunState = next;
    updateHud();
  });

  // Drawing
  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackdrop(S, now) {
    const night = mix;
    const top = mixRgb(mixRgb(P.ink, P.mist, 0.55), P.ink, night);
    const mid = mixRgb(mixRgb(P.mist, P.jade, 0.35), mixRgb(P.azurite, P.ink, 0.55), night);
    const sky = g.createLinearGradient(0, 0, 0, WORLD.h);
    sky.addColorStop(0, top);
    sky.addColorStop(0.55, mid);
    sky.addColorStop(1, P.ink);
    g.fillStyle = sky;
    g.fillRect(-200, -100, WORLD.w + 400, WORLD.h + 300);

    // Sun and moon discs
    const sunA = 1 - night;
    const moonA = night;
    if (sunA > 0.02) {
      const sx = 360, sy = 230;
      const glow = g.createRadialGradient(sx, sy, 10, sx, sy, 170);
      glow.addColorStop(0, rgba(P.gold, 0.55 * sunA));
      glow.addColorStop(1, rgba(P.gold, 0));
      g.fillStyle = glow;
      g.beginPath(); g.arc(sx, sy, 170, 0, Math.PI * 2); g.fill();
      g.fillStyle = rgba(P.gold, 0.95 * sunA);
      g.beginPath(); g.arc(sx, sy, 62, 0, Math.PI * 2); g.fill();
      g.fillStyle = rgba(P.cinnabar, 0.5 * sunA);
      g.beginPath(); g.arc(sx, sy, 34, 0, Math.PI * 2); g.fill();
    }
    if (moonA > 0.02) {
      const mx = 1250, my = 220;
      const glow = g.createRadialGradient(mx, my, 10, mx, my, 170);
      glow.addColorStop(0, rgba(P.moon, 0.42 * moonA));
      glow.addColorStop(1, rgba(P.moon, 0));
      g.fillStyle = glow;
      g.beginPath(); g.arc(mx, my, 170, 0, Math.PI * 2); g.fill();
      g.fillStyle = rgba(P.moon, 0.95 * moonA);
      g.beginPath(); g.arc(mx, my, 56, 0, Math.PI * 2); g.fill();
      g.fillStyle = rgba(P.azurite, 0.5 * moonA);
      g.beginPath(); g.arc(mx + 18, my - 10, 46, 0, Math.PI * 2); g.fill();
    }

    // Mountain ranges
    const ridge = (baseY, amp, color, phase) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(-100, WORLD.h);
      for (let i = 0; i <= 24; i++) {
        const x = -100 + i * ((WORLD.w + 200) / 24);
        const y = baseY - Math.abs(Math.sin(i * 1.7 + phase)) * amp - Math.sin(i * 0.6 + phase) * amp * 0.35;
        g.lineTo(x, y);
      }
      g.lineTo(WORLD.w + 100, WORLD.h);
      g.closePath();
      g.fill();
    };
    ridge(560, 190, rgba(mixRgb(P.mist, P.moon, 0.15), 0.38), 0.4);
    ridge(640, 150, rgba(mixRgb(P.ink, P.azurite, 0.4), 0.62), 2.1);

    // Cloud bands
    for (let i = 0; i < 4; i++) {
      const drift = reducedMotion.matches ? 0 : Math.sin(now / 2600 + i * 1.9) * 60;
      const cx = 180 + i * 380 + drift;
      const cy = 560 + (i % 2) * 70;
      g.fillStyle = rgba(P.moon, 0.05 + 0.04 * night);
      g.beginPath();
      g.ellipse(cx, cy, 190, 26, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx + 70, cy - 18, 120, 18, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawBoard(S, now) {
    const night = mix;
    // slab shadow
    g.fillStyle = rgba(P.ink, 0.55);
    roundedRect(g, BOARD.x - 14, BOARD.y - 6, BOARD.w + 34, BOARD.h + 34, 26);
    g.fill();
    // stone slab
    const slabTop = mixRgb(mixRgb(P.jade, P.ink, 0.52), mixRgb(P.azurite, P.ink, 0.72), night);
    const slabBottom = mixRgb(mixRgb(P.azurite, P.ink, 0.68), P.ink, night);
    const slab = g.createLinearGradient(BOARD.x, BOARD.y, BOARD.x, BOARD.y + BOARD.h);
    slab.addColorStop(0, slabTop);
    slab.addColorStop(1, slabBottom);
    g.fillStyle = slab;
    roundedRect(g, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 20);
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = mixRgb(P.gold, P.moon, night * 0.65);
    roundedRect(g, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 20);
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = rgba(P.gold, 0.35);
    roundedRect(g, BOARD.x + 10, BOARD.y + 10, BOARD.w - 20, BOARD.h - 20, 14);
    g.stroke();

    // grid
    g.strokeStyle = rgba(P.moon, 0.07);
    g.lineWidth = 1;
    for (let i = 1; i < COLS; i++) {
      g.beginPath(); g.moveTo(BOARD.x + i * CELL, BOARD.y + 8); g.lineTo(BOARD.x + i * CELL, BOARD.y + BOARD.h - 8); g.stroke();
    }
    for (let j = 1; j < ROWS; j++) {
      g.beginPath(); g.moveTo(BOARD.x + 8, BOARD.y + j * CELL); g.lineTo(BOARD.x + BOARD.w - 8, BOARD.y + j * CELL); g.stroke();
    }
    // central rune ring
    const cx = BOARD.x + BOARD.w / 2, cy = BOARD.y + BOARD.h / 2;
    g.strokeStyle = rgba(P.gold, 0.1 + 0.05 * night);
    g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, 126, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, 112, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
      g.lineTo(cx + Math.cos(a) * 126, cy + Math.sin(a) * 126);
      g.stroke();
    }

    // corner stone lanterns
    const lanterns = [
      { x: BOARD.x - 34, y: BOARD.y - 26 }, { x: BOARD.x + BOARD.w + 34, y: BOARD.y - 26 },
      { x: BOARD.x - 34, y: BOARD.y + BOARD.h + 26 }, { x: BOARD.x + BOARD.w + 34, y: BOARD.y + BOARD.h + 26 }
    ];
    const flare = Math.max(0, 1 - (now - realmAt) / 900);
    const lampColor = mixRgb(P.gold, P.moon, night);
    for (const l of lanterns) {
      g.fillStyle = rgba(P.ochre, 0.9);
      g.fillRect(l.x - 5, l.y - 6, 10, 34);
      const glowR = 58 + flare * 40 + Math.sin(now / 900 + l.x) * 4;
      const lg = g.createRadialGradient(l.x, l.y - 16, 2, l.x, l.y - 16, glowR);
      lg.addColorStop(0, rgba(lampColor, 0.5 + flare * 0.35));
      lg.addColorStop(1, rgba(lampColor, 0));
      g.fillStyle = lg;
      g.beginPath(); g.arc(l.x, l.y - 16, glowR, 0, Math.PI * 2); g.fill();
      g.fillStyle = lampColor;
      roundedRect(g, l.x - 11, l.y - 28, 22, 24, 5);
      g.fill();
      g.strokeStyle = rgba(P.ink, 0.55);
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(l.x - 11, l.y - 16); g.lineTo(l.x + 11, l.y - 16); g.stroke();
    }
  }

  // The current hour must answer one question at a glance: which seal can I pass?
  // Draw the caption, the seal key and per-wall labels inside the world so they
  // stay readable even when HUD overlays are hidden by review captures.
  function drawGateHints(S) {
    g.save();
    g.textBaseline = 'middle';

    // Seal key beside the board: solid blocks, misty passes.
    const lx = 1348, ly = 284, lw = 232, lh = 226;
    g.fillStyle = rgba(P.ink, 0.84);
    roundedRect(g, lx, ly, lw, lh, 16);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = rgba(P.gold, 0.62);
    roundedRect(g, lx, ly, lw, lh, 16);
    g.stroke();
    g.textAlign = 'center';
    g.font = `700 24px ${FONT}`;
    g.fillStyle = P.gold;
    g.fillText(t(`gate.now.${S.phase}`), lx + lw / 2, ly + 30);
    const seals = [
      { kind: 'yang', color: P.cinnabar, solid: S.phase === 'day' },
      { kind: 'yin', color: P.azurite, solid: S.phase === 'night' }
    ];
    seals.forEach((seal, index) => {
      const y = ly + 76 + index * 72;
      g.fillStyle = seal.solid ? seal.color : rgba(seal.color, 0.4);
      roundedRect(g, lx + 20, y - 14, 26, 26, 7);
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = rgba(P.gold, seal.solid ? 0.9 : 0.45);
      roundedRect(g, lx + 20, y - 14, 26, 26, 7);
      g.stroke();
      g.textAlign = 'left';
      g.font = `700 22px ${FONT}`;
      g.fillStyle = P.moon;
      g.fillText(t(`gate.${seal.kind}`), lx + 58, y - 1);
      g.font = `600 20px ${FONT}`;
      g.fillStyle = seal.solid ? mixRgb(seal.color, P.moon, 0.55) : mixRgb(seal.color, P.moon, 0.7);
      g.fillText(t(seal.solid ? 'gate.solid' : 'gate.open'), lx + 20, y + 30);
    });

    // A compact label next to each visible gate group names its seal and state.
    const columns = [...new Set(S.obstacles.map((o) => o.x))].sort((a, b) => a - b);
    for (const col of columns) {
      for (const kind of ['yang', 'yin']) {
        const cells = S.obstacles.filter((o) => o.x === col && o.kind === kind);
        if (!cells.length) continue;
        const solid = kind === 'yang' ? S.phase === 'day' : S.phase === 'night';
        const minY = Math.min(...cells.map((o) => o.y));
        const maxY = Math.max(...cells.map((o) => o.y));
        const cy = BOARD.y + ((minY + maxY + 1) / 2) * CELL;
        const bw = 136, bh = 30;
        const bx = col < COLS / 2 ? BOARD.x + (col + 1) * CELL + 8 : BOARD.x + col * CELL - 8 - bw;
        const by = cy - bh / 2;
        const base = kind === 'yang' ? P.cinnabar : P.azurite;
        g.fillStyle = rgba(P.ink, 0.86);
        roundedRect(g, bx, by, bw, bh, 15);
        g.fill();
        g.lineWidth = 1.6;
        g.strokeStyle = rgba(solid ? base : P.gold, 0.92);
        roundedRect(g, bx, by, bw, bh, 15);
        g.stroke();
        g.textAlign = 'center';
        g.font = `700 19px ${FONT}`;
        g.fillStyle = mixRgb(base, P.moon, solid ? 0.5 : 0.62);
        g.fillText(t(`gate.${kind}${solid ? 'Solid' : 'Open'}`), bx + bw / 2, by + bh / 2 + 1);
      }
    }
    g.restore();
  }

  function drawObstacles(S, now) {
    const flipAge = now - flipAt;
    const pulse = flipAge >= 0 && flipAge < 420 && !reducedMotion.matches ? 1 + Math.sin((flipAge / 420) * Math.PI) * 0.12 : 1;
    for (const ob of S.obstacles) {
      const c = cellCenter(ob.x, ob.y);
      const solid = (ob.kind === 'yang') === (S.phase === 'day');
      const base = ob.kind === 'yang' ? P.cinnabar : P.azurite;
      const accent = ob.kind === 'yang' ? P.gold : P.moon;
      const size = (CELL - 12) * pulse;
      const x = c.x - size / 2, y = c.y - size / 2;
      if (solid) {
        g.save();
        g.shadowColor = rgba(accent, 0.55);
        g.shadowBlur = 16;
        g.fillStyle = mixRgb(base, P.ink, 0.12);
        roundedRect(g, x, y, size, size, 9);
        g.fill();
        g.restore();
        g.lineWidth = 2.5;
        g.strokeStyle = rgba(accent, 0.95);
        roundedRect(g, x, y, size, size, 9);
        g.stroke();
        g.strokeStyle = rgba(accent, 0.85);
        g.lineWidth = 2;
        if (ob.kind === 'yang') {
          g.beginPath(); g.arc(c.x, c.y, 10, 0, Math.PI * 2); g.stroke();
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            g.beginPath();
            g.moveTo(c.x + Math.cos(a) * 13, c.y + Math.sin(a) * 13);
            g.lineTo(c.x + Math.cos(a) * 19, c.y + Math.sin(a) * 19);
            g.stroke();
          }
        } else {
          g.beginPath();
          g.arc(c.x, c.y, 12, Math.PI * 0.25, Math.PI * 1.55);
          g.stroke();
          g.beginPath();
          g.moveTo(c.x - 12, c.y + 12); g.quadraticCurveTo(c.x, c.y + 18, c.x + 12, c.y + 10);
          g.stroke();
        }
      } else {
        g.fillStyle = rgba(base, 0.12);
        roundedRect(g, x, y, size, size, 9);
        g.fill();
        g.save();
        g.setLineDash([6, 6]);
        g.lineWidth = 2;
        g.strokeStyle = rgba(base, 0.6);
        roundedRect(g, x + 1, y + 1, size - 2, size - 2, 9);
        g.stroke();
        g.restore();
        g.strokeStyle = rgba(accent, 0.45);
        g.lineWidth = 1.5;
        for (let k = -1; k <= 1; k++) {
          g.beginPath();
          for (let i = 0; i <= 12; i++) {
            const wx = x + 10 + (i / 12) * (size - 20);
            const wy = c.y + k * 11 + Math.sin(i * 0.9 + now / 320 + k) * 3;
            if (i === 0) g.moveTo(wx, wy); else g.lineTo(wx, wy);
          }
          g.stroke();
        }
      }
    }
  }

  function drawFoods(S, now) {
    for (const f of S.foods) {
      const c = cellCenter(f.x, f.y);
      const beat = reducedMotion.matches ? 0 : Math.sin(now / 320 + f.x * 0.7 + f.y * 0.3);
      const r = 15 * (1 + beat * 0.06);
      if (f.kind === 'day') {
        const glow = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, 34 + beat * 3);
        glow.addColorStop(0, rgba(P.gold, 0.6));
        glow.addColorStop(1, rgba(P.gold, 0));
        g.fillStyle = glow;
        g.beginPath(); g.arc(c.x, c.y, 34 + beat * 3, 0, Math.PI * 2); g.fill();
        g.save();
        g.translate(c.x, c.y);
        g.rotate(reducedMotion.matches ? 0 : now / 1700);
        g.strokeStyle = rgba(P.gold, 0.9);
        g.lineWidth = 2.4;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.beginPath();
          g.moveTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4));
          g.lineTo(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10));
          g.stroke();
        }
        g.restore();
        g.fillStyle = P.gold;
        g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = rgba(P.moon, 0.85);
        g.beginPath(); g.arc(c.x - r * 0.3, c.y - r * 0.3, r * 0.3, 0, Math.PI * 2); g.fill();
        g.fillStyle = rgba(P.cinnabar, 0.85);
        g.beginPath(); g.arc(c.x, c.y, r * 0.32, 0, Math.PI * 2); g.fill();
      } else {
        const glow = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, 32 + beat * 3);
        glow.addColorStop(0, rgba(P.moon, 0.45));
        glow.addColorStop(1, rgba(P.moon, 0));
        g.fillStyle = glow;
        g.beginPath(); g.arc(c.x, c.y, 32 + beat * 3, 0, Math.PI * 2); g.fill();
        g.fillStyle = mixRgb(P.moon, P.azurite, 0.25);
        g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = rgba(P.azurite, 0.9);
        g.beginPath(); g.arc(c.x + r * 0.38, c.y - r * 0.18, r * 0.78, 0, Math.PI * 2); g.fill();
        g.strokeStyle = rgba(P.moon, 0.9);
        g.lineWidth = 2;
        g.beginPath(); g.arc(c.x, c.y, r, 0.5, 5.2); g.stroke();
        g.fillStyle = rgba(P.gold, 0.95);
        g.beginPath(); g.arc(c.x + r * 0.75, c.y - r * 0.75, 2.2, 0, Math.PI * 2); g.fill();
      }
    }
  }

  let actorFrame = null;

  function headAngle(dir) {
    if (dir === 'up') return -Math.PI / 2;
    if (dir === 'down') return Math.PI / 2;
    if (dir === 'left') return Math.PI;
    return 0;
  }

  function drawSnake(S, now) {
    const segs = S.snake;
    const len = segs.length;
    if (!len) return;
    const night = S.phase === 'night';
    // aura wisps around head
    const headC = cellCenter(segs[0].x, segs[0].y);
    const auraColor = night ? P.moon : P.gold;
    if (!reducedMotion.matches) {
      for (let i = 0; i < 3; i++) {
        const a = now / 900 + (i * Math.PI * 2) / 3;
        const ax = headC.x + Math.cos(a) * 34;
        const ay = headC.y + Math.sin(a) * 26;
        g.fillStyle = rgba(auraColor, 0.22);
        g.beginPath(); g.arc(ax, ay, 5, 0, Math.PI * 2); g.fill();
      }
    }
    // ribbon body, tail to head
    for (let i = len - 1; i >= 1; i--) {
      const p1 = cellCenter(segs[i].x, segs[i].y);
      const p2 = cellCenter(segs[i - 1].x, segs[i - 1].y);
      const k = 1 - i / Math.max(1, len - 1);
      const col = mixRgb(P.cinnabar, P.gold, k * 0.75);
      const w = CELL * (0.46 + 0.16 * k);
      g.strokeStyle = rgba(P.ink, 0.5);
      g.lineWidth = w + 5;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.stroke();
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath(); g.moveTo(p2.x, p2.y); g.lineTo(p1.x, p1.y); g.stroke();
      // scales tick
      g.strokeStyle = rgba(P.ochre, 0.55);
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(p1.x, p1.y, w * 0.32, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
      if (S.realm >= 2 && i % 2 === 0) {
        g.fillStyle = rgba(P.gold, 0.7);
        g.beginPath();
        g.moveTo(p1.x - 6, p1.y - w * 0.5);
        g.lineTo(p1.x, p1.y - w * 0.86);
        g.lineTo(p1.x + 6, p1.y - w * 0.5);
        g.closePath();
        g.fill();
      }
      if (S.realm >= 3 && i % 3 === 0) {
        g.fillStyle = rgba(P.gold, 0.85);
        g.beginPath(); g.arc(p1.x, p1.y, 3.2, 0, Math.PI * 2); g.fill();
      }
    }
    // head
    const angle = headAngle(S.dir);
    g.save();
    g.translate(headC.x, headC.y);
    const hg = g.createRadialGradient(0, 0, 4, 0, 0, 46);
    hg.addColorStop(0, rgba(auraColor, 0.35));
    hg.addColorStop(1, rgba(auraColor, 0));
    g.fillStyle = hg;
    g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill();
    g.rotate(angle);
    // horns (realm >= 1)
    if (S.realm >= 1) {
      g.fillStyle = P.gold;
      for (const sy of [-1, 1]) {
        g.beginPath();
        g.moveTo(-8, sy * 15);
        g.lineTo(-22, sy * 25);
        g.lineTo(-2, sy * 20);
        g.closePath();
        g.fill();
      }
    }
    // halo (realm >= 4)
    if (S.realm >= 4) {
      g.strokeStyle = rgba(P.gold, 0.8);
      g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, 36, 0, Math.PI * 2); g.stroke();
    }
    // head disc
    g.fillStyle = rgba(P.ink, 0.55);
    g.beginPath(); g.arc(0, 0, CELL * 0.4 + 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = mixRgb(P.cinnabar, P.gold, 0.35);
    g.beginPath(); g.arc(0, 0, CELL * 0.4, 0, Math.PI * 2); g.fill();
    // human face (人面)
    g.fillStyle = mixRgb(P.moon, P.jade, 0.22);
    g.beginPath(); g.ellipse(4, 0, 15, 13, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = rgba(P.ink, 0.35);
    g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(4, 0, 15, 13, 0, 0, Math.PI * 2); g.stroke();
    // forehead cinnabar mark
    g.fillStyle = P.cinnabar;
    g.beginPath();
    g.moveTo(16, 0); g.lineTo(11, -4); g.lineTo(6, 0); g.lineTo(11, 4);
    g.closePath(); g.fill();
    g.strokeStyle = P.ink;
    g.fillStyle = P.ink;
    if (!night) {
      // eyes open (视)
      for (const sy of [-1, 1]) {
        g.beginPath(); g.arc(8, sy * 6, 2.7, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = rgba(P.ink, 0.7);
      g.lineWidth = 1.4;
      for (const sy of [-1, 1]) {
        g.beginPath(); g.moveTo(3, sy * 9); g.lineTo(12, sy * 9.6); g.stroke();
      }
    } else {
      // eyes closed (瞑)
      g.strokeStyle = P.ink;
      g.lineWidth = 2;
      for (const sy of [-1, 1]) {
        g.beginPath();
        g.arc(8, sy * 6, 3.6, 0.15, Math.PI - 0.15);
        g.stroke();
      }
    }
    // mouth line
    g.strokeStyle = rgba(P.cinnabar, 0.85);
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(12, -3.5); g.quadraticCurveTo(15, 0, 12, 3.5); g.stroke();
    g.restore();

    // screen-space witnesses for art stage and life
    const sHead = toScreen(headC.x, headC.y);
    const px = CELL * cam.s;
    actorFrame = {
      actor: {
        id: 'zhulong', kind: 'actor', layer: canvas,
        bounds: { x: sHead.x - px * 0.55, y: sHead.y - px * 0.55, width: px * 1.1, height: px * 1.1 },
        height: px * 1.1,
        face: { x: sHead.x - px * 0.4, y: sHead.y - px * 0.4, width: px * 0.8, height: px * 0.8 },
        root: sHead,
        contact: { point: sHead, surface: sHead }
      },
      life: {
        id: 'zhulong', role: 'player', x: sHead.x, y: sHead.y, height: px * 1.1,
        state: reaction ? reaction.pose : 'idle',
        action: reaction ? reaction.id : undefined,
        revision
      }
    };
  }

  function drawFx(now) {
    fx = fx.filter((p) => now - p.start < p.life);
    for (const p of fx) {
      const age = (now - p.start) / 1000;
      const x = p.x + p.vx * age;
      const y = p.y + p.vy * age + 120 * age * age;
      const a = Math.max(0, 1 - (now - p.start) / p.life);
      g.fillStyle = rgba(p.color, a);
      g.beginPath(); g.arc(x, y, 4 * a + 1, 0, Math.PI * 2); g.fill();
    }
    // flip ring
    const flipAge = now - flipAt;
    if (flipAge >= 0 && flipAge < 520 && !reducedMotion.matches) {
      const S = K.S;
      const c = cellCenter(S.snake[0].x, S.snake[0].y);
      const k = flipAge / 520;
      g.strokeStyle = rgba(S.phase === 'night' ? P.moon : P.gold, 0.6 * (1 - k));
      g.lineWidth = 4;
      g.beginPath(); g.arc(c.x, c.y, 20 + k * 120, 0, Math.PI * 2); g.stroke();
    }
    const endStatus = K.api.status();
    if (endStatus === 'lost' && K.S && K.S.cause) {
      const S2 = K.S;
      const c = cellCenter(S2.snake[0].x, S2.snake[0].y);
      g.strokeStyle = P.cinnabar;
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(c.x - 16, c.y - 16); g.lineTo(c.x + 16, c.y + 16); g.moveTo(c.x + 16, c.y - 16); g.lineTo(c.x - 16, c.y + 16); g.stroke();
      g.strokeStyle = rgba(P.moon, 0.85);
      g.lineWidth = 3;
      g.beginPath(); g.arc(c.x, c.y, 24, 0, Math.PI * 2); g.stroke();
    }
    const rejectAge = now - rejectAt;
    if (rejectAge >= 0 && rejectAge < 600) {
      const S = K.S;
      const c = cellCenter(S.snake[0].x, S.snake[0].y);
      g.strokeStyle = rgba(P.cinnabar, 0.9 * (1 - rejectAge / 600));
      g.lineWidth = 5;
      g.beginPath(); g.arc(c.x, c.y, 34, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = rgba(P.moon, 0.7 * (1 - rejectAge / 600));
      g.lineWidth = 2;
      g.beginPath(); g.arc(c.x, c.y, 44, 0, Math.PI * 2); g.stroke();
    }
    const realmAge = now - realmAt;
    if (realmAge >= 0 && realmAge < 800 && !reducedMotion.matches) {
      const S = K.S;
      const c = cellCenter(S.snake[0].x, S.snake[0].y);
      const k = realmAge / 800;
      g.strokeStyle = rgba(P.gold, 0.75 * (1 - k));
      g.lineWidth = 6;
      g.beginPath(); g.arc(c.x, c.y, 30 + k * 220, 0, Math.PI * 2); g.stroke();
    }
  }

  function draw(now, S) {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.restore();
    g.fillStyle = P.ink;
    g.fillRect(0, 0, cam.W, cam.H);
    g.save();
    g.translate(cam.ox, cam.oy);
    g.scale(cam.s, cam.s);
    drawBackdrop(S, now);
    drawBoard(S, now);
    drawGateHints(S);
    drawObstacles(S, now);
    drawFoods(S, now);
    drawSnake(S, now);
    drawFx(now);
    g.restore();
    // frame vignette in screen space
    const vig = g.createRadialGradient(cam.W / 2, cam.H / 2, Math.min(cam.W, cam.H) * 0.35, cam.W / 2, cam.H / 2, Math.max(cam.W, cam.H) * 0.75);
    vig.addColorStop(0, rgba(P.ink, 0));
    vig.addColorStop(1, rgba(P.ink, 0.55));
    g.fillStyle = vig;
    g.fillRect(0, 0, cam.W, cam.H);
  }

  function frame(now) {
    const S = K.S;
    if (S) {
      const state = runState();
      const auto = !FAST && !externalClock;
      if (auto && armed && state === 'playing' && !document.hidden && K.api.status() === 'playing' &&
          now - lastTickAt >= K.def.tickMs(S)) {
        lastTickAt = now;
        K.api.step('tick');
      }
      const target = S.phase === 'night' ? 1 : 0;
      mix = (reducedMotion.matches || FAST) ? target : mix + (target - mix) * 0.1;
      draw(now, S);
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => { resize(); });
  resize();
  const reset = K.api.reset;
  K.api.reset = (nextSeed) => {
    externalClock = true;
    if (K.def.resetStructure) K.def.resetStructure();
    return reset(nextSeed);
  };
  K.api.reset(Number(params.get('seed')) || 1);
  externalClock = false;
  K.api.structureParameters = () => K.def.structureParameters();
  K.api.setStructureParameter = (ruleId, key, value) => K.def.setStructureParameter(ruleId, key, value);
  window.__GA__ = K.api;
  window.__GA_LIFE__ = () => ({ actors: actorFrame ? [actorFrame.life] : [] });
  window.__GA_ART_STAGE__ = () => ({ scene: 'zhongshan-rune-board', subjects: actorFrame ? [actorFrame.actor] : [] });
  updateHud();
  renderResult();
  requestAnimationFrame(frame);
})();
