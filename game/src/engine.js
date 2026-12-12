// The run itself: Wren's cell-to-cell movement (smooth, queued, click-to-path),
// the wardens' readable state machine (patrol / alerted / chase / search /
// sleep / frozen / stunned), doors and keys, timed gates, traps, fog-of-war
// map filling, tools, the lantern clock, and win / lose. Pure rules — drawing
// lives in render-maze.js and render-hud.js, sound in audio-synth.js.

import { DIRS, cellKey, edgeKey, generateMaze, gateIsOpen, pathTo } from './maze-gen.js';
import { PICKUPS, TOOL_ORDER, WARDENS } from './data-items.js';
import { awardMedal } from './state.js';

export const PHASE = { TITLE: 'title', SELECT: 'select', PLAY: 'play', PAUSED: 'paused', WON: 'won', LOST: 'lost', HELP: 'help' };

export function newRun(level, seed, save) {
  const maze = generateMaze(level, seed);
  const wardenKind = WARDENS[level.world];
  const run = {
    level, seed, maze,
    t: 0, timeLeft: level.time, steps: 0, score: 0,
    hearts: 3, caught: 0, doorsOpened: 0, shardsGot: 0,
    keys: { brass: 0, silver: 0, moon: 0, star: 0 },
    tools: [], toolIndex: 0,
    player: { x: maze.start.x, y: maze.start.y, px: maze.start.x, py: maze.start.y, tx: maze.start.x, ty: maze.start.y, moving: false, face: 1, path: [], dash: false, soft: false },
    wardens: maze.posts.map((post, i) => ({
      name: wardenKind.kin[i % wardenKind.kin.length], kind: wardenKind,
      x: post.x, y: post.y, px: post.x, py: post.y, tx: post.x, ty: post.y, moving: false,
      state: 'patrol', stateT: 0, wpIndex: 0, waypoints: post.waypoints,
      lastSeen: null, napIn: wardenKind.napEvery * (0.6 + 0.35 * i), path: [], face: -1,
    })),
    explored: new Set(), chalkMarks: new Set(), hammered: new Set(),
    lantern: 1, dimmed: false, shieldUp: false, veiledUntil: 0, compassUntil: 0,
    invulnUntil: 0, slowUntil: 0, message: level.teach, messageUntil: 9,
    trail: [[0, maze.start.x, maze.start.y]], events: [], over: false, won: false,
    medalBanner: [], mapPct: 0, ghostT: 0,
  };
  revealAround(run, run.player.x, run.player.y, lanternRadius(run, save));
  return run;
}

export function lanternRadius(run, save) {
  const base = 3.4 - run.level.fog * 1.5 + (save ? save.upgrades.lantern * 0.5 : 0) + (run.lantern - 1) * 0.4;
  return Math.max(1.6, run.dimmed ? base - 1.1 : base);
}

function revealAround(run, cx, cy, radius) {
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
    if (Math.hypot(x - cx, y - cy) <= radius + 0.4) run.explored.add(cellKey(x, y));
  }
  run.mapPct = run.explored.size / (run.maze.cols * run.maze.rows);
}

// Edges Wren (or a warden) cannot cross right now: shut doors and shut gates.
export function blockedEdges(run, forWarden) {
  const blocked = new Set();
  for (const door of run.maze.doors) {
    if (door.open) continue;
    // Wren pathfinds through a door whose key she carries; wardens never do.
    if (!forWarden && run.keys[door.kind] > 0) continue;
    blocked.add(door.edge);
  }
  for (const gate of run.maze.gates) if (!gateIsOpen(gate, run.t)) blocked.add(gate.edge);
  return blocked;
}

