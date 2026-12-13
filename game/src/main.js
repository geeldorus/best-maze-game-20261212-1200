// Lanternwick — The Twelve Doors. Boot, the fixed-step loop, screen state
// (title / select / medals / help / seed garden / play / pause / won / lost),
// wiring input to the engine, sound cues from engine events, and the
// ?shot= scenes the screenshots are taken from. No network, no assets:
// every pixel is drawn and every note synthesised by the modules beside this.

import { ENDLESS, LEVELS, levelById } from './data-levels.js';
import { PHASE, cycleTool, newRun, queuePathTo, say, tick, useTool } from './engine.js';
import { createInput } from './input-controls.js';
import { VIEW, cellSize, drawMaze, mazeOrigin } from './render-maze.js';
import { drawControlsHint, drawPanel, drawTopBar, drawTotalsStrip } from './render-hud.js';
import { buttons, drawHelp, drawLost, drawMedals, drawPause, drawSeedPrompt, drawSelect, drawTitle, drawWon } from './render-screens.js';
import { ensureAudio, setMuted, sfx } from './audio-synth.js';
import { loadSave, storeSave } from './state.js';
import { stageShot } from './shot-scenes.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

let save = loadSave();
setMuted(!!save.muted);
let phase = PHASE.TITLE;
let run = null;
let seedText = '';
let lastPhaseBeforeHelp = PHASE.TITLE;
let shotFrozen = false;

function announce(text) { if (statusEl) statusEl.textContent = text; }

function startLevel(id, seedOverride) {
  const level = levelById(id);
  const seed = seedOverride ?? level.seed ?? 1;
  run = newRun(level, seed, save);
  phase = PHASE.PLAY;
  announce(level.name + '. ' + level.teach);
}

function startEndless() {
  const today = new Date();
  const daily = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  const seed = seedText ? Number(seedText) : daily;
  run = newRun(ENDLESS, seed, save);
  phase = PHASE.PLAY;
  announce('The Seed Garden, seed ' + seed + '. ' + ENDLESS.teach);
}

function ghostFor(run) {
  if (!run) return null;
  return run.level.id > 0 ? save.ghosts[run.level.id] : null;
}

const EVENT_SFX = {
  pickup: () => sfx.pickup(), door: () => sfx.door(), hurt: () => sfx.hurt(),
  alert: () => sfx.alert(), chase: () => sfx.chase(), bump: () => sfx.bump(),
  shield: () => sfx.shield(), bell: () => sfx.bell(), hammer: () => sfx.hammer(),
  won: () => sfx.win(), lost: () => sfx.lose(), upgrade: () => sfx.key(),
};
let seenEvents = new WeakSet();
function playEventSounds() {
  if (!run) return;
  for (const ev of run.events) {
    if (seenEvents.has(ev)) continue;
    seenEvents.add(ev);
    if (ev.text && ev.text.includes('Key')) sfx.key();
    else if (ev.text === 'Star Shard') sfx.shard();
    else EVENT_SFX[ev.kind]?.();
  }
}

function handleAction(action, data) {
  ensureAudio();
  if (action === 'mute') {
    save.muted = !save.muted;
    setMuted(save.muted);
    storeSave(save);
    return;
  }
  if (phase === PHASE.PLAY && run) {
    if (action === 'tool') { useTool(run, save); sfx.tool(); }
    else if (action === 'toolPrev') cycleTool(run, -1);
    else if (action === 'toolNext') cycleTool(run, 1);
    else if (action === 'dim') {
      run.dimmed = !run.dimmed;
      say(run, run.dimmed ? 'Lantern dimmed. Wardens see half as far; so do you.' : 'Lantern bright again.', 2.5);
      sfx.click();
    } else if (action === 'pause') phase = PHASE.PAUSED;
    else if (action === 'escape') phase = PHASE.PAUSED;
    else if (action === 'restart') startLevel(run.level.id, run.level.id === 0 ? run.seed : undefined);
    return;
  }
  if (phase === PHASE.PAUSED) {
    if (action === 'pause' || action === 'confirm' || action === 'escape') phase = PHASE.PLAY;
    else if (action === 'restart') startLevel(run.level.id, run.level.id === 0 ? run.seed : undefined);
    return;
  }
  if (phase === PHASE.WON || phase === PHASE.LOST) {
    if (action === 'confirm' && phase === PHASE.WON && run.level.id > 0 && run.level.id < 12) startLevel(run.level.id + 1);
    else if (action === 'restart' || action === 'confirm') startLevel(run.level.id, run.level.id === 0 ? run.seed : undefined);
    else if (action === 'escape') phase = PHASE.SELECT;
    return;
  }
  // Menu-ish phases.
  if (action === 'confirm') {
    if (phase === PHASE.TITLE) startLevel(Math.min(12, save.unlocked));
    else if (phase === 'seed') startEndless();
  } else if (action === 'escape' || action === 'back') {
    phase = phase === PHASE.HELP ? lastPhaseBeforeHelp : PHASE.TITLE;
  } else if (action === 'help') {
    lastPhaseBeforeHelp = phase;
    phase = PHASE.HELP;
  } else if (action === 'levelKey' && phase === PHASE.SELECT && data <= save.unlocked) {
    startLevel(data);
  }
}

