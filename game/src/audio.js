// Embervale — synthesized sound: every effect is built from oscillators and
// filtered noise at run time, so the game ships no audio files at all. The audio
// context is created lazily on the first user gesture (browsers require that).
let ctx = null;
let master = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.32;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.32;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo, delay = 0) {
  if (muted) return;
  const c = ensureContext();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, vol, type = 'lowpass', delay = 0) {
  if (muted) return;
  const c = ensureContext();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

// --- named effects, one per game event ---
export const sfx = {
  chop() { noiseBurst(0.09, 900, 0.5); tone(140, 0.08, 'triangle', 0.35, 70); },
  chopTreeFall() { noiseBurst(0.5, 500, 0.45); tone(90, 0.45, 'sine', 0.4, 40); },
  mine() { tone(1200, 0.05, 'square', 0.12, 700); noiseBurst(0.05, 2400, 0.3, 'highpass'); },
  pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
  eat() { tone(300, 0.12, 'sine', 0.3, 420); tone(380, 0.1, 'sine', 0.22, 520, 0.09); },
  craft() { tone(520, 0.1, 'triangle', 0.3, 780); tone(780, 0.14, 'triangle', 0.25, 1040, 0.09); },
  build() { noiseBurst(0.18, 700, 0.4); tone(220, 0.16, 'triangle', 0.3, 330); },
  fireIgnite() { noiseBurst(0.4, 1200, 0.35, 'bandpass'); tone(180, 0.3, 'sawtooth', 0.12, 90); },
  swing() { noiseBurst(0.12, 1600, 0.22, 'bandpass'); },
  hit() { tone(180, 0.1, 'square', 0.25, 90); noiseBurst(0.08, 800, 0.3); },
  hurt() { tone(220, 0.22, 'sawtooth', 0.3, 110); },
  roll() { noiseBurst(0.16, 600, 0.25); },
  wolfGrowl() { tone(95, 0.7, 'sawtooth', 0.22, 55); tone(70, 0.7, 'sawtooth', 0.18, 48, 0.08); },
  wolfDie() { tone(320, 0.35, 'sawtooth', 0.25, 60); },
  daySting() { tone(392, 0.18, 'triangle', 0.28); tone(523, 0.18, 'triangle', 0.28, 0, 0.14); tone(659, 0.3, 'triangle', 0.28, 0, 0.28); },
  nightSting() { tone(220, 0.25, 'triangle', 0.25, 196); tone(165, 0.4, 'triangle', 0.25, 147, 0.2); },
  rainStart() { noiseBurst(0.8, 900, 0.12, 'highpass'); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.28, 0, i * 0.16)); },
  lose() { [330, 262, 196, 131].forEach((f, i) => tone(f, 0.35, 'triangle', 0.25, 0, i * 0.18)); },
  click() { tone(700, 0.05, 'sine', 0.2, 900); },
  denied() { tone(160, 0.15, 'square', 0.18, 120); },
};
