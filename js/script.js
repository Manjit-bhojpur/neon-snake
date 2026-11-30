/**
 * NEON SNAKE – script.js
 * Complete game logic: movement, collision, scoring, difficulty,
 * sound (Web Audio API), countdown, pause/resume, local storage.
 */

'use strict';

/* ============================================================
   1. CONSTANTS & CONFIGURATION
   ============================================================ */

const GRID_SIZE = 20; // number of cells per row/column

const DIFFICULTY = {
  easy:   { initialSpeed: 130, speedStep: 5,  minSpeed: 80  },
  medium: { initialSpeed: 100, speedStep: 7,  minSpeed: 55  },
  hard:   { initialSpeed: 70,  speedStep: 10, minSpeed: 35  },
};

const COLORS = {
  bg:          '#0d1117',
  grid:        'rgba(57,255,20,0.03)',
  snakeHead:   '#39ff14',
  snakeBody:   '#1db814',
  snakeOutline:'#0a3d00',
  food:        '#ff2d78',
  foodGlow:    'rgba(255,45,120,0.6)',
  scoreFlash:  '#ffe600',
};

const DIRECTIONS = {
  UP:    { x: 0,  y: -1 },
  DOWN:  { x: 0,  y:  1 },
  LEFT:  { x: -1, y:  0 },
  RIGHT: { x: 1,  y:  0 },
};

const OPPOSITE = {
  UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT',
};

/* ============================================================
   2. GAME STATE
   ============================================================ */

const state = {
  phase:        'start',   // start | countdown | playing | paused | gameover
  difficulty:   'medium',
  score:        0,
  best:         0,
  level:        1,
  muted:        false,
  snake:        [],
  direction:    DIRECTIONS.RIGHT,
  nextDir:      DIRECTIONS.RIGHT,
  nextDirKey:   'RIGHT',
  currentDirKey:'RIGHT',
  food:         null,
  loop:         null,
  speed:        100,
  frameCount:   0,
  foodAnim:     0,          // for pulsing food animation
  newRecord:    false,
};

/* ============================================================
   3. DOM REFERENCES
   ============================================================ */

const canvas        = document.getElementById('gameCanvas');
const ctx           = canvas.getContext('2d');
const canvasContainer = document.getElementById('canvasContainer');

const scoreDisplay  = document.getElementById('scoreDisplay');
const bestDisplay   = document.getElementById('bestDisplay');
const levelDisplay  = document.getElementById('levelDisplay');

const startScreen   = document.getElementById('startScreen');
const countdownScreen = document.getElementById('countdownScreen');
const countdownNum  = document.getElementById('countdownNum');
const pauseScreen   = document.getElementById('pauseScreen');
const gameOverScreen= document.getElementById('gameOverScreen');

const startBtn      = document.getElementById('startBtn');
const resumeBtn     = document.getElementById('resumeBtn');
const pauseBtn      = document.getElementById('pauseBtn');
const restartBtn    = document.getElementById('restartBtn');
const backToMenuBtn = document.getElementById('backToMenuBtn');
const inGameRestartBtn = document.getElementById('inGameRestartBtn');
const pauseRestartBtn  = document.getElementById('pauseRestartBtn');
const muteBtn       = document.getElementById('muteBtn');

const actionBar     = document.getElementById('actionBar');
const dpadContainer = document.getElementById('dpadContainer');

const finalScore    = document.getElementById('finalScore');
const finalBest     = document.getElementById('finalBest');
const newRecordRow  = document.getElementById('newRecordRow');
const pauseScore    = document.getElementById('pauseScore');

const soundOnIcon   = document.getElementById('soundOnIcon');
const soundOffIcon  = document.getElementById('soundOffIcon');

const diffBtns      = document.querySelectorAll('.diff-btn');

