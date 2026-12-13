// The frame around the maze: title bar with the timed, counted run (clock,
// lantern, steps, score, hearts), and the right-hand panel — the parchment map
// that fills as Wren walks, keys and tools in hand, warden state legend,
// objective and controls. This is what makes the run readable at a glance.

import { cellKey, gateIsOpen } from './maze-gen.js';
import { KEY_KINDS, MEDALS, PICKUPS, WARDENS, WARDEN_STATES } from './data-items.js';
import { LEVELS, WORLDS } from './data-levels.js';
import { VIEW, roundRect } from './render-maze.js';
import { fmtTime, totalStars } from './state.js';

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawTopBar(ctx, run, save) {
  const pal = WORLDS[run.level.world].palette;
  const world = WORLDS[run.level.world];
  ctx.fillStyle = pal.panel;
  roundRect(ctx, 14, 10, VIEW.w - 28, 88, 14); ctx.fill();
  ctx.strokeStyle = pal.accent + '66'; ctx.lineWidth = 2;
  roundRect(ctx, 14, 10, VIEW.w - 28, 88, 14); ctx.stroke();
  ctx.fillStyle = pal.accent + '2e';
  roundRect(ctx, 22, 68, VIEW.w - 44, 24, 8); ctx.fill();
  text(ctx, 'THE TWIST: your lantern is the clock, the map only exists where you have walked, and every warden’s mood is written over its head.',
    VIEW.w / 2, 80, 15.5, pal.glow, 'center');
  text(ctx, '🏮 Lanternwick', 30, 32, 24, pal.glow);
  const label = run.level.id === 0
    ? 'Seed Garden · seed ' + run.seed
    : 'Maze ' + run.level.id + '/12 · ' + run.level.name;
  text(ctx, label, 30, 56, 15, '#cfe3d8', 'left', '600');
  text(ctx, world.name, 330, 32, 16, pal.accent);
  text(ctx, 'keeper: ' + world.keeper, 330, 56, 13, '#9fb4a8', 'left', '600');

  const urgent = run.timeLeft < 30;
  const stats = [
    ['⏱ ' + fmtTime(run.t), 'elapsed'],
    ['🏮 ' + fmtTime(run.timeLeft), urgent ? 'LANTERN DYING' : 'lantern left'],
    ['👣 ' + run.steps, 'steps (par ' + run.level.parSteps + ')'],
    ['✦ ' + run.shardsGot + '/' + run.level.shards, 'star shards'],
    ['★ ' + run.score, 'score'],
  ];
  let x = 598;
  for (const [value, caption] of stats) {
    text(ctx, value, x, 30, 21, caption === 'LANTERN DYING' ? '#ff8a8a' : '#ffffff');
    text(ctx, caption, x, 54, 11.5, '#9fb4a8', 'left', '600');
    x += caption.length > 12 ? 124 : 108;
  }
  // Hearts.
  let hx = VIEW.w - 30;
  for (let i = 4; i >= 0; i--) {
    text(ctx, i < run.hearts ? '♥' : '♡', hx, 32, 24, i < run.hearts ? '#ff6b81' : '#5a6478', 'right');
    hx -= 26;
  }
  text(ctx, save.muted ? 'M: sound off' : 'M: sound on', VIEW.w - 30, 56, 12, '#9fb4a8', 'right', '600');
}

function drawMinimap(ctx, run, pal, x, y, w) {
  const { cols, rows } = run.maze;
  const cs = Math.min(w / cols, 116 / rows);
  const mw = cs * cols, mh = cs * rows;
  const ox = x + (w - mw) / 2;
  ctx.fillStyle = '#0d1119';
  roundRect(ctx, ox - 6, y - 6, mw + 12, mh + 12, 10); ctx.fill();
  ctx.strokeStyle = pal.accent + '88'; ctx.lineWidth = 1.5;
  roundRect(ctx, ox - 6, y - 6, mw + 12, mh + 12, 10); ctx.stroke();
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const px = ox + cx * cs, py = y + cy * cs;
    if (!run.explored.has(cellKey(cx, cy))) {
      ctx.fillStyle = '#1a2030';
      ctx.fillRect(px, py, cs, cs);
      continue;
    }
    ctx.fillStyle = pal.floorA;
    ctx.fillRect(px, py, cs, cs);
    const cell = run.maze.cells[cy * cols + cx];
    ctx.strokeStyle = pal.wallTop;
    ctx.lineWidth = Math.max(1.2, cs * 0.16);
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cs, py); }
    if (cell.walls.s) { ctx.moveTo(px, py + cs); ctx.lineTo(px + cs, py + cs); }
    if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cs); }
    if (cell.walls.e) { ctx.moveTo(px + cs, py); ctx.lineTo(px + cs, py + cs); }
    ctx.stroke();
    if (run.chalkMarks.has(cellKey(cx, cy))) {
      ctx.fillStyle = '#f5f5f0';
      ctx.beginPath(); ctx.arc(px + cs / 2, py + cs / 2, Math.max(1.6, cs * 0.16), 0, Math.PI * 2); ctx.fill();
    }
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cs, y + (cy + 0.5) * cs, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const item of run.maze.items) {
    if (item.taken || !run.explored.has(cellKey(item.x, item.y))) continue;
    if (item.kind.endsWith('Key') || item.kind === 'shard') dot(item.x, item.y, PICKUPS[item.kind].color, Math.max(2, cs * 0.2));
  }
  for (const door of run.maze.doors) {
    if (!door.open) dot(door.x, door.y, KEY_KINDS.find((k) => k.id === door.kind).color, Math.max(2, cs * 0.22));
  }
  for (const gate of run.maze.gates) dot(gate.x, gate.y, gateIsOpen(gate, run.t) ? '#5fe3d0' : '#ff5d5d', Math.max(1.8, cs * 0.17));
  dot(run.maze.exit.x, run.maze.exit.y, pal.accent, Math.max(3, cs * 0.3));
  for (const w of run.wardens) dot(w.px, w.py, WARDEN_STATES[w.state].color, Math.max(2.4, cs * 0.24));
  dot(run.player.px, run.player.py, '#ffffff', Math.max(3, cs * 0.32));
  dot(run.player.px, run.player.py, '#c94f38', Math.max(2, cs * 0.2));
  return mh + 12;
}