function canCross(run, x, y, di, who) {
  const cell = run.maze.cells[y * run.maze.cols + x];
  const ek = edgeKey(x, y, di);
  if (run.hammered.has(ek)) return 'open';
  const door = run.maze.doors.find((d) => d.edge === ek);
  if (door && !door.open) {
    if (who === 'player' && run.keys[door.kind] > 0) return 'door';
    return 'shut';
  }
  const gate = run.maze.gates.find((g) => g.edge === ek);
  if (gate && !gateIsOpen(gate, run.t)) return 'shut';
  return cell.walls[DIRS[di].wall] ? 'shut' : 'open';
}

export function say(run, text, seconds = 4) {
  run.message = text;
  run.messageUntil = run.t + seconds;
}

function emit(run, kind, x, y, text) {
  run.events.push({ kind, x, y, text, t: run.t });
}

function hurt(run, save, cause, x, y) {
  if (run.t < run.invulnUntil || run.over) return;
  if (run.shieldUp) {
    run.shieldUp = false;
    run.invulnUntil = run.t + 2;
    say(run, 'The bark shield splinters — that one was free.');
    emit(run, 'shield', x, y, 'BLOCKED');
    return;
  }
  run.hearts -= 1;
  run.invulnUntil = run.t + 2.5;
  emit(run, 'hurt', x, y, cause);
  if (run.hearts <= 0) lose(run, 'The lantern gutters out in the dark.');
  else say(run, cause + ' ' + run.hearts + (run.hearts === 1 ? ' heart' : ' hearts') + ' left.');
}

function lose(run, reason) {
  if (run.over) return;
  run.over = true; run.won = false; run.endReason = reason;
  emit(run, 'lost', run.player.x, run.player.y, reason);
}

function win(run, save) {
  if (run.over) return;
  run.over = true; run.won = true;
  const timeBonus = Math.round(run.timeLeft) * 10;
  const heartBonus = run.hearts * 150;
  const mapBonus = Math.round(run.mapPct * 400);
  run.score += 500 + timeBonus + heartBonus + mapBonus;
  run.breakdown = { base: 500, time: timeBonus, hearts: heartBonus, map: mapBonus };
  const level = run.level;
  run.stars = 1 + (run.t <= level.parTime ? 1 : 0) + (run.steps <= level.parSteps ? 1 : 0);
  emit(run, 'won', run.maze.exit.x, run.maze.exit.y, 'The door is lit!');
  recordResult(run, save);
}

function recordResult(run, save) {
  const level = run.level;
  save.totals.finishes += 1;
  save.totals.doors += run.doorsOpened;
  save.totals.shards += run.shardsGot;
  const banner = run.medalBanner;
  awardMedal(save, 'first-door', banner);
  if (level.id === 0) awardMedal(save, 'seed-garden', banner);
  if (level.id >= 3) awardMedal(save, 'hedge-clear', banner);
  if (level.id >= 6) awardMedal(save, 'tide-clear', banner);
  if (level.id >= 9) awardMedal(save, 'glass-clear', banner);
  if (level.id === 12) awardMedal(save, 'twelfth', banner);
  if (run.stars === 3) awardMedal(save, 'three-stars', banner);
  if (run.wardens.length && run.caught === 0) awardMedal(save, 'no-touch', banner);
  if (run.mapPct >= 0.9) awardMedal(save, 'cartographer', banner);
  if (save.totals.doors >= 10) awardMedal(save, 'keymaster', banner);
  if (level.id > 0) {
    save.stars[level.id] = Math.max(save.stars[level.id] || 0, run.stars);
    if (!save.bestTime[level.id] || run.t < save.bestTime[level.id]) {
      if (save.ghosts[level.id] && run.t < save.bestTime[level.id]) awardMedal(save, 'ghost-race', banner);
      save.bestTime[level.id] = Math.round(run.t * 10) / 10;
      save.ghosts[level.id] = run.trail.filter((_, i) => i % 2 === 0);
    }
    if (!save.bestSteps[level.id] || run.steps < save.bestSteps[level.id]) save.bestSteps[level.id] = run.steps;
    if (!save.bestScore[level.id] || run.score > save.bestScore[level.id]) save.bestScore[level.id] = run.score;
    save.unlocked = Math.max(save.unlocked, Math.min(12, level.id + 1));
  } else if (!save.endlessBest || run.t < save.endlessBest.time) {
    save.endlessBest = { seed: run.seed, time: Math.round(run.t * 10) / 10, steps: run.steps };
  }
}

