// Full screens over the live maze: title, the twelve-door level select with
// star ratings and best times, medals, help, pause, and the win / lose cards
// with the score breakdown and ghost-replay result. Buttons register their
// rectangles so mouse and keyboard drive the same actions.

import { LEVELS, WORLDS } from './data-levels.js';
import { MEDALS } from './data-items.js';
import { VIEW, roundRect } from './render-maze.js';
import { wrapText } from './render-hud.js';
import { fmtTime, totalStars } from './state.js';

export const buttons = [];
function button(ctx, id, x, y, w, h, label, opts = {}) {
  buttons.push({ id, x, y, w, h, data: opts.data });
  ctx.fillStyle = opts.primary ? '#c94f38' : opts.disabled ? '#232a3d' : '#2b3550';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffb347' : '#4a5878';
  ctx.lineWidth = opts.primary ? 2.5 : 1.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.font = `bold ${opts.size || 19}px system-ui`;
  ctx.fillStyle = opts.disabled ? '#5a6478' : '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}
function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function dim(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(8,10,18,${alpha})`;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
function stars(ctx, n, x, y, size = 20) {
  for (let i = 0; i < 3; i++) {
    text(ctx, i < n ? '★' : '☆', x + i * (size + 3), y, size, i < n ? '#ffe066' : '#4a5878');
  }
}

export function drawTitle(ctx, save, t) {
  dim(ctx, 0.58);
  const cx = VIEW.w / 2;
  text(ctx, '🏮', cx, 108 + Math.sin(t * 2) * 5, 64, '#ffd98a');
  text(ctx, 'LANTERNWICK', cx, 182, 76, '#fff3d6');
  text(ctx, '— The Twelve Doors —', cx, 232, 30, '#ffb347');
  text(ctx, 'Guide Wren, lantern-keeper, through twelve mazes under the hill.', cx, 276, 20, '#d8e6da', 'center', '600');
  text(ctx, 'Find keys, gather star shards, read the wardens’ moods, fill the parchment map —', cx, 304, 18, '#aebfd2', 'center', '600');
  text(ctx, 'and reach the lit door before the lantern burns out. Every run is timed and counted.', cx, 330, 18, '#aebfd2', 'center', '600');
  const next = Math.min(12, save.unlocked);
  button(ctx, 'play', cx - 190, 366, 380, 58, '▶  ' + (save.totals.finishes ? 'Continue — Maze ' + next : 'Light the first lantern'), { primary: true, data: next });
  button(ctx, 'select', cx - 190, 438, 182, 50, '🗺  Twelve Doors', { size: 17 });
  button(ctx, 'endless', cx + 8, 438, 182, 50, '🌱  Seed Garden', { size: 17 });
  button(ctx, 'help', cx - 190, 500, 182, 46, 'How to play', { size: 16 });
  button(ctx, 'medals', cx + 8, 500, 182, 46, '🏅  Medals ' + Object.keys(save.medals).length + '/12', { size: 16 });
  text(ctx, '★ ' + totalStars(save) + '/36 stars   ·   ' + save.totals.finishes + ' doors lit   ·   ' +
    save.totals.steps.toLocaleString() + ' steps walked' +
    (save.endlessBest ? '   ·   Seed Garden best ' + fmtTime(save.endlessBest.time) + ' (seed ' + save.endlessBest.seed + ')' : ''),
    cx, 584, 17, '#ffe9b0', 'center', '600');
  text(ctx, 'WASD / arrows / click to walk · Shift dash · Space use tool · Enter start', cx, 622, 15, '#8fa3b8', 'center', '600');
}

export function drawSelect(ctx, save) {
  dim(ctx, 0.88);
  text(ctx, 'THE TWELVE DOORS', VIEW.w / 2, 52, 40, '#fff3d6');
  text(ctx, '★ ' + totalStars(save) + '/36 — one star to finish, one for par time, one for par steps. Click a door, or use 1–9, 0, -, =.',
    VIEW.w / 2, 90, 16.5, '#aebfd2', 'center', '600');
  WORLDS.forEach((world, wi) => {
    const y = 128 + wi * 132;
    text(ctx, world.name, 70, y + 14, 21, world.palette.accent, 'left');
    text(ctx, world.blurb + '  Keeper: ' + world.keeper + '.', 70, y + 40, 14.5, '#9fb4a8', 'left', '600');
    LEVELS.filter((l) => l.world === wi).forEach((level, li) => {
      const x = 70 + li * 392, by = y + 58, bw = 372, bh = 62;
      const locked = level.id > save.unlocked;
      buttons.push({ id: 'level', x, y: by, w: bw, h: bh, data: level.id });
      ctx.fillStyle = locked ? '#1a2030' : world.palette.panel;
      roundRect(ctx, x, by, bw, bh, 12); ctx.fill();
      ctx.strokeStyle = locked ? '#333c55' : world.palette.accent;
      ctx.lineWidth = 2;
      roundRect(ctx, x, by, bw, bh, 12); ctx.stroke();
      text(ctx, (locked ? '🔒 ' : '') + level.id + '. ' + level.name, x + 16, by + 20, 18.5, locked ? '#5a6478' : '#ffffff', 'left');
      stars(ctx, save.stars[level.id] || 0, x + 26, by + 45, 17);
      const best = save.bestTime[level.id]
        ? 'best ' + fmtTime(save.bestTime[level.id]) + ' · ' + save.bestSteps[level.id] + ' steps · par ' + fmtTime(level.parTime) + '/' + level.parSteps
        : level.cols + '×' + level.rows + ' · par ' + fmtTime(level.parTime) + ' · ' + level.parSteps + ' steps' +
          (level.wardens ? ' · ' + level.wardens + ' warden' + (level.wardens > 1 ? 's' : '') : '');
      text(ctx, best, x + 96, by + 45, 13.5, '#9fb4a8', 'left', '600');
    });
  });
  button(ctx, 'endless', VIEW.w / 2 - 330, 664, 320, 44, '🌱  Seed Garden (endless)', { size: 16 });
  button(ctx, 'back', VIEW.w / 2 + 10, 664, 320, 44, '←  Back', { size: 16 });
}

export function drawMedals(ctx, save) {
  dim(ctx, 0.9);
  text(ctx, '🏅  MEDALS', VIEW.w / 2, 62, 40, '#fff3d6');
  text(ctx, Object.keys(save.medals).length + ' of 12 earned', VIEW.w / 2, 102, 17, '#aebfd2', 'center', '600');
  MEDALS.forEach((medal, i) => {
    const x = 130 + (i % 3) * 360, y = 146 + Math.floor(i / 3) * 108;
    const got = !!save.medals[medal.id];
    ctx.fillStyle = got ? '#2e2a18' : '#1a2030';
    roundRect(ctx, x, y, 340, 92, 14); ctx.fill();
    ctx.strokeStyle = got ? '#ffe066' : '#333c55'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, 340, 92, 14); ctx.stroke();
    text(ctx, got ? '🏅' : '○', x + 34, y + 46, 34, got ? '#ffe066' : '#4a5878');
    text(ctx, medal.name, x + 66, y + 30, 19, got ? '#ffffff' : '#7d8aa0', 'left');
    text(ctx, medal.blurb, x + 66, y + 58, 14, '#9fb4a8', 'left', '600');
  });
  button(ctx, 'back', VIEW.w / 2 - 160, 604, 320, 50, '←  Back', { size: 17 });
}

export function drawHelp(ctx) {
  dim(ctx, 0.92);
  text(ctx, 'HOW TO PLAY', VIEW.w / 2, 58, 40, '#fff3d6');
  const lines = [
    ['Walk', 'WASD / arrow keys, or click a corridor and Wren paths there. Shift dashes (loud), C walks soft (slow, sneaky), F dims the lantern so moths lose you — but the fog thickens.'],
    ['The run', 'Every maze is timed and counted: elapsed clock, lantern time left, steps against par. Wrong turns cost all three, and a warden’s catch knocks you back toward the entrance.'],
    ['Map & fog', 'The parchment map fills only where you have walked. Chalk marks junctions for good; map ink blooms a patch; the exit beacon always glows so the way out is worth finding.'],
    ['Doors & shards', 'Brass, silver, moon and star doors want their keys — a key is never behind its own door. The exit stays dark until you carry its star shards.'],
    ['Wardens', 'Bram, Sluice, Vesper and Noctua patrol, nap (Z), startle (?), chase (!) and search (⌕). Break their line, wait out the nap, veil, or ring the frost bell.'],
    ['Tools', 'Dead ends hide 18 named things: tools fired with Space (Q/E to choose), oil and hourglasses for the clock, and boots / wick / satchel upgrades kept between mazes.'],
    ['Gates & traps', 'Portcullises breathe on a timer — a shut gate is a wall. Thorns and ember vents cost hearts; snares cost time. Three hearts, then the lantern dies.'],
    ['Seed Garden', 'Endless mode: type any seed (same seed, same maze), race the ghost of your best run, and chase the local best-time board.'],
  ];
  let y = 112;
  for (const [head, body] of lines) {
    text(ctx, head, 150, y + 12, 19, '#ffb347', 'left');
    const used = wrapText(ctx, body, 330, y + 12, 800, 16.5, '#e6edf5');
    y += Math.max(52, used + 14);
  }
  button(ctx, 'back', VIEW.w / 2 - 160, 640, 320, 50, '←  Back', { size: 17 });
}

export function drawPause(ctx, run) {
  dim(ctx, 0.7);
  text(ctx, '⏸  PAUSED', VIEW.w / 2, 250, 48, '#fff3d6');
  text(ctx, run.level.name + ' · ' + fmtTime(run.t) + ' · ' + run.steps + ' steps · map ' + Math.round(run.mapPct * 100) + '% filled',
    VIEW.w / 2, 302, 19, '#d8e6da', 'center', '600');
  button(ctx, 'resume', VIEW.w / 2 - 170, 340, 340, 54, '▶  Keep walking (P)', { primary: true });
  button(ctx, 'restart', VIEW.w / 2 - 170, 408, 164, 48, '↻  Restart (R)', { size: 16 });
  button(ctx, 'menu', VIEW.w / 2 + 6, 408, 164, 48, 'Menu (Esc)', { size: 16 });
}

export function drawWon(ctx, run, save) {
  dim(ctx, 0.62);
  const cx = VIEW.w / 2;
  ctx.fillStyle = '#1c2438';
  roundRect(ctx, cx - 330, 96, 660, 520, 22); ctx.fill();
  ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3;
  roundRect(ctx, cx - 330, 96, 660, 520, 22); ctx.stroke();
  text(ctx, '🏮  THE DOOR IS LIT!', cx, 148, 42, '#fff3d6');
  text(ctx, run.level.name + (run.level.id === 0 ? ' · seed ' + run.seed : ' · Maze ' + run.level.id + ' of 12'), cx, 190, 19, '#ffb347');
  stars(ctx, run.stars, cx - 52, 232, 38);
  const rows = [
    ['Time', fmtTime(run.t) + '  (par ' + fmtTime(run.level.parTime) + ')' + (run.t <= run.level.parTime ? '  ★' : '')],
    ['Steps', run.steps + '  (par ' + run.level.parSteps + ')' + (run.steps <= run.level.parSteps ? '  ★' : '')],
    ['Map filled', Math.round(run.mapPct * 100) + '%'],
    ['Doors opened / shards', run.doorsOpened + ' / ' + run.shardsGot],
    ['Hearts left', '♥'.repeat(run.hearts) || '—'],
    ['Score', run.score + '  (door 500 + time ' + run.breakdown.time + ' + hearts ' + run.breakdown.hearts + ' + map ' + run.breakdown.map + ')'],
  ];
  let y = 282;
  for (const [k, v] of rows) {
    text(ctx, k, cx - 280, y, 18, '#9fb4a8', 'left', '600');
    text(ctx, v, cx + 280, y, 18, '#ffffff', 'right');
    y += 36;
  }
  if (run.medalBanner.length) {
    const names = run.medalBanner.map((id) => MEDALS.find((m) => m.id === id)?.name).filter(Boolean);
    text(ctx, '🏅 New medal: ' + names.join(' · '), cx, y + 4, 18, '#ffe066');
    y += 36;
  }
  const hasNext = run.level.id > 0 && run.level.id < 12;
  if (hasNext) button(ctx, 'next', cx - 300, 522, 290, 56, '▶  Next door: ' + (run.level.id + 1), { primary: true, data: run.level.id + 1 });
  else button(ctx, 'again', cx - 300, 522, 290, 56, '↻  Walk it again (R)', { primary: true });
  button(ctx, 'select', cx + 10, 522, 290, 56, '🗺  Twelve Doors', { size: 18 });
  text(ctx, 'Your best run is saved as a ghost — beat it next time.  Enter: next · R: retry · Esc: menu', cx, 640, 14.5, '#8fa3b8', 'center', '600');
}

export function drawLost(ctx, run) {
  dim(ctx, 0.68);
  const cx = VIEW.w / 2;
  ctx.fillStyle = '#241a24';
  roundRect(ctx, cx - 330, 150, 660, 420, 22); ctx.fill();
  ctx.strokeStyle = '#ff8a8a'; ctx.lineWidth = 3;
  roundRect(ctx, cx - 330, 150, 660, 420, 22); ctx.stroke();
  text(ctx, '🌑  THE LANTERN DIES', cx, 212, 42, '#ffd6d6');
  wrapText(ctx, run.endReason || 'The maze keeps its door.', cx - 280, 262, 560, 19, '#e6d8da');
  const rows = [
    ['Survived', fmtTime(run.t) + ' · ' + run.steps + ' steps'],
    ['Map filled', Math.round(run.mapPct * 100) + '% — the parchment remembers the way'],
    ['Shards', run.shardsGot + '/' + run.level.shards + ' · doors opened ' + run.doorsOpened + ' · caught ' + run.caught + '×'],
    ['Score banked', String(run.score)],
  ];
  let y = 322;
  for (const [k, v] of rows) {
    text(ctx, k, cx - 280, y, 18, '#b89fa8', 'left', '600');
    text(ctx, v, cx + 280, y, 18, '#ffffff', 'right');
    y += 38;
  }
  button(ctx, 'again', cx - 300, 472, 290, 56, '↻  Relight & retry (R)', { primary: true });
  button(ctx, 'select', cx + 10, 472, 290, 56, '🗺  Twelve Doors', { size: 18 });
}

export function drawSeedPrompt(ctx, seedText) {
  dim(ctx, 0.85);
  const cx = VIEW.w / 2;
  text(ctx, '🌱  THE SEED GARDEN', cx, 220, 44, '#d8ffd8');
  text(ctx, 'Endless mazes grown from a seed. Same seed, same maze — race your ghost.', cx, 272, 19, '#d8e6da', 'center', '600');
  ctx.fillStyle = '#101623';
  roundRect(ctx, cx - 220, 310, 440, 64, 14); ctx.fill();
  ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 2.5;
  roundRect(ctx, cx - 220, 310, 440, 64, 14); ctx.stroke();
  text(ctx, 'seed: ' + (seedText || '—') + '▌', cx, 343, 30, '#ffffff');
  text(ctx, 'Type digits, Enter to grow it, Esc to go back. Blank = today’s seed.', cx, 406, 16, '#9fb4a8', 'center', '600');
  button(ctx, 'grow', cx - 170, 438, 340, 54, '🌱  Grow this maze', { primary: true });
}
