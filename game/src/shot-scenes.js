// Screenshot scenes (?shot=cover|select|glass|won). Each one plays the real
// rules forward with an autopilot that pathfinds to keys, shards and the exit
// exactly as a player would, so every frame is a genuine moment of the game —
// the cover is mid-run in the Tide Cisterns with the map half filled, wardens
// readable, keys in hand and the clock running.

import { LEVELS } from './data-levels.js';
import { PHASE, newRun, queuePathTo, tick } from './engine.js';
import { freshSave } from './state.js';

const STEP = 1 / 30;

function autopilotTarget(run) {
  const p = run.player;
  // Nearest reachable key we still need, then shards, then the exit.
  const wanted = [];
  for (const item of run.maze.items) {
    if (item.taken) continue;
    if (item.kind.endsWith('Key')) wanted.push([item.x, item.y]);
  }
  if (run.shardsGot < run.level.shards) {
    for (const item of run.maze.items) if (!item.taken && item.kind === 'shard') wanted.push([item.x, item.y]);
  }
  wanted.push([run.maze.exit.x, run.maze.exit.y]);
  for (const [tx, ty] of wanted) {
    if (tx === p.x && ty === p.y) continue;
    if (queuePathTo(run, tx, ty)) return true;
  }
  return false;
}

function playForward(run, save, seconds, stopAtMapPct = 1) {
  const input = { dir: null, dirPressed: false, dash: true, soft: false };
  for (let t = 0; t < seconds; t += STEP) {
    if (run.over) break;
    if (!run.player.moving && !run.player.path.length) autopilotTarget(run);
    tick(run, save, STEP, input);
    run.events = run.events.filter((e) => run.t - e.t < 2.2);
    if (run.mapPct >= stopAtMapPct && t > 6) break;
  }
  // Settle mid-corridor so Wren and the wardens read as moving, not parked.
  for (let t = 0; t < 0.35; t += STEP) tick(run, save, STEP, input);
}

export function stageShot(name) {
  const save = freshSave();
  save.unlocked = 12;
  save.stars = { 1: 3, 2: 3, 3: 3, 4: 2, 5: 3, 6: 2, 7: 2, 8: 3, 9: 2, 10: 2, 11: 2 };
  save.bestTime = { 1: 48, 2: 63, 3: 81, 4: 88, 5: 99, 6: 108, 7: 121, 8: 136, 9: 149, 10: 164, 11: 178 };
  save.bestSteps = { 1: 64, 2: 88, 3: 112, 4: 118, 5: 141, 6: 152, 7: 170, 8: 196, 9: 218, 10: 244, 11: 271 };
  save.medals = { 'first-door': true, 'hedge-clear': true, 'tide-clear': true, 'glass-clear': true,
    'three-stars': true, 'keymaster': true, 'cartographer': true, 'no-touch': true };
  save.upgrades = { boots: 1, lantern: 1, satchel: 1 };
  save.totals = { steps: 6842, doors: 24, finishes: 11, caught: 6, shards: 21 };

  if (name === 'select') {
    const run = newRun(LEVELS[5], LEVELS[5].seed, save);
    playForward(run, save, 40, 0.45);
    return { run, save, phase: PHASE.SELECT };
  }
  if (name === 'glass') {
    // The Glasshouse at full stretch: three moths, tools in the satchel.
    const run = newRun(LEVELS[8], LEVELS[8].seed, save);
    run.hearts = 5; playForward(run, save, 120, 0.72);
    return { run, save, phase: PHASE.PLAY };
  }
  if (name === 'won') {
    const run = newRun(LEVELS[2], LEVELS[2].seed, save);
    run.hearts = 5; playForward(run, save, 240);
    return { run, save, phase: run.won ? PHASE.WON : PHASE.PLAY };
  }
  // Cover: maze 12, the Twelfth Door, deep in the run — most doors already
  // open, the star key in hand, four owls in four moods, the map well filled
  // and the shard hunt still priced against the lantern clock.
  const run = newRun(LEVELS[11], LEVELS[11].seed, save);
  run.hearts = 5; playForward(run, save, 120, 0.64);
  return { run, save, phase: PHASE.PLAY };
}