// ---- player ---------------------------------------------------------------

export function queuePathTo(run, tx, ty) {
  const p = run.player;
  const fromX = p.moving ? p.tx : p.x, fromY = p.moving ? p.ty : p.y;
  const path = pathTo(run.maze, fromX, fromY, tx, ty, blockedEdges(run), run.hammered);
  if (path && path.length > 1) { p.path = path.slice(1); return true; }
  // Clicked a shut door's far side or a wall: head for the nearest reachable cell.
  say(run, 'No open way there — a door or gate bars it.');
  return false;
}

function tryStep(run, save, di) {
  const p = run.player;
  const verdict = canCross(run, p.x, p.y, di, 'player');
  const nx = p.x + DIRS[di].dx, ny = p.y + DIRS[di].dy;
  if (verdict === 'shut') {
    const ek = edgeKey(p.x, p.y, di);
    const door = run.maze.doors.find((d) => d.edge === ek && !d.open);
    if (door) say(run, 'Locked. It wants the ' + door.kind + ' key.', 2.5);
    emit(run, 'bump', p.x, p.y, '');
    return false;
  }
  if (verdict === 'door') {
    const ek = edgeKey(p.x, p.y, di);
    const door = run.maze.doors.find((d) => d.edge === ek);
    door.open = true;
    run.keys[door.kind] -= 1;
    run.doorsOpened += 1;
    run.score += 100;
    say(run, 'The ' + door.kind + ' door swings open. +100');
    emit(run, 'door', nx, ny, door.kind.toUpperCase() + ' DOOR');
  }
  p.tx = nx; p.ty = ny; p.moving = true; p.face = DIRS[di].dx || p.face; p.faceDir = di;
  run.steps += 1;
  save.totals.steps += 1;
  if (save.totals.steps >= 5000) awardMedal(save, 'marathon', run.medalBanner);
  return true;
}

function arrivePlayer(run, save) {
  const p = run.player;
  p.x = p.tx; p.y = p.ty; p.px = p.x; p.py = p.y; p.moving = false;
  run.trail.push([Math.round(run.t * 10) / 10, p.x, p.y]);
  revealAround(run, p.x, p.y, lanternRadius(run, save));
  // Pickups (magnet pulls neighbours too).
  for (const item of run.maze.items) {
    if (item.taken) continue;
    const here = item.x === p.x && item.y === p.y;
    const pulled = run.magnet && Math.abs(item.x - p.x) + Math.abs(item.y - p.y) <= 2 &&
      ['shard', 'oil', 'sunSeed'].includes(item.kind);
    if (here || pulled) collect(run, save, item);
  }
  // Traps.
  const trap = run.maze.traps.find((tr) => tr.x === p.x && tr.y === p.y);
  if (trap) {
    if (trap.kind === 'thorn') { run.slowUntil = run.t + 3; hurt(run, save, 'Thorns!', p.x, p.y); }
    if (trap.kind === 'snare') { run.slowUntil = run.t + 4; say(run, 'A snare! Wren wriggles free, slowly.'); emit(run, 'trap', p.x, p.y, 'SNARED'); }
    if (trap.kind === 'ember' && ((run.t + trap.phase) % 4) < 2) hurt(run, save, 'Ember vent!', p.x, p.y);
  }
  // Exit.
  if (p.x === run.maze.exit.x && p.y === run.maze.exit.y) {
    if (run.shardsGot >= run.level.shards) win(run, save);
    else say(run, 'The door is dark. It wants ' + (run.level.shards - run.shardsGot) + ' more star shard(s).', 4);
  }
}

