// The twelve named mazes of Lanternwick, in four themed worlds, plus the endless
// seed garden. Each level is a recipe: size, seed, fog, wardens, doors, traps and
// the par time / par steps that earn its three stars. Difficulty rises for a
// reason each time — a new system is taught, then combined with the old ones.

export const WORLDS = [
  {
    id: 'hedge', name: 'The Ember Hedge', keeper: 'Bram the Bramble Warden',
    blurb: 'Warm hedges, thorn traps, and a bear who naps on duty.',
    palette: { floorA: '#3a5c3a', floorB: '#335233', wall: '#1d3d22', wallTop: '#57a047', accent: '#ffb347', glow: '#ffd98a', fog: '#0d1a10', panel: '#16241a' },
  },
  {
    id: 'tide', name: 'The Tide Cisterns', keeper: 'Sluice the Eel Warden',
    blurb: 'Flooded vaults where the fog rolls in and gates breathe with the tide.',
    palette: { floorA: '#275066', floorB: '#214558', wall: '#14303f', wallTop: '#3d8b9c', accent: '#5fe3d0', glow: '#b8fff2', fog: '#08161f', panel: '#10222e' },
  },
  {
    id: 'glass', name: 'The Glasshouse', keeper: 'Vesper the Moth Warden',
    blurb: 'Moonlit glass, hungry moths, and doors that want two keys at once.',
    palette: { floorA: '#4a3d63', floorB: '#413556', wall: '#2e2347', wallTop: '#8a6bc4', accent: '#ff9ed2', glow: '#ffd6ee', fog: '#150f24', panel: '#1e1730' },
  },
  {
    id: 'star', name: 'The Star Vault', keeper: 'Noctua the Owl Warden',
    blurb: 'The last vaults under the hill: thin air, thick dark, every trick at once.',
    palette: { floorA: '#3d4780', floorB: '#343e70', wall: '#1e2450', wallTop: '#7c8ce0', accent: '#ffe066', glow: '#fff3b0', fog: '#090b18', panel: '#141830' },
  },
];

// fog: 0 = whole maze lit, 1 = lantern radius only. braid: fraction of dead ends
// opened into loops. gates: timed portcullises. shards: star shards the exit wants.
export const LEVELS = [
  { id: 1,  world: 0, name: 'First Wick',        cols: 13, rows: 9,  seed: 1101, time: 150, parTime: 55,  parSteps: 70,  fog: 0.25, braid: 0.35, doors: 0, wardens: 0, traps: 0, gates: 0, shards: 0, pickups: 5,
    teach: 'Walk with WASD / arrows, or click a corridor and Wren will path there. Reach the lit door.' },
  { id: 2,  world: 0, name: 'Brass Key Lane',    cols: 15, rows: 10, seed: 1102, time: 170, parTime: 70,  parSteps: 95,  fog: 0.35, braid: 0.30, doors: 1, wardens: 0, traps: 2, gates: 0, shards: 0, pickups: 6,
    teach: 'A brass door bars the way out. Its key is never behind it — search the side lanes.' },
  { id: 3,  world: 0, name: 'Bram Wakes Up',     cols: 17, rows: 11, seed: 1103, time: 190, parTime: 85,  parSteps: 120, fog: 0.45, braid: 0.30, doors: 1, wardens: 1, traps: 3, gates: 0, shards: 1, pickups: 7,
    teach: 'Bram patrols, sleeps, then chases what he sees. Read the mark over his head: Z, ?, !' },
  { id: 4,  world: 1, name: 'Low Water',         cols: 17, rows: 11, seed: 2201, time: 190, parTime: 90,  parSteps: 125, fog: 0.60, braid: 0.28, doors: 1, wardens: 1, traps: 3, gates: 1, shards: 1, pickups: 7,
    teach: 'The fog closes in; your map fills only where you have walked. Chalk and map-ink help.' },
  { id: 5,  world: 1, name: 'The Breathing Gate', cols: 19, rows: 12, seed: 2202, time: 210, parTime: 105, parSteps: 150, fog: 0.65, braid: 0.28, doors: 2, wardens: 1, traps: 4, gates: 2, shards: 1, pickups: 8,
    teach: 'Portcullises rise and fall on the tide. A shut gate is a wall; time your crossing.' },
  { id: 6,  world: 1, name: 'Sluice’s Round',    cols: 19, rows: 13, seed: 2203, time: 220, parTime: 115, parSteps: 165, fog: 0.70, braid: 0.25, doors: 2, wardens: 2, traps: 5, gates: 2, shards: 2, pickups: 8,
    teach: 'Two wardens, two keys, two shards. The frost bell (Space) freezes every warden nearby.' },
  { id: 7,  world: 2, name: 'Moonflower Rows',   cols: 21, rows: 13, seed: 3301, time: 240, parTime: 125, parSteps: 185, fog: 0.70, braid: 0.25, doors: 2, wardens: 2, traps: 5, gates: 2, shards: 2, pickups: 9,
    teach: 'Vesper is drawn to your lantern. Dim it with F to slip past — but the fog thickens.' },
  { id: 8,  world: 2, name: 'Two Keys, One Door', cols: 21, rows: 14, seed: 3302, time: 255, parTime: 140, parSteps: 205, fog: 0.75, braid: 0.22, doors: 3, wardens: 2, traps: 6, gates: 3, shards: 2, pickups: 9,
    teach: 'Brass, silver, moon: three doors in a row, each key in the lanes before it.' },
  { id: 9,  world: 2, name: 'The Moth Parliament', cols: 23, rows: 14, seed: 3303, time: 270, parTime: 155, parSteps: 230, fog: 0.80, braid: 0.22, doors: 3, wardens: 3, traps: 7, gates: 3, shards: 3, pickups: 10,
    teach: 'Three moths share the rows. A veil cloak makes you uninteresting for a while.' },
  { id: 10, world: 3, name: 'Thin Air',          cols: 23, rows: 15, seed: 4401, time: 285, parTime: 170, parSteps: 255, fog: 0.85, braid: 0.20, doors: 3, wardens: 3, traps: 8, gates: 3, shards: 3, pickups: 10,
    teach: 'The lantern burns faster up here. Oil and hourglasses are worth the detour.' },
  { id: 11, world: 3, name: 'Noctua’s Library',  cols: 25, rows: 15, seed: 4402, time: 300, parTime: 185, parSteps: 285, fog: 0.90, braid: 0.18, doors: 3, wardens: 3, traps: 9, gates: 4, shards: 3, pickups: 11,
    teach: 'Noctua hears your steps. Walk soft (hold C) near her, or dash and accept the chase.' },
  { id: 12, world: 3, name: 'The Twelfth Door',  cols: 27, rows: 16, seed: 4403, time: 330, parTime: 210, parSteps: 330, fog: 0.95, braid: 0.18, doors: 4, wardens: 4, traps: 10, gates: 4, shards: 4, pickups: 12,
    teach: 'Every warden, every door, one lit way out. Light the twelfth door, Wren.' },
];

export const ENDLESS = {
  id: 0, world: 3, name: 'The Seed Garden', teach: 'Endless: every seed grows a new maze. Same seed, same maze — race your ghost.',
  cols: 23, rows: 15, time: 300, parTime: 180, parSteps: 280, fog: 0.8, braid: 0.22,
  doors: 3, wardens: 3, traps: 7, gates: 3, shards: 3, pickups: 10,
};

export function levelById(id) {
  return id === 0 ? ENDLESS : LEVELS.find((l) => l.id === id) || LEVELS[0];
}
