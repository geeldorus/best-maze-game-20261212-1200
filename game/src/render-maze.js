// Drawing the maze itself: themed hedge / vault / glass / star walls with
// code-drawn texture, fog of war with a lantern glow, doors and timed gates,
// traps, pickups, Wren with her lantern, the named wardens with their readable
// state marks, the ghost replay, and floating event text. Canvas only.

import { DIRS, cellKey, edgeKey, gateIsOpen } from './maze-gen.js';
import { KEY_KINDS, PICKUPS, WARDEN_STATES } from './data-items.js';
import { lanternRadius } from './engine.js';
import { WORLDS } from './data-levels.js';

export const VIEW = { w: 1280, h: 720, mazeX: 24, mazeY: 112, mazeW: 908, mazeH: 536, panelX: 952, panelW: 304 };

export function cellSize(run) {
  return Math.min(VIEW.mazeW / run.maze.cols, VIEW.mazeH / run.maze.rows);
}
export function mazeOrigin(run) {
  const cs = cellSize(run);
  return { x: VIEW.mazeX + (VIEW.mazeW - cs * run.maze.cols) / 2, y: VIEW.mazeY + (VIEW.mazeH - cs * run.maze.rows) / 2, cs };
}
export function cellCenter(run, cx, cy) {
  const o = mazeOrigin(run);
  return { x: o.x + (cx + 0.5) * o.cs, y: o.y + (cy + 0.5) * o.cs, cs: o.cs };
}

// Deterministic speckle so walls and floors have texture without image files.
function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