function collect(run, save, item) {
  item.taken = true;
  const def = PICKUPS[item.kind];
  emit(run, 'pickup', item.x, item.y, def.name);
  if (item.kind.endsWith('Key')) {
    run.keys[item.kind.replace('Key', '')] += 1;
    say(run, def.name + ' in hand. ' + def.blurb);
  } else if (item.kind === 'shard') {
    run.shardsGot += 1; run.score += 150;
    say(run, 'Star shard ' + run.shardsGot + '/' + run.level.shards + '. +150');
  } else if (item.kind === 'oil') {
    run.timeLeft += 30; run.lantern = Math.min(2, run.lantern + 0.5);
    say(run, 'Lantern oil: +30s and a wider glow.');
  } else if (item.kind === 'hourglass') {
    run.timeLeft += 20; say(run, 'Hourglass turned: +20 seconds.');
  } else if (item.kind === 'heart') {
    run.hearts = Math.min(5, run.hearts + 1); say(run, 'An ember heart. ' + run.hearts + ' hearts.');
  } else if (item.kind === 'mapInk') {
    revealAround(run, run.player.x, run.player.y, 5);
    say(run, 'Map ink blooms across the parchment.');
  } else if (item.kind === 'magnet') {
    run.magnet = true; say(run, 'Shard magnet humming. Nearby treasures drift to you.');
  } else if (item.kind === 'sunSeed') {
    run.score += 250; say(run, 'A sun seed planted. +250');
  } else if (['boots', 'lantern', 'satchel'].includes(item.kind)) {
    save.upgrades[item.kind] += 1;
    say(run, def.name + '! ' + def.blurb + ' (kept between mazes)');
    emit(run, 'upgrade', item.x, item.y, def.name);
  } else if (def.tool) {
    const capacity = 3 + save.upgrades.satchel;
    if (run.tools.length >= capacity) {
      run.score += 50;
      say(run, 'Satchel full — the ' + def.name + ' becomes +50 score instead.');
    } else {
      run.tools.push(item.kind);
      run.toolIndex = run.tools.length - 1;
      say(run, def.name + ' stowed. ' + def.blurb);
    }
  }
  run.score += 25;
}

export function useTool(run, save) {
  const kind = run.tools[run.toolIndex];
  if (!kind || run.over) { if (!kind) say(run, 'No tool in hand. Find one in a dead end.', 2.5); return; }
  const p = run.player;
  if (kind === 'chalk') {
    run.chalkMarks.add(cellKey(p.x, p.y));
    revealAround(run, p.x, p.y, 2.5);
    say(run, 'Chalk mark left. This junction is on the map for good.');
  } else if (kind === 'compass') {
    run.compassUntil = run.t + 8;
    say(run, 'The compass needle swings toward the lit door…');
  } else if (kind === 'shield') {
    run.shieldUp = true; say(run, 'Bark shield raised.');
  } else if (kind === 'veil') {
    run.veiledUntil = run.t + 10; say(run, 'Veiled. Wardens look straight through Wren.');
  } else if (kind === 'frostBell') {
    for (const w of run.wardens) { w.state = 'frozen'; w.stateT = 6; w.path = []; }
    say(run, 'The frost bell rings — every warden freezes mid-step.');
    emit(run, 'bell', p.x, p.y, 'FROST BELL');
  } else if (kind === 'hammer') {
    const di = p.faceDir ?? 1;
    const ek = edgeKey(p.x, p.y, di);
    const nx = p.x + DIRS[di].dx, ny = p.y + DIRS[di].dy;
    if (nx < 0 || ny < 0 || nx >= run.maze.cols || ny >= run.maze.rows) { say(run, 'That is the outer wall. No.'); return; }
    run.hammered.add(ek);
    revealAround(run, nx, ny, 2);
    say(run, 'CRACK. A shortcut where no door was.');
    emit(run, 'hammer', nx, ny, 'SHORTCUT');
  } else if (kind === 'rune') {
    p.x = run.maze.start.x; p.y = run.maze.start.y; p.px = p.x; p.py = p.y; p.tx = p.x; p.ty = p.y;
    p.moving = false; p.path = [];
    say(run, 'The return rune blinks Wren home. The map stays filled.');
    emit(run, 'rune', p.x, p.y, 'RETURN');
  }
  run.tools.splice(run.toolIndex, 1);
  run.toolIndex = Math.max(0, Math.min(run.toolIndex, run.tools.length - 1));
}

