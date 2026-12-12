// Everything Wren can pick up, carry and spend — eighteen named things, each of
// which changes the route or the odds, plus the warden roster with its readable
// states and the twelve medals the game awards. Keys gate doors, tools unlock
// shortcuts, and upgrades (boots, lantern, satchel) carry between levels.

export const KEY_KINDS = [
  { id: 'brass',  name: 'Brass Key',  color: '#e8b34b', door: 'Brass Door' },
  { id: 'silver', name: 'Silver Key', color: '#cfd8e3', door: 'Silver Door' },
  { id: 'moon',   name: 'Moon Key',   color: '#9fd8ff', door: 'Moon Door' },
  { id: 'star',   name: 'Star Key',   color: '#ffe066', door: 'Star Door' },
];

// effect is applied by the engine; `tool: true` items are carried and fired with
// Space / Q / E instead of firing on pickup.
export const PICKUPS = {
  brassKey:  { name: 'Brass Key',   glyph: 'K', color: '#e8b34b', blurb: 'Opens a brass door.' },
  silverKey: { name: 'Silver Key',  glyph: 'K', color: '#cfd8e3', blurb: 'Opens a silver door.' },
  moonKey:   { name: 'Moon Key',    glyph: 'K', color: '#9fd8ff', blurb: 'Opens a moon door.' },
  starKey:   { name: 'Star Key',    glyph: 'K', color: '#ffe066', blurb: 'Opens a star door.' },
  shard:     { name: 'Star Shard',  glyph: '✦', color: '#ffe066', blurb: 'The exit door wants these.' },
  oil:       { name: 'Lantern Oil', glyph: '◍', color: '#ffb347', blurb: '+30s of lantern light, wider glow.' },
  hourglass: { name: 'Hourglass',   glyph: '⧗', color: '#5fe3d0', blurb: '+20 seconds on the clock.' },
  heart:     { name: 'Ember Heart', glyph: '♥', color: '#ff6b81', blurb: 'Restores one heart.' },
  boots:     { name: 'Swift Boots', glyph: '»', color: '#a3e635', blurb: 'Permanent: walk 12% faster.' },
  lantern:   { name: 'Bright Wick', glyph: '☀', color: '#ffd98a', blurb: 'Permanent: lantern sees one cell farther.' },
  satchel:   { name: 'Deep Satchel', glyph: '▣', color: '#d8a05a', blurb: 'Permanent: carry one more tool.' },
  chalk:     { name: 'Chalk Stick', glyph: '✎', color: '#f5f5f0', tool: true, blurb: 'Space: chalk-mark this junction on the map.' },
  compass:   { name: 'Exit Compass', glyph: '✧', color: '#5fe3d0', tool: true, blurb: 'Space: needle points to the exit for 8s.' },
  shield:    { name: 'Bark Shield', glyph: '⛨', color: '#c98f4e', tool: true, blurb: 'Space: shrug off the next warden or trap.' },
  veil:      { name: 'Veil Cloak',  glyph: '◐', color: '#b8a6ff', tool: true, blurb: 'Space: wardens ignore you for 10s.' },
  frostBell: { name: 'Frost Bell',  glyph: '♪', color: '#9fd8ff', tool: true, blurb: 'Space: freeze every warden for 6s.' },
  hammer:    { name: 'Wall Hammer', glyph: '⚒', color: '#e8e3d8', tool: true, blurb: 'Space: knock through the wall you face.' },
  rune:      { name: 'Return Rune', glyph: '↩', color: '#ff9ed2', tool: true, blurb: 'Space: blink back to the entrance, map kept.' },
  mapInk:    { name: 'Map Ink',     glyph: '✒', color: '#7dd3fc', blurb: 'Inks a patch of map around you.' },
  magnet:    { name: 'Shard Magnet', glyph: '∪', color: '#f472b6', blurb: 'Pulls nearby shards and oil to you.' },
  sunSeed:   { name: 'Sun Seed',    glyph: '❀', color: '#fbbf24', blurb: '+250 score, planted where you stand.' },
};

export const TOOL_ORDER = ['chalk', 'compass', 'shield', 'veil', 'frostBell', 'hammer', 'rune'];

// The wardens. One named keeper per world; later levels field their kin.
// States are read off the mark over the head and genuinely change the chase.
export const WARDENS = [
  { name: 'Bram',   kin: ['Bram', 'Bramble', 'Briar', 'Burr'],     species: 'bramble bear', color: '#8a5a33', sight: 4, speed: 2.05, napEvery: 26 },
  { name: 'Sluice', kin: ['Sluice', 'Eddy', 'Undertow', 'Fathom'], species: 'eel warden',  color: '#2e8b9a', sight: 5, speed: 2.25, napEvery: 34 },
  { name: 'Vesper', kin: ['Vesper', 'Comet', 'Umbra', 'Lumen'],    species: 'moth warden', color: '#9b7ed9', sight: 6, speed: 2.4,  napEvery: 40 },
  { name: 'Noctua', kin: ['Noctua', 'Strix', 'Athene', 'Bubo'],    species: 'owl warden',  color: '#5b6ee1', sight: 6, speed: 2.55, napEvery: 46 },
];

export const WARDEN_STATES = {
  patrol:  { mark: '·', label: 'patrolling', color: '#a7b8a0' },
  alerted: { mark: '?', label: 'alerted',    color: '#ffd166' },
  chase:   { mark: '!', label: 'CHASING',    color: '#ff5d5d' },
  search:  { mark: '⌕', label: 'searching',  color: '#ffb347' },
  sleep:   { mark: 'Z', label: 'sleeping',   color: '#9fd8ff' },
  frozen:  { mark: '❄', label: 'frozen',     color: '#b8fff2' },
  stunned: { mark: '✶', label: 'stunned',    color: '#ffe066' },
};

export const MEDALS = [
  { id: 'first-door',  name: 'First Door',    blurb: 'Finish any maze.' },
  { id: 'hedge-clear', name: 'Hedge Walker',  blurb: 'Clear the Ember Hedge.' },
  { id: 'tide-clear',  name: 'Tide Reader',   blurb: 'Clear the Tide Cisterns.' },
  { id: 'glass-clear', name: 'Glass Walker',  blurb: 'Clear the Glasshouse.' },
  { id: 'twelfth',     name: 'Twelfth Door',  blurb: 'Light the twelfth door.' },
  { id: 'three-stars', name: 'Perfect Wick',  blurb: 'Earn 3 stars on one maze.' },
  { id: 'ghost-race',  name: 'Ghost Racer',   blurb: 'Beat your own ghost replay.' },
  { id: 'no-touch',    name: 'Untouched',     blurb: 'Finish a warden maze uncaught.' },
  { id: 'keymaster',   name: 'Keymaster',     blurb: 'Open 10 doors in all.' },
  { id: 'cartographer', name: 'Cartographer', blurb: 'Fill 90% of one map.' },
  { id: 'seed-garden', name: 'Seed Gardener', blurb: 'Finish a Seed Garden maze.' },
  { id: 'marathon',    name: 'Long Wick',     blurb: 'Walk 5,000 steps in all.' },
];

export const GUIDE = { name: 'Wren', title: 'lantern-keeper of Lanternwick' };
