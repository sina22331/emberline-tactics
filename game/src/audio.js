// Emberline — procedural WebAudio: soft UI ticks, bow and blade, fire and
// healing chimes, and a low lantern-lit pad underneath. No audio files.
// Everything starts on the first user gesture; M or the speaker button mutes.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function audioInit() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startPad();
  } catch (e) { ctx = null; }
}

export function audioMuted() { return muted; }
export function audioToggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = "sine", vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur, vol = 0.15, filterFreq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

function startPad() {
  if (!ctx || padNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  gain.connect(master);
  const oscs = [110, 164.8, 220].map((f) => {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    o.connect(gain);
    o.start();
    return o;
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain).connect(gain.gain);
  lfo.start();
  padNodes = { oscs, gain };
}

export const sfx = {
  click() { tone(660, 0.06, "triangle", 0.08); },
  select() { tone(523, 0.09, "triangle", 0.1); tone(784, 0.12, "triangle", 0.08, null, 0.05); },
  step() { noise(0.05, 0.05, 500); },
  bow() { noise(0.16, 0.14, 2400); tone(880, 0.14, "sine", 0.05, 440); },
  blade() { noise(0.12, 0.16, 3200); },
  hit() { tone(160, 0.16, "square", 0.12, 70); noise(0.1, 0.12, 900); },
  crit() { tone(220, 0.2, "square", 0.14, 60); tone(1320, 0.18, "triangle", 0.1, null, 0.03); },
  miss() { noise(0.2, 0.08, 1800); },
  fire() { noise(0.45, 0.2, 700); tone(90, 0.4, "sawtooth", 0.06, 50); },
  oil() { tone(300, 0.2, "sine", 0.1, 140); noise(0.15, 0.06, 600); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, "sine", 0.09, null, i * 0.09)); },
  bless() { [392, 587].forEach((f, i) => tone(f, 0.35, "triangle", 0.09, null, i * 0.1)); },
  shove() { noise(0.18, 0.18, 400); tone(110, 0.18, "square", 0.1, 60); },
  death() { tone(330, 0.5, "triangle", 0.12, 55); noise(0.4, 0.08, 500); },
  levelUp() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, "triangle", 0.11, null, i * 0.1)); },
  victory() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.55, "triangle", 0.12, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, "triangle", 0.11, null, i * 0.18)); },
  turn() { tone(440, 0.14, "triangle", 0.09); tone(587, 0.18, "triangle", 0.09, null, 0.09); },
};
