// Tiny WebAudio synth: card snaps, hits and a win flourish. No audio files.
let ctx = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  play() { tone(320, 0.16, 'triangle', 0.14, 640); tone(960, 0.1, 'sine', 0.06); },
  hit() { tone(160, 0.18, 'sawtooth', 0.12, 70); },
  spell() { tone(880, 0.28, 'sine', 0.1, 1760); },
  turn() { tone(440, 0.12, 'triangle', 0.09); tone(587, 0.14, 'triangle', 0.09); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.13), i * 140)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 170)); },
};