// The priced choice, priced from the engine's own numbers: what banking the
// exit pays right now against what one more detour pays, with the lantern
// clock as the stake. Both lines move as the run does.
function drawDecision(ctx, run, pal, x, y, w) {
  const bank = 500 + Math.round(run.timeLeft) * 10 + run.hearts * 150 + Math.round(run.mapPct * 400);
  const need = run.level.shards - run.shardsGot;
  ctx.fillStyle = '#00000055';
  roundRect(ctx, x + 12, y - 6, w - 24, 58, 10); ctx.fill();
  ctx.strokeStyle = pal.accent + '88'; ctx.lineWidth = 1.5;
  roundRect(ctx, x + 12, y - 6, w - 24, 58, 10); ctx.stroke();
  text(ctx, '⚖ THE CHOICE', x + 20, y + 7, 12.5, pal.accent);
  if (need > 0) {
    text(ctx, 'Hunt ' + need + ' shard' + (need > 1 ? 's' : '') + ': +' + (need * 150) + ' pts — exit dark',
      x + 20, y + 25, 12.5, '#ffffff', 'left', '600');
    text(ctx, 'or detour: oil +30s, tools in dead ends',
      x + 20, y + 42, 12.5, '#cfe3d8', 'left', '600');
  } else {
    text(ctx, 'BANK NOW: exit ≈' + bank.toLocaleString() + ' pts',
      x + 20, y + 25, 12.5, '#ffffff', 'left', '600');
    text(ctx, 'time+hearts+map · or seed +250, map +4/%',
      x + 20, y + 42, 12.5, '#cfe3d8', 'left', '600');
  }
  return y + 62;
}

// Bottom totals strip: every count is summed from the level/item tables
// themselves, so the strip can never claim content the game does not have.
export function drawTotalsStrip(ctx, run) {
  const pal = WORLDS[run.level.world].palette;
  const sum = (key) => LEVELS.reduce((a, l) => a + l[key], 0);
  const cells = LEVELS.reduce((a, l) => a + l.cols * l.rows, 0);
  const named = WARDENS.reduce((a, wd) => a + wd.kin.length, 0);
  const parts = [
    LEVELS.length + ' mazes × ' + WORLDS.length + ' worlds',
    cells.toLocaleString() + ' cells',
    sum('doors') + ' keyed doors',
    sum('traps') + ' traps + ' + sum('gates') + ' gates',
    sum('pickups') + ' pickups / ' + Object.keys(PICKUPS).length + ' kinds',
    named + ' named wardens / ' + Object.keys(WARDEN_STATES).length + ' moods',
    MEDALS.length + ' medals · ' + (LEVELS.length * 3) + ' stars',
    '∞ seed mazes + ghost race',
  ];
  ctx.fillStyle = pal.panel;
  roundRect(ctx, 14, 658, VIEW.w - 28, 34, 10); ctx.fill();
  ctx.strokeStyle = pal.accent + '66'; ctx.lineWidth = 2;
  roundRect(ctx, 14, 658, VIEW.w - 28, 34, 10); ctx.stroke();
  text(ctx, parts.join('  ·  '), VIEW.w / 2, 675, 13.5, pal.glow, 'center', '600');
}

