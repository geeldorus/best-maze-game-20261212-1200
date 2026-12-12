// Saved progress: stars, best times and steps per maze, the ghost replay of
// your best run, medals, lifetime totals and the upgrades Wren keeps between
// levels. Stored in localStorage; a fresh browser simply starts a new keeper.

const SAVE_KEY = 'lanternwick-save-v1';

export function freshSave() {
  return {
    unlocked: 1,            // highest level id open on the select screen
    stars: {},              // levelId -> 0..3
    bestTime: {},           // levelId -> seconds
    bestSteps: {},          // levelId -> steps
    bestScore: {},          // levelId -> score
    ghosts: {},             // levelId/seed -> [[t, x, y], ...] best-run replay
    medals: {},             // medalId -> true
    upgrades: { boots: 0, lantern: 0, satchel: 0 },
    totals: { steps: 0, doors: 0, finishes: 0, caught: 0, shards: 0 },
    endlessBest: null,      // { seed, time, steps }
    muted: false,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw);
    return { ...freshSave(), ...parsed, upgrades: { ...freshSave().upgrades, ...(parsed.upgrades || {}) },
             totals: { ...freshSave().totals, ...(parsed.totals || {}) } };
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: play on */ }
}

export function awardMedal(save, id, banner) {
  if (save.medals[id]) return false;
  save.medals[id] = true;
  if (banner) banner.push(id);
  return true;
}

export function totalStars(save) {
  return Object.values(save.stars).reduce((a, b) => a + b, 0);
}

export function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