function drawFloor(ctx, run, pal, o, t) {
  const { cols, rows } = run.maze;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = o.x + x * o.cs, py = o.y + y * o.cs;
    ctx.fillStyle = (x + y) % 2 ? pal.floorA : pal.floorB;
    ctx.fillRect(px, py, o.cs + 1, o.cs + 1);
    // Speckles: leaves / silt / petals / stardust depending on the world.
    for (let i = 0; i < 3; i++) {
      const hx = hash(x, y, i * 7 + run.level.world), hy = hash(y, x, i * 13 + 3);
      ctx.fillStyle = pal.accent + '22';
      ctx.beginPath();
      ctx.arc(px + hx * o.cs, py + hy * o.cs, Math.max(1, o.cs * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    if (run.chalkMarks.has(cellKey(x, y))) {
      ctx.strokeStyle = '#f5f5f0'; ctx.lineWidth = 2;
      const m = o.cs * 0.22;
      ctx.beginPath();
      ctx.moveTo(px + m, py + m); ctx.lineTo(px + o.cs - m, py + o.cs - m);
      ctx.moveTo(px + o.cs - m, py + m); ctx.lineTo(px + m, py + o.cs - m);
      ctx.stroke();
    }
  }
  // Entrance and the lit exit door — always findable, even through fog.
  const s = cellCenter(run, run.maze.start.x, run.maze.start.y);
  ctx.fillStyle = '#ffffff33';
  ctx.beginPath(); ctx.arc(s.x, s.y, o.cs * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(11, o.cs * 0.4)}px system-ui`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('⌂', s.x, s.y);
  const e = cellCenter(run, run.maze.exit.x, run.maze.exit.y);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  const grad = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, o.cs * (1.1 + pulse * 0.35));
  grad.addColorStop(0, pal.glow + 'cc'); grad.addColorStop(1, pal.glow + '00');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(e.x, e.y, o.cs * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, e.x - o.cs * 0.3, e.y - o.cs * 0.42, o.cs * 0.6, o.cs * 0.84, o.cs * 0.28); ctx.fill();
  ctx.fillStyle = pal.accent;
  roundRect(ctx, e.x - o.cs * 0.22, e.y - o.cs * 0.34, o.cs * 0.44, o.cs * 0.68, o.cs * 0.2); ctx.fill();
  ctx.fillStyle = '#fff8e1';
  ctx.font = `bold ${Math.max(12, o.cs * 0.42)}px system-ui`;
  ctx.fillText('EXIT', e.x - o.cs * 0.85, e.y);
  if (run.level.shards > 0) {
    ctx.font = `bold ${Math.max(11, o.cs * 0.36)}px system-ui`;
    ctx.fillStyle = run.shardsGot >= run.level.shards ? '#a3e635' : '#ffe066';
    ctx.fillText('✦ ' + run.shardsGot + '/' + run.level.shards, e.x, e.y + o.cs * 0.62);
  }
}

function wallSegment(ctx, run, pal, o, x, y, di) {
  const px = o.x + x * o.cs, py = o.y + y * o.cs;
  const thick = Math.max(5, o.cs * 0.24);
  ctx.lineCap = 'round';
  const draw = (color, width, shrink) => {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    if (di === 0) { ctx.moveTo(px + shrink, py); ctx.lineTo(px + o.cs - shrink, py); }
    if (di === 2) { ctx.moveTo(px + shrink, py + o.cs); ctx.lineTo(px + o.cs - shrink, py + o.cs); }
    if (di === 3) { ctx.moveTo(px, py + shrink); ctx.lineTo(px, py + o.cs - shrink); }
    if (di === 1) { ctx.moveTo(px + o.cs, py + shrink); ctx.lineTo(px + o.cs, py + o.cs - shrink); }
    ctx.stroke();
  };
  draw(pal.wall, thick, 0);
  draw(pal.wallTop, thick * 0.55, thick * 0.4);
  // Leaf / rivet / pane / star dots along the wall top.
  const n = 3;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n + (hash(x, y, di * 31 + i) - 0.5) * 0.12;
    let dx = px, dy = py;
    if (di === 0) { dx = px + f * o.cs; dy = py; }
    if (di === 2) { dx = px + f * o.cs; dy = py + o.cs; }
    if (di === 3) { dx = px; dy = py + f * o.cs; }
    if (di === 1) { dx = px + o.cs; dy = py + f * o.cs; }
    ctx.fillStyle = pal.accent + '55';
    ctx.beginPath(); ctx.arc(dx, dy, Math.max(1.2, o.cs * 0.05), 0, Math.PI * 2); ctx.fill();
  }
}

function drawDoorsAndGates(ctx, run, pal, o, t) {
  for (const door of run.maze.doors) {
    if (door.open) continue;
    const kind = KEY_KINDS.find((k) => k.id === door.kind);
    const px = o.x + door.x * o.cs, py = o.y + door.y * o.cs;
    const horiz = door.dir === 0 || door.dir === 2;
    const cx = horiz ? px + o.cs / 2 : px + (door.dir === 1 ? o.cs : 0);
    const cy = horiz ? py + (door.dir === 2 ? o.cs : 0) : py + o.cs / 2;
    ctx.save(); ctx.translate(cx, cy); if (!horiz) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#2a1f14';
    roundRect(ctx, -o.cs * 0.46, -o.cs * 0.16, o.cs * 0.92, o.cs * 0.32, 4); ctx.fill();
    ctx.fillStyle = kind.color;
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * o.cs * 0.28 - 2, -o.cs * 0.16, 4, o.cs * 0.32);
    ctx.beginPath(); ctx.arc(0, 0, Math.max(5, o.cs * 0.17), 0, Math.PI * 2);
    ctx.fillStyle = kind.color; ctx.fill();
    ctx.fillStyle = '#1c1408'; ctx.font = `bold ${Math.max(10, o.cs * 0.3)}px system-ui`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('K', 0, 1);
    ctx.restore();
  }
  for (const gate of run.maze.gates) {
    const open = gateIsOpen(gate, run.t);
    const frac = ((run.t + gate.phase) % gate.period) / gate.period;
    const warn = !open || frac > 0.45;
    const px = o.x + gate.x * o.cs, py = o.y + gate.y * o.cs;
    const horiz = gate.dir === 2;
    const cx = horiz ? px + o.cs / 2 : px + o.cs;
    const cy = horiz ? py + o.cs : py + o.cs / 2;
    ctx.save(); ctx.translate(cx, cy); if (!horiz) ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = open ? '#8fa3b855' : '#c7d2e0';
    ctx.lineWidth = 3;
    const drop = open ? o.cs * 0.1 : o.cs * 0.3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * o.cs * 0.18, -drop); ctx.lineTo(i * o.cs * 0.18, drop); ctx.stroke();
    }
    if (warn && !open) {
      ctx.fillStyle = '#ff5d5d'; ctx.font = `bold ${Math.max(10, o.cs * 0.32)}px system-ui`;
      ctx.textAlign = 'center'; ctx.fillText('▦', 0, -o.cs * 0.34);
    }
    ctx.restore();
  }
}

function drawItemsAndTraps(ctx, run, pal, o, t) {
  for (const trap of run.maze.traps) {
    if (!run.explored.has(cellKey(trap.x, trap.y))) continue;
    const c = cellCenter(run, trap.x, trap.y);
    const r = o.cs * 0.3;
    if (trap.kind === 'thorn') {
      ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 2.5;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + hash(trap.x, trap.y, 5);
        ctx.beginPath(); ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); ctx.stroke();
      }
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(c.x, c.y, 3, 0, Math.PI * 2); ctx.fill();
    } else if (trap.kind === 'snare') {
      ctx.strokeStyle = '#d8c9a3'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.45, 0, Math.PI * 2); ctx.stroke();
    } else {
      const hot = ((run.t + trap.phase) % 4) < 2;
      ctx.fillStyle = hot ? '#ff7b3d' : '#5a3a2a';
      ctx.beginPath(); ctx.arc(c.x, c.y, r * (hot ? 0.85 + 0.15 * Math.sin(t * 9) : 0.6), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hot ? '#ffd166' : '#8a6a55';
      ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const item of run.maze.items) {
    if (item.taken || !run.explored.has(cellKey(item.x, item.y))) continue;
    const def = PICKUPS[item.kind];
    const c = cellCenter(run, item.x, item.y);
    const bob = Math.sin(t * 3 + item.x * 1.7 + item.y) * o.cs * 0.05;
    ctx.fillStyle = '#00000055';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + o.cs * 0.26, o.cs * 0.24, o.cs * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.color + '33';
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, o.cs * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = def.color; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, o.cs * 0.36, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.font = `bold ${Math.max(13, o.cs * 0.46)}px system-ui`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, c.x, c.y + bob + 1);
  }
}

function drawWren(ctx, run, o, t, save) {
  const p = run.player;
  const c = cellCenter(run, p.px, p.py);
  const r = o.cs * 0.34;
  const flicker = 0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 5.3);
  const glowR = lanternRadius(run, save) * o.cs * flicker;
  const grad = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, glowR);
  grad.addColorStop(0, '#ffd98a55'); grad.addColorStop(0.6, '#ffb34722'); grad.addColorStop(1, '#ffb34700');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(c.x, c.y, glowR, 0, Math.PI * 2); ctx.fill();
  if (run.t < run.invulnUntil && Math.floor(t * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  if (run.t < run.veiledUntil) ctx.globalAlpha = 0.55;
  // Cloak, hood, face, lantern arm.
  const bob = p.moving ? Math.abs(Math.sin(t * 14)) * o.cs * 0.05 : Math.sin(t * 2.4) * o.cs * 0.02;
  ctx.fillStyle = '#00000066';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r * 0.95, r * 0.8, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - r * 1.25 - bob);
  ctx.quadraticCurveTo(c.x + r * 1.05, c.y - r * 0.2 - bob, c.x + r * 0.85, c.y + r * 0.95 - bob);
  ctx.quadraticCurveTo(c.x, c.y + r * 1.2 - bob, c.x - r * 0.85, c.y + r * 0.95 - bob);
  ctx.quadraticCurveTo(c.x - r * 1.05, c.y - r * 0.2 - bob, c.x, c.y - r * 1.25 - bob);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(c.x + p.face * r * 0.12, c.y - r * 0.55 - bob, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a3424';
  ctx.beginPath(); ctx.arc(c.x, c.y - r * 0.78 - bob, r * 0.62, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillStyle = '#2a1a12';
  ctx.beginPath(); ctx.arc(c.x + p.face * r * 0.3, c.y - r * 0.55 - bob, r * 0.09, 0, Math.PI * 2); ctx.fill();
  // Lantern on a stick, swinging as she walks.
  const swing = Math.sin(t * (p.moving ? 9 : 2.2)) * 0.25;
  const lx = c.x + p.face * r * 1.25, ly = c.y + r * 0.15 - bob + Math.sin(swing) * r * 0.3;
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(c.x + p.face * r * 0.5, c.y - bob); ctx.lineTo(lx, ly - r * 0.4); ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - r * 0.34, ly - r * 0.42, r * 0.68, r * 0.85, 4); ctx.fill();
  ctx.fillStyle = run.dimmed ? '#c98f4e' : '#ffd98a';
  roundRect(ctx, lx - r * 0.24, ly - r * 0.3, r * 0.48, r * 0.6, 3); ctx.fill();
  ctx.globalAlpha = 1;
  if (run.shieldUp) {
    ctx.strokeStyle = '#c98f4e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.x, c.y - bob, r * 1.45, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(11, o.cs * 0.34)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.fillText('Wren', c.x, c.y - r * 1.7 - bob);
  // Compass needle to the exit.
  if (run.t < run.compassUntil) {
    const e = cellCenter(run, run.maze.exit.x, run.maze.exit.y);
    const a = Math.atan2(e.y - c.y, e.x - c.x);
    ctx.strokeStyle = '#5fe3d0'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + Math.cos(a) * o.cs * 1.15, c.y + Math.sin(a) * o.cs * 1.15); ctx.stroke();
    ctx.fillStyle = '#5fe3d0';
    ctx.beginPath();
    ctx.arc(c.x + Math.cos(a) * o.cs * 1.3, c.y + Math.sin(a) * o.cs * 1.3, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWarden(ctx, run, w, o, t) {
  if (w.state !== 'chase' && Math.hypot(w.px - run.player.px, w.py - run.player.py) > 7) return;
  const c = cellCenter(run, w.px, w.py);
  const r = o.cs * 0.4;
  const state = WARDEN_STATES[w.state];
  const bob = w.moving ? Math.abs(Math.sin(t * 10 + w.x)) * o.cs * 0.05 : 0;
  // Sight ring, coloured by state — the chase you can read coming.
  ctx.strokeStyle = state.color + (w.state === 'chase' ? 'aa' : '44');
  ctx.lineWidth = w.state === 'chase' ? 3 : 2;
  ctx.setLineDash(w.state === 'sleep' ? [4, 6] : []);
  ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#00000066';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = w.kind.color;
  const species = w.kind.species;
  if (species.includes('bear')) {
    ctx.beginPath(); ctx.arc(c.x, c.y - bob, r, 0, Math.PI * 2); ctx.fill();
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(c.x + s * r * 0.75, c.y - r * 0.8 - bob, r * 0.34, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#d8b48f';
    ctx.beginPath(); ctx.ellipse(c.x + w.face * r * 0.25, c.y + r * 0.25 - bob, r * 0.45, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    // Bramble thorns on the back.
    ctx.strokeStyle = '#3f7a3a'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.15 + i * 0.18);
      ctx.beginPath(); ctx.moveTo(c.x - Math.cos(a) * r * 0.8, c.y - Math.sin(a) * r * 0.8 - bob);
      ctx.lineTo(c.x - Math.cos(a) * r * 1.25, c.y - Math.sin(a) * r * 1.25 - bob); ctx.stroke();
    }
  } else if (species.includes('eel')) {
    ctx.lineWidth = r * 0.85; ctx.strokeStyle = w.kind.color; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const fx = c.x - w.face * (i / 8) * r * 2.1;
      const fy = c.y - bob + Math.sin(t * 7 - i * 0.9) * r * 0.32;
      if (i === 0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
    }
    ctx.stroke();
    ctx.fillStyle = '#b8fff2';
    ctx.beginPath(); ctx.arc(c.x + w.face * r * 0.3, c.y - r * 0.25 - bob, r * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (species.includes('moth')) {
    const flap = Math.sin(t * (w.moving ? 18 : 6)) * 0.55;
    ctx.fillStyle = w.kind.color + 'cc';
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(c.x, c.y - bob); ctx.rotate(s * (0.5 + flap * 0.4));
      ctx.beginPath(); ctx.ellipse(s * r * 0.85, -r * 0.2, r * 0.95, r * 0.5, s * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#3a2f4d';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - bob, r * 0.42, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd6ee'; ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(c.x, c.y - r * 0.8 - bob);
      ctx.quadraticCurveTo(c.x + s * r * 0.6, c.y - r * 1.5 - bob, c.x + s * r * 0.9, c.y - r * 1.3 - bob); ctx.stroke();
    }
  } else {
    ctx.beginPath(); ctx.ellipse(c.x, c.y - bob, r * 0.85, r * 1.05, 0, 0, Math.PI * 2); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(c.x + s * r * 0.55, c.y - r * 0.95 - bob);
      ctx.lineTo(c.x + s * r * 0.85, c.y - r * 1.5 - bob);
      ctx.lineTo(c.x + s * r * 0.2, c.y - r * 1.05 - bob);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff3b0';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(c.x + s * r * 0.34, c.y - r * 0.35 - bob, r * 0.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#12162b';
    const look = w.state === 'sleep' ? 0 : w.face * r * 0.1;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(c.x + s * r * 0.34 + look, c.y - r * 0.35 - bob, r * 0.13, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.moveTo(c.x - r * 0.14, c.y - bob); ctx.lineTo(c.x + r * 0.14, c.y - bob); ctx.lineTo(c.x, c.y + r * 0.28 - bob); ctx.closePath(); ctx.fill();
  }
  // Name + state mark.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.max(11, o.cs * 0.36)}px system-ui`;
  ctx.fillStyle = '#fff';
  ctx.fillText(w.name, c.x, c.y - r * 1.95 - bob);
  const markY = c.y - r * 2.55 - bob + (w.state === 'sleep' ? Math.sin(t * 2) * 3 : 0);
  ctx.fillStyle = state.color;
  ctx.beginPath(); ctx.arc(c.x, markY, Math.max(9, o.cs * 0.3), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14100a';
  ctx.font = `bold ${Math.max(12, o.cs * 0.42)}px system-ui`;
  ctx.fillText(state.mark, c.x, markY + 1);
}

function drawGhost(ctx, run, ghost, o) {
  if (!ghost || !ghost.length) return;
  let pos = null;
  for (const [gt, gx, gy] of ghost) {
    if (gt <= run.t) pos = [gx, gy]; else break;
  }
  if (!pos) return;
  const c = cellCenter(run, pos[0], pos[1]);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#b8fff2';
  ctx.beginPath(); ctx.arc(c.x, c.y - o.cs * 0.1, o.cs * 0.26, Math.PI, 0); ctx.fill();
  ctx.fillRect(c.x - o.cs * 0.26, c.y - o.cs * 0.1, o.cs * 0.52, o.cs * 0.34);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#b8fff2'; ctx.font = `bold ${Math.max(10, o.cs * 0.3)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.fillText('ghost', c.x, c.y - o.cs * 0.55);
}

function drawFog(ctx, run, pal, o, save) {
  const p = run.player;
  const radius = lanternRadius(run, save);
  for (let y = 0; y < run.maze.rows; y++) for (let x = 0; x < run.maze.cols; x++) {
    const explored = run.explored.has(cellKey(x, y));
    const d = Math.hypot(x - p.px, y - p.py);
    let alpha = 0;
    if (!explored) alpha = 0.60;
    else if (d > radius) alpha = Math.min(0.30, 0.06 + (d - radius) * 0.07);
    if (alpha <= 0.01) continue;
    ctx.fillStyle = pal.fog + Math.round(alpha * 255).toString(16).padStart(2, '0');
    ctx.fillRect(o.x + x * o.cs - 1, o.y + y * o.cs - 1, o.cs + 2, o.cs + 2);
  }
}

export function drawMaze(ctx, run, save, t, ghost) {
  const pal = WORLDS[run.level.world].palette;
  const o = mazeOrigin(run);
  // Backdrop panel behind the maze.
  ctx.fillStyle = pal.panel;
  roundRect(ctx, VIEW.mazeX - 10, VIEW.mazeY - 10, VIEW.mazeW + 20, VIEW.mazeH + 20, 18); ctx.fill();
  ctx.strokeStyle = pal.accent + '66'; ctx.lineWidth = 2;
  roundRect(ctx, VIEW.mazeX - 10, VIEW.mazeY - 10, VIEW.mazeW + 20, VIEW.mazeH + 20, 18); ctx.stroke();
  ctx.save();
  roundRect(ctx, o.x - 6, o.y - 6, o.cs * run.maze.cols + 12, o.cs * run.maze.rows + 12, 12);
  ctx.clip();
  drawFloor(ctx, run, pal, o, t);
  drawItemsAndTraps(ctx, run, pal, o, t);
  for (const cell of run.maze.cells) {
    for (let di = 0; di < 4; di++) {
      if (!cell.walls[DIRS[di].wall]) continue;
      if (run.hammered.has(edgeKey(cell.x, cell.y, di))) continue;
      // Draw each shared wall once (n/w of each cell, plus the far borders).
      if (di === 1 && cell.x < run.maze.cols - 1) continue;
      if (di === 2 && cell.y < run.maze.rows - 1) continue;
      wallSegment(ctx, run, pal, o, cell.x, cell.y, di);
    }
  }
  drawDoorsAndGates(ctx, run, pal, o, t);
  drawGhost(ctx, run, ghost, o);
  for (const w of run.wardens) drawWarden(ctx, run, w, o, t);
  drawWren(ctx, run, o, t, save);
  drawFog(ctx, run, pal, o, save);
  // Re-draw exit beacon over fog so the way out is always worth finding.
  const e = cellCenter(run, run.maze.exit.x, run.maze.exit.y);
  ctx.fillStyle = pal.accent;
  ctx.font = `bold ${Math.max(12, o.cs * 0.42)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', e.x - o.cs * 0.85, e.y);
  // Floating event text.
  ctx.textAlign = 'center';
  for (const ev of run.events) {
    if (!ev.text || ev.text.length > 26) continue;
    const age = run.t - ev.t;
    const c = cellCenter(run, ev.x, ev.y);
    ctx.globalAlpha = Math.max(0, 1 - age / 2.2);
    ctx.font = `bold ${Math.max(13, o.cs * 0.44)}px system-ui`;
    ctx.fillStyle = ev.kind === 'hurt' || ev.kind === 'chase' ? '#ff8a8a' : '#ffe9b0';
    ctx.strokeStyle = '#00000088'; ctx.lineWidth = 3;
    const y = c.y - o.cs * (0.8 + age * 0.5);
    ctx.strokeText(ev.text, c.x, y);
    ctx.fillText(ev.text, c.x, y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