export function cycleTool(run, dir) {
  if (!run.tools.length) return;
  run.toolIndex = (run.toolIndex + dir + run.tools.length) % run.tools.length;
  const kind = run.tools[run.toolIndex];
  say(run, PICKUPS[kind].name + ' in hand. ' + PICKUPS[kind].blurb, 2.5);
}

// ---- wardens --------------------------------------------------------------

function wardenSees(run, w) {
  if (run.t < run.veiledUntil) return false;
  const p = run.player;
  const dist = Math.abs(p.x - w.x) + Math.abs(p.y - w.y);
  const sight = w.kind.sight - (run.dimmed ? 2 : 0);
  if (dist > sight) return false;
  const path = pathTo(run.maze, w.x, w.y, p.x, p.y, blockedEdges(run, true), run.hammered);
  return path && path.length - 1 <= sight + 2;
}

function wardenStepToward(run, w, tx, ty) {
  const path = pathTo(run.maze, w.x, w.y, tx, ty, blockedEdges(run, true), run.hammered);
  if (!path || path.length < 2) return false;
  const [nx, ny] = path[1];
  w.tx = nx; w.ty = ny; w.moving = true;
  w.face = Math.sign(nx - w.x) || w.face;
  return true;
}

function updateWarden(run, save, w, dt) {
  w.stateT -= dt;
  const p = run.player;
  // Perception is a BFS; re-check it five times a second, staggered per warden.
  w.perceiveIn = (w.perceiveIn ?? Math.random() * 0.2) - dt;
  if (w.perceiveIn <= 0) { w.perceiveIn = 0.2; w.seesNow = wardenSees(run, w); }
  const sees = !!w.seesNow;
  if (w.state === 'frozen' || w.state === 'stunned') {
    if (w.stateT <= 0) { w.state = 'search'; w.stateT = 4; }
    return;
  }
  if (w.state === 'sleep') {
    if (w.stateT <= 0) { w.state = 'patrol'; w.napIn = w.kind.napEvery; say(run, w.name + ' wakes and stretches.', 2.5); }
    else if (sees && Math.abs(p.x - w.x) + Math.abs(p.y - w.y) <= 1) { w.state = 'alerted'; w.stateT = 1.2; }
    return;
  }
  w.napIn -= dt;
  if (sees) {
    w.lastSeen = [p.x, p.y];
    if (w.state !== 'chase') {
      if (w.state !== 'alerted') { w.state = 'alerted'; w.stateT = 0.9; emit(run, 'alert', w.x, w.y, w.name + ' ?'); }
      else if (w.stateT <= 0) { w.state = 'chase'; emit(run, 'chase', w.x, w.y, w.name + ' !'); say(run, w.name + ' has your scent — run, or break the line!', 3); }
    }
  } else if (w.state === 'chase') {
    w.state = 'search'; w.stateT = 6;
  } else if (w.state === 'alerted' && w.stateT <= 0) {
    w.state = 'search'; w.stateT = 4;
  }
  if (w.napIn <= 0 && w.state === 'patrol') {
    w.state = 'sleep'; w.stateT = 7; w.path = [];
    say(run, w.name + ' curls up for a nap. Slip past now.', 3);
    return;
  }
  if (w.moving) return;
  if (w.state === 'chase' && w.lastSeen) wardenStepToward(run, w, w.lastSeen[0], w.lastSeen[1]);
  else if (w.state === 'search' && w.lastSeen) {
    if (!wardenStepToward(run, w, w.lastSeen[0], w.lastSeen[1]) || (w.x === w.lastSeen[0] && w.y === w.lastSeen[1])) {
      w.stateT -= dt * 2;
      if (w.stateT <= 0) { w.state = 'patrol'; w.lastSeen = null; }
    }
  } else if (w.state === 'patrol') {
    const [wx, wy] = w.waypoints[w.wpIndex % w.waypoints.length];
    if ((w.x === wx && w.y === wy) || !wardenStepToward(run, w, wx, wy)) w.wpIndex += 1;
  }
}