function handleButton(id, data) {
  ensureAudio();
  sfx.click();
  if (id === 'play') startLevel(data || Math.min(12, save.unlocked));
  else if (id === 'level') {
    if (data <= save.unlocked) startLevel(data);
  } else if (id === 'select') phase = PHASE.SELECT;
  else if (id === 'endless') { seedText = ''; phase = 'seed'; }
  else if (id === 'grow') startEndless();
  else if (id === 'help') { lastPhaseBeforeHelp = phase; phase = PHASE.HELP; }
  else if (id === 'medals') phase = 'medals';
  else if (id === 'back') phase = phase === PHASE.HELP ? lastPhaseBeforeHelp : PHASE.TITLE;
  else if (id === 'resume') phase = PHASE.PLAY;
  else if (id === 'restart' || id === 'again') startLevel(run.level.id, run.level.id === 0 ? run.seed : undefined);
  else if (id === 'next') startLevel(data);
  else if (id === 'menu') phase = PHASE.TITLE;
}

const input = createInput(canvas, {
  onAnyKey: () => ensureAudio(),
  isTypingSeed: () => phase === 'seed',
  onSeedDigit: (digit) => {
    if (digit === null) seedText = seedText.slice(0, -1);
    else if (seedText.length < 9) seedText += digit;
  },
  onAction: handleAction,
  onSwipe: (dir) => {
    if (phase !== PHASE.PLAY || !run) return;
    const p = run.player;
    const targets = [[p.x, p.y - 6], [p.x + 6, p.y], [p.x, p.y + 6], [p.x - 6, p.y]];
    const [tx, ty] = targets[dir];
    queuePathTo(run, Math.max(0, Math.min(run.maze.cols - 1, tx)), Math.max(0, Math.min(run.maze.rows - 1, ty)));
  },
  onClick: (x, y) => {
    ensureAudio();
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        handleButton(b.id, b.data);
        return;
      }
    }
    if (phase === PHASE.PLAY && run && !run.over) {
      const o = mazeOrigin(run);
      const cx = Math.floor((x - o.x) / o.cs);
      const cy = Math.floor((y - o.y) / o.cs);
      if (cx >= 0 && cy >= 0 && cx < run.maze.cols && cy < run.maze.rows) {
        if (queuePathTo(run, cx, cy)) sfx.click();
      }
    }
  },
});

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = Math.round(VIEW.w * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(VIEW.h * scale * (window.devicePixelRatio || 1));
}
window.addEventListener('resize', resize);
resize();

if (shotName) {
  const staged = stageShot(shotName);
  run = staged.run;
  save = staged.save;
  phase = staged.phase;
  shotFrozen = true;
} else {
  startLevel(1);
  phase = PHASE.TITLE;
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
let lastSteps = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  if (phase === PHASE.PLAY && run && !shotFrozen) {
    accumulator += dt;
    const snap = input.snapshot();
    while (accumulator >= STEP) {
      tick(run, save, STEP, snap);
      accumulator -= STEP;
      if (run.over) break;
    }
    if (run.steps !== lastSteps) {
      lastSteps = run.steps;
      if (!input.snapshot().soft) sfx.step(false);
    }
    playEventSounds();
    if (run.over) {
      phase = run.won ? PHASE.WON : PHASE.LOST;
      storeSave(save);
      announce(run.won ? 'The door is lit! ' + run.stars + ' stars.' : run.endReason);
    }
  }

  // Draw: letterboxed 1280x720 stage.
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10131f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#171c2e');
  bg.addColorStop(1, '#0e1220');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  buttons.length = 0;
  if (run) {
    drawMaze(ctx, run, save, shotFrozen ? 12.5 : t, ghostFor(run));
    drawTopBar(ctx, run, save);
    drawPanel(ctx, run, save);
    if (phase === PHASE.PLAY || phase === PHASE.TITLE) drawTotalsStrip(ctx, run);
    drawControlsHint(ctx);
  }
  if (phase === PHASE.TITLE) drawTitle(ctx, save, t);
  else if (phase === PHASE.SELECT) drawSelect(ctx, save);
  else if (phase === 'medals') drawMedals(ctx, save);
  else if (phase === PHASE.HELP) drawHelp(ctx);
  else if (phase === 'seed') drawSeedPrompt(ctx, seedText);
  else if (phase === PHASE.PAUSED) drawPause(ctx, run);
  else if (phase === PHASE.WON) drawWon(ctx, run, save);
  else if (phase === PHASE.LOST) drawLost(ctx, run);

  if (shotFrozen && !window.__shotReady) window.__shotReady = true;
  // Test hooks: the play-test drives the real game through these.
  window.__lanternwick = { run, save, phase, startLevel, startEndless, cellSize: run ? cellSize(run) : 0 };
}
requestAnimationFrame(frame);
