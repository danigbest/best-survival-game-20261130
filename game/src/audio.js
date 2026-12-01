// Small synthesised sounds, made with the Web Audio API and no audio files:
// a thunk for the axe, a blip for a pickup, a low growl for the wolves,
// a crackle for the fire. Everything is guarded: no gesture yet, no sound.
let audioCtx = null;
let fireNoise = null;

export function ensureAudio() {
  try {
    if (audioCtx === null) {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return false;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return true;
  } catch {
    return false;
  }
}

function tone(freq, dur, type, gainValue, slideTo) {
  if (!ensureAudio()) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
    gain.gain.setValueAtTime(gainValue, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Sound is garnish; a silent game is still a game.
  }
}

export function playSound(name) {
  if (name === 'chop') tone(140, 0.09, 'triangle', 0.25, 70);
  else if (name === 'pickup') tone(660, 0.12, 'sine', 0.18, 990);
  else if (name === 'hit-wolf') tone(220, 0.12, 'sawtooth', 0.2, 110);
  else if (name === 'slay') {
    tone(330, 0.18, 'sawtooth', 0.2, 90);
    tone(520, 0.22, 'sine', 0.14, 780);
  } else if (name === 'craft') {
    tone(440, 0.1, 'sine', 0.16, 660);
    tone(660, 0.14, 'sine', 0.14, 880);
  } else if (name === 'hurt') tone(180, 0.2, 'sawtooth', 0.25, 60);
  else if (name === 'howl') tone(320, 0.9, 'sine', 0.1, 520);
  else if (name === 'win') {
    tone(523, 0.25, 'sine', 0.18);
    tone(659, 0.25, 'sine', 0.18);
    tone(784, 0.5, 'sine', 0.18);
  }
}

export function setFireCrackle(on) {
  if (!on) {
    if (fireNoise !== null) {
      try {
        fireNoise.stop();
      } catch {
        // Already stopped.
      }
      fireNoise = null;
    }
    return;
  }
  if (!ensureAudio() || fireNoise !== null) return;
  try {
    const length = audioCtx.sampleRate * 1.2;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.06;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    src.connect(filter);
    filter.connect(audioCtx.destination);
    src.start();
    fireNoise = src;
  } catch {
    fireNoise = null;
  }
}
