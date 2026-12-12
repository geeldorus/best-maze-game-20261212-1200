// WebAudio synthesis only — no audio files. A soft plucked-lute loop under the
// maze, footsteps, pickups, doors, warden alerts and the win/lose stings.
// Everything starts on the first user gesture, as browsers require.

let ctx = null;
let master = null;
let musicTimer = null;
let muted = false;

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startMusic();
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, vol, filterFreq, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = filterFreq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

function startMusic() {
  let step = 0;
  const play = () => {
    if (!ctx) return;
    const note = SCALE[MELODY[step % MELODY.length]];
    tone(note, 0.55, 'triangle', 0.055);
    if (step % 4 === 0) tone(note / 2, 1.4, 'sine', 0.05);
    if (step % 8 === 6) tone(note * 1.5, 0.4, 'sine', 0.03);
    step += 1;
    musicTimer = setTimeout(play, 430);
  };
  play();
}

export const sfx = {
  step(soft) { noise(0.05, soft ? 0.015 : 0.035, 700); },
  bump() { tone(110, 0.09, 'square', 0.05, 80); },
  pickup() { tone(880, 0.14, 'sine', 0.14); tone(1318, 0.2, 'sine', 0.1, null, 0.07); },
  key() { tone(1174, 0.16, 'triangle', 0.16); tone(1568, 0.26, 'triangle', 0.14, null, 0.09); },
  door() { noise(0.4, 0.12, 400); tone(196, 0.45, 'sawtooth', 0.05, 147); tone(784, 0.3, 'sine', 0.1, null, 0.25); },
  shard() { tone(1568, 0.3, 'sine', 0.14); tone(2093, 0.42, 'sine', 0.1, null, 0.1); },
  alert() { tone(659, 0.16, 'square', 0.06); tone(659, 0.16, 'square', 0.06, null, 0.18); },
  chase() { tone(466, 0.3, 'sawtooth', 0.09, 698); },
  hurt() { tone(220, 0.32, 'sawtooth', 0.14, 110); noise(0.2, 0.1, 900); },
  shield() { tone(523, 0.2, 'triangle', 0.14, 392); },
  bell() { tone(2093, 0.9, 'sine', 0.12); tone(2637, 0.7, 'sine', 0.07, null, 0.05); },
  hammer() { noise(0.25, 0.22, 500); tone(98, 0.3, 'square', 0.12, 65); },
  tool() { tone(740, 0.15, 'triangle', 0.11, 988); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'triangle', 0.15, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.13, null, i * 0.2)); },
  click() { tone(660, 0.07, 'sine', 0.08); },
};