/* ============================================================
   4. AUDIO ENGINE (Web Audio API)
   ============================================================ */

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(frequency, type, duration, volume, startTime) {
  if (state.muted) return;
  const ctx2 = getAudioCtx();
  if (!ctx2) return;
  try {
    const osc  = ctx2.createOscillator();
    const gain = ctx2.createGain();
    osc.connect(gain);
    gain.connect(ctx2.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.start(startTime);
    osc.stop(startTime + duration);
  } catch (e) {}
}

function playEatSound() {
  const ctx2 = getAudioCtx();
  if (!ctx2 || state.muted) return;
  const t = ctx2.currentTime;
  playTone(523, 'square', 0.07, 0.15, t);
  playTone(659, 'square', 0.07, 0.12, t + 0.07);
}

function playGameOverSound() {
  const ctx2 = getAudioCtx();
  if (!ctx2 || state.muted) return;
  const t = ctx2.currentTime;
  playTone(440, 'sawtooth', 0.15, 0.3, t);
  playTone(330, 'sawtooth', 0.15, 0.3, t + 0.15);
  playTone(220, 'sawtooth', 0.3,  0.3, t + 0.30);
}

function playCountdownBeep(isGo) {
  const ctx2 = getAudioCtx();
  if (!ctx2 || state.muted) return;
  const t = ctx2.currentTime;
  if (isGo) {
    playTone(880, 'square', 0.2, 0.2, t);
  } else {
    playTone(440, 'square', 0.1, 0.15, t);
  }
}

/* ============================================================
   5. CANVAS SETUP & SIZING
   ============================================================ */

let cellSize = 20;
let cols = GRID_SIZE;
let rows = GRID_SIZE;

function resizeCanvas() {
  const container = canvasContainer;
  const size = container.clientWidth; // square; CSS ensures aspect-ratio 1/1
  canvas.width  = size;
  canvas.height = size;
  cellSize = Math.floor(size / GRID_SIZE);
  cols = GRID_SIZE;
  rows = GRID_SIZE;
  if (state.phase === 'playing' || state.phase === 'paused') {
    drawGame();
  } else {
    drawEmptyGrid();
  }
}

window.addEventListener('resize', resizeCanvas);

/* ============================================================
   6. DRAWING ENGINE
   ============================================================ */

function clearCanvas() {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawGrid() {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= GRID_SIZE; i++) {
    const x = i * cellSize;
    const y = i * cellSize;
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height);
    ctx.moveTo(0, y); ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function drawEmptyGrid() {
  clearCanvas();
  drawGrid();
}

function roundRect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function drawSnake() {
  const snake = state.snake;
  const len   = snake.length;

  for (let i = len - 1; i >= 0; i--) {
    const seg  = snake[i];
    const px   = seg.x * cellSize;
    const py   = seg.y * cellSize;
    const pad  = i === 0 ? 1 : 2;
    const r    = i === 0 ? 4 : 3;
    const size = cellSize - pad * 2;

    // Body gradient based on position
    const ratio = i / Math.max(len - 1, 1);
    const alpha = 0.5 + 0.5 * (1 - ratio);

    if (i === 0) {
      // Head glow
      ctx.shadowColor = '#39ff14';
      ctx.shadowBlur  = 12;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur  = 0;
    }

    // Fill
    const green = i === 0 ? COLORS.snakeHead : COLORS.snakeBody;
    ctx.fillStyle = green;
    ctx.globalAlpha = alpha;
    roundRect(px + pad, py + pad, size, size, r);
    ctx.fill();

    // Outline
    ctx.strokeStyle = COLORS.snakeOutline;
    ctx.lineWidth   = 1;
    ctx.stroke();

    ctx.globalAlpha = 1;

    // Eyes on head
    if (i === 0) {
      ctx.shadowBlur = 0;
      drawEyes(seg, state.nextDirKey);
    }
  }

  ctx.shadowBlur = 0;
}

function drawEyes(seg, dirKey) {
  const px = seg.x * cellSize;
  const py = seg.y * cellSize;
  const c  = cellSize;
  const r  = Math.max(2, cellSize * 0.1);

  let e1x, e1y, e2x, e2y;

  if (dirKey === 'RIGHT') { e1x = px+c*0.65; e1y = py+c*0.25; e2x = px+c*0.65; e2y = py+c*0.72; }
  else if (dirKey === 'LEFT')  { e1x = px+c*0.35; e1y = py+c*0.25; e2x = px+c*0.35; e2y = py+c*0.72; }
  else if (dirKey === 'UP')    { e1x = px+c*0.25; e1y = py+c*0.35; e2x = px+c*0.72; e2y = py+c*0.35; }
  else                         { e1x = px+c*0.25; e1y = py+c*0.65; e2x = px+c*0.72; e2y = py+c*0.65; }

  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'transparent';
  [[e1x,e1y],[e2x,e2y]].forEach(([ex,ey]) => {
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#0a0a0f';
    ctx.beginPath();
    ctx.arc(ex + r*0.2, ey + r*0.2, r*0.5, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#fff';
  });
}

function drawFood() {
  if (!state.food) return;
  const f   = state.food;
  const px  = f.x * cellSize + cellSize / 2;
  const py  = f.y * cellSize + cellSize / 2;
  const r   = (cellSize * 0.38) * (1 + 0.08 * Math.sin(state.foodAnim));

  // Outer glow
  const gradient = ctx.createRadialGradient(px, py, 0, px, py, r * 2.5);
  gradient.addColorStop(0,   'rgba(255,45,120,0.4)');
  gradient.addColorStop(1,   'rgba(255,45,120,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(px, py, r * 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Inner glow
  ctx.shadowColor = '#ff2d78';
  ctx.shadowBlur  = 15;
  ctx.fillStyle   = COLORS.food;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();

  // Highlight
  ctx.shadowBlur  = 0;
  ctx.fillStyle   = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.arc(px - r * 0.25, py - r * 0.25, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawScore() {
  // Score is in DOM, nothing to draw on canvas
}

function drawGame() {
  clearCanvas();
  drawGrid();
  drawFood();
  drawSnake();
  state.foodAnim += 0.12;
}

/* Animate food glow even while paused */
let _animFrame = null;
function startFoodAnimation() {
  if (_animFrame) return;
  function loop() {
    if (state.phase === 'paused' && state.food) {
      clearCanvas();
      drawGrid();
      drawFood();
      drawSnake();
      state.foodAnim += 0.06;
    }
    _animFrame = requestAnimationFrame(loop);
  }
  _animFrame = requestAnimationFrame(loop);
}
function stopFoodAnimation() {
  if (_animFrame) { cancelAnimationFrame(_animFrame); _animFrame = null; }
}

/* Demo snake animation on start screen */
let _demoFrame = null;
let _demoSnake = [];
let _demoDir   = { x: 1, y: 0 };
let _demoFood  = null;
let _demoAnim  = 0;
let _demoTick  = 0;

function startDemoAnimation() {
  if (_demoFrame) return;
  // Build initial demo snake
  _demoSnake = [];
  for (let i = 6; i >= 0; i--) _demoSnake.push({ x: 10 + i, y: 10 });
  _demoDir   = { x: 1, y: 0 };
  _demoDirKey = 'RIGHT';
  _demoFood  = { x: 14, y: 7 };
  _demoAnim  = 0;
  _demoTick  = 0;

  function loop() {
    clearCanvas();
    drawGrid();
    // Draw demo food
    if (_demoFood) {
      const f   = _demoFood;
      const px  = f.x * cellSize + cellSize / 2;
      const py  = f.y * cellSize + cellSize / 2;
      const r   = (cellSize * 0.38) * (1 + 0.08 * Math.sin(_demoAnim));
      const grad = ctx.createRadialGradient(px, py, 0, px, py, r * 2.5);
      grad.addColorStop(0, 'rgba(255,45,120,0.4)');
      grad.addColorStop(1, 'rgba(255,45,120,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(px, py, r * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = '#ff2d78'; ctx.shadowBlur = 15;
      ctx.fillStyle = '#ff2d78';
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Draw demo snake
    const len = _demoSnake.length;
    for (let i = len - 1; i >= 0; i--) {
      const seg = _demoSnake[i];
      const px = seg.x * cellSize;
      const py = seg.y * cellSize;
      const pad = i === 0 ? 1 : 2;
      const size = cellSize - pad * 2;
      const alpha = 0.3 + 0.5 * (1 - i / Math.max(len - 1, 1));
      ctx.globalAlpha = alpha;
      if (i === 0) { ctx.shadowColor = '#39ff14'; ctx.shadowBlur = 10; }
      ctx.fillStyle = i === 0 ? '#39ff14' : '#1db814';
      roundRect(px + pad, py + pad, size, size, i === 0 ? 4 : 3);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur  = 0;
    }
    _demoAnim += 0.08;
    // Move demo snake every 150ms (10 frames at 60fps)
    _demoTick++;
    if (_demoTick % 9 === 0) {
      const head = _demoSnake[0];
      let nx = head.x + _demoDir.x;
      let ny = head.y + _demoDir.y;
      // Wrap at walls for demo
      if (nx < 0) nx = GRID_SIZE - 1;
      if (nx >= GRID_SIZE) nx = 0;
      if (ny < 0) ny = GRID_SIZE - 1;
      if (ny >= GRID_SIZE) ny = 0;
      // Simple AI: turn toward food
      const fx = _demoFood.x, fy = _demoFood.y;
      const hx = head.x, hy = head.y;
      if (_demoDir.x === 0) {
        if (fx > hx) _demoDir = { x: 1, y: 0 };
        else if (fx < hx) _demoDir = { x: -1, y: 0 };
      } else {
        if (fy > hy) _demoDir = { x: 0, y: 1 };
        else if (fy < hy) _demoDir = { x: 0, y: -1 };
      }
      _demoSnake.unshift({ x: nx, y: ny });
      if (nx === _demoFood.x && ny === _demoFood.y) {
        // Respawn food
        let fx, fy;
        do {
          fx = Math.floor(Math.random() * GRID_SIZE);
          fy = Math.floor(Math.random() * GRID_SIZE);
        } while (_demoSnake.some(s => s.x === fx && s.y === fy));
        _demoFood = { x: fx, y: fy };
      } else {
        _demoSnake.pop();
      }
    }
    _demoFrame = requestAnimationFrame(loop);
  }
  _demoFrame = requestAnimationFrame(loop);
}

function stopDemoAnimation() {
  if (_demoFrame) { cancelAnimationFrame(_demoFrame); _demoFrame = null; }
}

/* ============================================================
   7. GAME INITIALIZATION
   ============================================================ */

function initGame() {
  const cfg  = DIFFICULTY[state.difficulty];
  state.speed = cfg.initialSpeed;
  state.score = 0;
  state.level = 1;
  state.newRecord = false;

  // Place snake in center, 3 segments long, moving right
  const midX = Math.floor(GRID_SIZE / 2);
  const midY = Math.floor(GRID_SIZE / 2);
  state.snake = [
    { x: midX,     y: midY },
    { x: midX - 1, y: midY },
    { x: midX - 2, y: midY },
  ];
  state.direction   = DIRECTIONS.RIGHT;
  state.nextDir     = DIRECTIONS.RIGHT;
  state.nextDirKey  = 'RIGHT';
  state.currentDirKey = 'RIGHT';

  spawnFood();
  updateScoreDOM();
  updateBestDOM();
}

function spawnFood() {
  const occupied = new Set(state.snake.map(s => `${s.x},${s.y}`));
  let x, y;
  do {
    x = Math.floor(Math.random() * GRID_SIZE);
    y = Math.floor(Math.random() * GRID_SIZE);
  } while (occupied.has(`${x},${y}`));
  state.food = { x, y };
}

/* ============================================================
   8. GAME LOOP
   ============================================================ */

function startLoop() {
  stopLoop();
  state.loop = setInterval(gameTick, state.speed);
}

function stopLoop() {
  if (state.loop) {
    clearInterval(state.loop);
    state.loop = null;
  }
}

function gameTick() {
  if (state.phase !== 'playing') return;

  // Apply buffered direction
  state.direction     = state.nextDir;
  state.currentDirKey = state.nextDirKey;

  // Calculate new head
  const head = state.snake[0];
  const newHead = {
    x: head.x + state.direction.x,
    y: head.y + state.direction.y,
  };

  // --- WALL COLLISION ---
  if (newHead.x < 0 || newHead.x >= GRID_SIZE ||
      newHead.y < 0 || newHead.y >= GRID_SIZE) {
    triggerGameOver();
    return;
  }

  // --- SELF COLLISION ---
  if (state.snake.some(s => s.x === newHead.x && s.y === newHead.y)) {
    triggerGameOver();
    return;
  }

  // Move snake
  state.snake.unshift(newHead);

  // --- FOOD EATEN ---
  if (newHead.x === state.food.x && newHead.y === state.food.y) {
    eatFood();
  } else {
    state.snake.pop(); // remove tail
  }

  drawGame();
}

function eatFood() {
  state.score += 10;
  updateScoreDOM(true);
  playEatSound();
  spawnFood();
  updateSpeed();
  updateLevel();
}

function updateSpeed() {
  const cfg = DIFFICULTY[state.difficulty];
  const newSpeed = Math.max(cfg.minSpeed, cfg.initialSpeed - Math.floor(state.score / 50) * cfg.speedStep);
  if (newSpeed !== state.speed) {
    state.speed = newSpeed;
    startLoop(); // restart with new speed
  }
}

function updateLevel() {
  state.level = Math.floor(state.score / 50) + 1;
  levelDisplay.textContent = state.level;
}

/* ============================================================
   9. GAME OVER
   ============================================================ */

function triggerGameOver() {
  state.phase = 'gameover';
  stopLoop();
  stopDemoAnimation();
  stopFoodAnimation();
  playGameOverSound();

  // Check best score
  if (state.score > state.best) {
    state.best   = state.score;
    state.newRecord = true;
    saveBest();
    updateBestDOM();
  }

  // Populate game over screen
  finalScore.textContent = state.score;
  finalBest.textContent  = state.best;
  newRecordRow.style.display = state.newRecord ? 'flex' : 'none';

  showOverlay(gameOverScreen);
  actionBar.style.display = 'none';
}

/* ============================================================
   10. COUNTDOWN
   ============================================================ */

function startCountdown(callback) {
  state.phase = 'countdown';
  hideAllOverlays();
  showOverlay(countdownScreen);
  dpadContainer.style.display = 'none';
  actionBar.style.display = 'none';

  let count = 3;
  countdownNum.textContent = count;
  playCountdownBeep(false);

  const timer = setInterval(() => {
    count--;
    if (count <= 0) {
      clearInterval(timer);
      countdownNum.textContent = 'GO!';
      countdownNum.style.animation = 'none';
      void countdownNum.offsetWidth; // force reflow
      countdownNum.style.animation = 'countPulse 0.6s ease forwards';
      playCountdownBeep(true);
      setTimeout(() => {
        hideAllOverlays();
        callback();
      }, 600);
    } else {
      countdownNum.textContent = count;
      countdownNum.style.animation = 'none';
      void countdownNum.offsetWidth;
      countdownNum.style.animation = 'countPulse 1s ease';
      playCountdownBeep(false);
    }
  }, 1000);
}

/* ============================================================
   11. PHASE TRANSITIONS
   ============================================================ */

function startGame() {
  stopDemoAnimation();
  initGame();
  drawGame();
  startCountdown(() => {
    state.phase = 'playing';
    showMobileControls();
    actionBar.style.display = 'flex';
    startLoop();
  });
}

function pauseGame() {
  if (state.phase !== 'playing') return;
  state.phase = 'paused';
  stopLoop();
  startFoodAnimation();
  pauseScore.textContent = state.score;
  showOverlay(pauseScreen);
  pauseBtn.textContent = '▶ RESUME';
}

function resumeGame() {
  if (state.phase !== 'paused') return;
  state.phase = 'playing';
  stopFoodAnimation();
  hideAllOverlays();
  pauseBtn.textContent = '⏸ PAUSE';
  startLoop();
}

function restartGame() {
  stopLoop();
  stopDemoAnimation();
  stopFoodAnimation();
  hideAllOverlays();
  pauseBtn.textContent = '⏸ PAUSE';
  startGame();
}

function goToMenu() {
  stopLoop();
  stopFoodAnimation();
  state.phase = 'start';
  hideAllOverlays();
  showOverlay(startScreen);
  actionBar.style.display = 'none';
  dpadContainer.style.display = 'none';
  startDemoAnimation();
}

/* ============================================================
   12. OVERLAY HELPERS
   ============================================================ */

function hideAllOverlays() {
  [startScreen, countdownScreen, pauseScreen, gameOverScreen].forEach(o => {
    o.style.display = 'none';
  });
}

function showOverlay(el) {
  el.style.display = 'flex';
}

/* ============================================================
   13. MOBILE VISIBILITY
   ============================================================ */

function showMobileControls() {
  // Show d-pad on touch devices or small screens
  if ('ontouchstart' in window || window.innerWidth <= 768) {
    dpadContainer.style.display = 'flex';
  }
}

/* ============================================================
   14. SCORE DOM UPDATES
   ============================================================ */

function updateScoreDOM(animate) {
  scoreDisplay.textContent = state.score;
  if (animate) {
    scoreDisplay.classList.remove('score-pop');
    void scoreDisplay.offsetWidth;
    scoreDisplay.classList.add('score-pop');
    setTimeout(() => scoreDisplay.classList.remove('score-pop'), 200);
  }
}

function updateBestDOM() {
  bestDisplay.textContent = state.best;
}

/* ============================================================
   15. LOCAL STORAGE
   ============================================================ */

function loadBest() {
  const saved = localStorage.getItem('neonSnakeBest');
  state.best  = saved ? parseInt(saved, 10) : 0;
  updateBestDOM();
}

function saveBest() {
  localStorage.setItem('neonSnakeBest', state.best);
}

function loadMutePreference() {
  const saved = localStorage.getItem('neonSnakeMuted');
  if (saved !== null) {
    state.muted = saved === 'true';
    updateMuteUI();
  }
}

function saveMutePreference() {
  localStorage.setItem('neonSnakeMuted', state.muted);
}

/* ============================================================
   16. DIRECTION INPUT (KEYBOARD + D-PAD)
   ============================================================ */

function changeDirection(newDirKey) {
  if (state.phase !== 'playing') return;
  if (OPPOSITE[newDirKey] === state.currentDirKey) return; // prevent 180°
  state.nextDir    = DIRECTIONS[newDirKey];
  state.nextDirKey = newDirKey;
}

/* Keyboard handler */
document.addEventListener('keydown', (e) => {
  // Prevent page scroll for arrow keys during play
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key) &&
      (state.phase === 'playing' || state.phase === 'paused')) {
    e.preventDefault();
  }

  switch (e.key) {
    case 'ArrowUp':    case 'w': case 'W': changeDirection('UP');    break;
    case 'ArrowDown':  case 's': case 'S': changeDirection('DOWN');  break;
    case 'ArrowLeft':  case 'a': case 'A': changeDirection('LEFT');  break;
    case 'ArrowRight': case 'd': case 'D': changeDirection('RIGHT'); break;
    case ' ':
      e.preventDefault();
      if (state.phase === 'playing') pauseGame();
      else if (state.phase === 'paused') resumeGame();
      break;
  }
});

/* Touch swipe detection on canvas */
let touchStartX = 0, touchStartY = 0;

canvasContainer.addEventListener('touchstart', (e) => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });

canvasContainer.addEventListener('touchend', (e) => {
  if (state.phase !== 'playing') return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  if (Math.max(absDx, absDy) < 20) return; // ignore tiny swipes
  if (absDx > absDy) {
    changeDirection(dx > 0 ? 'RIGHT' : 'LEFT');
  } else {
    changeDirection(dy > 0 ? 'DOWN' : 'UP');
  }
}, { passive: true });

/* D-pad buttons */
function bindDpadBtn(id, dirKey) {
  const btn = document.getElementById(id);
  btn.addEventListener('touchstart', (e) => { e.preventDefault(); changeDirection(dirKey); }, { passive: false });
  btn.addEventListener('mousedown',  () => changeDirection(dirKey));
}

bindDpadBtn('dUp',    'UP');
bindDpadBtn('dDown',  'DOWN');
bindDpadBtn('dLeft',  'LEFT');
bindDpadBtn('dRight', 'RIGHT');

/* ============================================================
   17. BUTTON EVENT LISTENERS
   ============================================================ */

startBtn.addEventListener('click', () => {
  getAudioCtx(); // unlock audio on first user gesture
  startGame();
});

resumeBtn.addEventListener('click', resumeGame);
pauseBtn.addEventListener('click', () => {
  if (state.phase === 'playing') pauseGame();
  else if (state.phase === 'paused') resumeGame();
});
restartBtn.addEventListener('click', restartGame);
backToMenuBtn.addEventListener('click', goToMenu);
inGameRestartBtn.addEventListener('click', restartGame);
pauseRestartBtn.addEventListener('click', restartGame);

muteBtn.addEventListener('click', () => {
  state.muted = !state.muted;
  updateMuteUI();
  saveMutePreference();
  getAudioCtx(); // ensure context is unlocked
});

function updateMuteUI() {
  if (state.muted) {
    soundOnIcon.style.display  = 'none';
    soundOffIcon.style.display = 'block';
    muteBtn.title = 'Unmute';
  } else {
    soundOnIcon.style.display  = 'block';
    soundOffIcon.style.display = 'none';
    muteBtn.title = 'Mute';
  }
}

/* Difficulty buttons */
diffBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    diffBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.difficulty = btn.dataset.difficulty;
  });
});

/* ============================================================
   18. BACKGROUND PARTICLES
   ============================================================ */

function createParticles() {
  const container = document.getElementById('bgParticles');
  const count = 25;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 3 + 1;
    p.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${Math.random() * 100}%;
      bottom: ${Math.random() * -20}%;
      animation-duration: ${Math.random() * 10 + 8}s;
      animation-delay: ${Math.random() * 10}s;
      opacity: ${Math.random() * 0.4 + 0.1};
    `;
    container.appendChild(p);
  }
}

/* ============================================================
   19. BOOTSTRAP
   ============================================================ */

function bootstrap() {
  loadBest();
  loadMutePreference();
  createParticles();
  resizeCanvas();
  showOverlay(startScreen);
  startDemoAnimation();   // animated snake on start screen
  updateBestDOM();
}

bootstrap();