export function drawPanel(ctx, run, save) {
  const pal = WORLDS[run.level.world].palette;
  const x = VIEW.panelX, w = VIEW.panelW;
  ctx.fillStyle = pal.panel;
  roundRect(ctx, x, VIEW.mazeY - 10, w, VIEW.mazeH + 20, 18); ctx.fill();
  ctx.strokeStyle = pal.accent + '66'; ctx.lineWidth = 2;
  roundRect(ctx, x, VIEW.mazeY - 10, w, VIEW.mazeH + 20, 18); ctx.stroke();
  let y = VIEW.mazeY + 14;
  text(ctx, 'PARCHMENT MAP', x + 18, y, 17, pal.glow);
  text(ctx, Math.round(run.mapPct * 100) + '% filled', x + w - 18, y, 15, pal.accent, 'right');
  y += 20;
  const cleared = Object.keys(save.stars).length;
  const medalCount = Object.keys(save.medals).length;
  text(ctx, '★ ' + totalStars(save) + '/36 stars · 🏅 ' + medalCount + '/' + MEDALS.length +
    ' medals · lit ' + cleared + '/' + LEVELS.length, x + 18, y, 12.5, '#ffe9b0', 'left', '600');
  y += 16;
  y += drawMinimap(ctx, run, pal, x + 14, y, w - 28) + 12;

  // Objective, with this run's own fractions beside it.
  text(ctx, 'OBJECTIVE', x + 18, y, 13, '#9fb4a8');
  text(ctx, 'shards ' + run.shardsGot + '/' + run.level.shards + ' · doors ' +
    run.doorsOpened + '/' + run.maze.doors.length + ' · tools ' + run.tools.length + '/' + (3 + save.upgrades.satchel),
    x + w - 18, y, 12.5, pal.accent, 'right', '600');
  y += 19;
  const objective = run.shardsGot < run.level.shards
    ? 'Gather ' + run.level.shards + ' star shards, then reach the lit EXIT door.'
    : 'Reach the lit EXIT door before the lantern dies.';
  wrapText(ctx, objective, x + 18, y, w - 36, 15, '#ffffff');
  y += 36;
  y = drawDecision(ctx, run, pal, x, y, w);

  // Keys in hand.
  text(ctx, 'KEYS', x + 18, y, 13, '#9fb4a8');
  let kx = x + 78;
  for (const kind of KEY_KINDS) {
    const held = run.keys[kind.id];
    text(ctx, 'K' + (held ? '×' + held : ''), kx, y, 19, held ? kind.color : '#46506a');
    kx += 52;
  }
  y += 24;

  // Tools: selected one highlighted, Space fires it.
  text(ctx, 'TOOLS  (Q/E choose · Space use)', x + 18, y, 13, '#9fb4a8');
  y += 21;
  if (!run.tools.length) {
    text(ctx, '— satchel empty; tools hide in dead ends', x + 18, y, 12.5, '#7d8aa0', 'left', '600');
    y += 21;
  } else {
    run.tools.forEach((kind, i) => {
      const def = PICKUPS[kind];
      const selected = i === run.toolIndex;
      if (selected) {
        ctx.fillStyle = pal.accent + '2e';
        roundRect(ctx, x + 12, y - 11, w - 24, 22, 8); ctx.fill();
        ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.5;
        roundRect(ctx, x + 12, y - 11, w - 24, 22, 8); ctx.stroke();
      }
      text(ctx, def.glyph + '  ' + def.name, x + 20, y, 14, selected ? '#ffffff' : '#b9c6bb');
      y += 23;
    });
    y += 2;
  }

  // Warden states, live.
  if (run.wardens.length) {
    text(ctx, 'WARDENS', x + 18, y, 13, '#9fb4a8');
    y += 20;
    for (const warden of run.wardens) {
      const state = WARDEN_STATES[warden.state];
      ctx.fillStyle = state.color;
      ctx.beginPath(); ctx.arc(x + 28, y, 10, 0, Math.PI * 2); ctx.fill();
      text(ctx, state.mark, x + 28, y + 1, 13, '#14100a', 'center');
      text(ctx, warden.name, x + 46, y, 14.5, '#ffffff');
      text(ctx, state.label, x + w - 18, y, 13.5, state.color, 'right');
      y += 22;
    }
    y += 4;
  }

  // Upgrades kept between mazes, on one line with their label.
  const up = save.upgrades;
  text(ctx, 'KEPT: » boots ×' + up.boots + '  ☀ wick ×' + up.lantern + '  ▣ satchel ×' + up.satchel,
    x + 18, y, 13.5, '#d8e6da', 'left', '600');
  y += 24;

  // Message / teaching line, only where the panel still has room for it.
  if (run.t < run.messageUntil && run.message && y < VIEW.mazeY + VIEW.mazeH - 34) {
    ctx.fillStyle = '#00000055';
    roundRect(ctx, x + 12, y - 6, w - 24, 44, 10); ctx.fill();
    wrapText(ctx, run.message, x + 20, y + 6, w - 40, 13.5, '#ffe9b0');
  }
}

export function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight = size * 1.35) {
  ctx.font = `600 ${size}px system-ui`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word; cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight - y;
}

export function drawControlsHint(ctx) {
  text(ctx, 'WASD/arrows or click to walk · Shift dash · C walk soft · F dim lantern · Space tool · P pause · R restart · Esc menu',
    VIEW.w / 2, VIEW.h - 8, 13, '#8fa3b8', 'center', '600');
}