function moveActor(actor, speed, dt) {
  if (!actor.moving) return true;
  const dx = actor.tx - actor.px, dy = actor.ty - actor.py;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (step >= dist) { actor.px = actor.tx; actor.py = actor.ty; return true; }
  actor.px += (dx / dist) * step;
  actor.py += (dy / dist) * step;
  return false;
}

// ---- the tick ---------------------------------------------------------------

export function tick(run, save, dt, input) {
  if (run.over) return;
  run.t += dt;
  run.timeLeft -= dt * (run.level.world === 3 ? 1.15 : 1);
  if (run.timeLeft <= 0) { run.timeLeft = 0; lose(run, 'The lantern burns out. The maze keeps its door.'); return; }

  const p = run.player;
  p.dash = !!input.dash;
  p.soft = !!input.soft;
  // Held direction beats a queued click-path; a fresh press clears the path.
  if (input.dir !== null && input.dir !== undefined) {
    if (input.dirPressed) p.path = [];
    if (!p.moving) tryStep(run, save, input.dir);
    p.heldDir = input.dir;
  } else if (!p.moving && p.path.length) {
    const [nx, ny] = p.path[0];
    const di = DIRS.findIndex((d) => d.dx === nx - p.x && d.dy === ny - p.y);
    if (di >= 0 && tryStep(run, save, di)) p.path.shift();
    else p.path = [];
  }
  if (p.moving) {
    let speed = 4.6 * (1 + save.upgrades.boots * 0.12);
    if (p.dash) speed *= 1.55;
    if (p.soft) speed *= 0.55;
    if (run.t < run.slowUntil) speed *= 0.5;
    if (moveActor(p, speed, dt)) arrivePlayer(run, save);
  }
  // Dash noise and soft steps change how far wardens notice you.
  for (const w of run.wardens) {
    const speed = w.kind.speed * (w.state === 'chase' ? 1.35 : w.state === 'search' ? 1.1 : 0.8);
    if (w.moving && moveActor(w, speed, dt)) { w.x = w.tx; w.y = w.ty; w.moving = false; }
    updateWarden(run, save, w, dt);
    const touching = Math.hypot(w.px - p.px, w.py - p.py) < 0.55;
    if (touching && w.state !== 'sleep' && w.state !== 'frozen' && w.state !== 'stunned') {
      run.caught += 1;
      save.totals.caught += 1;
      hurt(run, save, w.name + ' caught Wren!', p.x, p.y);
      w.state = 'stunned'; w.stateT = 3; w.moving = false; w.px = w.x; w.py = w.y;
      // Knocked back toward the entrance side: wrong turns cost ground.
      if (!run.over) {
        const back = pathTo(run.maze, p.x, p.y, run.maze.start.x, run.maze.start.y, blockedEdges(run), run.hammered);
        if (back && back.length > 3) {
          const [bx, by] = back[Math.min(3, back.length - 1)];
          p.x = bx; p.y = by; p.px = bx; p.py = by; p.tx = bx; p.ty = by; p.moving = false; p.path = [];
          revealAround(run, bx, by, lanternRadius(run, save));
        }
      }
    }
  }
  run.events = run.events.filter((e) => run.t - e.t < 2.2);
}

export { TOOL_ORDER };
