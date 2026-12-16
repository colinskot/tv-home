// Interface sounds, made on the fly with Web Audio: short, quiet, through a soft room reverb. No sound files.
(function () {
  let ac = null, master = null, verb = null, level = 0.6;

  function audio() {
    if (level <= 0) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC(); master = ac.createGain();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ac.destination);
      verb = ac.createConvolver();
      const len = Math.floor(ac.sampleRate * 1.8), ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4); }
      verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.2; verb.connect(wet); wet.connect(master);
    }
    if (ac.state === 'suspended') ac.resume();
    master.gain.value = 0.55 * level;
    return ac;
  }
  function tone(f, o) {
    const a = audio(); if (!a) return;
    const { type = 'sine', at = 0, dur = 0.25, gain = 0.1, attack = 0.005, glide = 0, rv = 0.5 } = o || {};
    const t = a.currentTime + at, osc = a.createOscillator(), g = a.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t); if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t + dur * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    if (rv) { const s = a.createGain(); s.gain.value = rv; g.connect(s); s.connect(verb); }
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function air(f0, f1, dur, gain) {
    const a = audio(); if (!a) return;
    const t = a.currentTime, n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
    src.buffer = b; bp.type = 'bandpass'; bp.Q.value = 1.1; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t);
  }

  // C-major pentatonic across the nine columns: sweeping a row plays a little scale; lower rows sit lower.
  const P = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
  function play(name, arg) {
    try {
      switch (name) {
        case 'move': { const f = P[arg % 9] * Math.pow(0.75, Math.floor(arg / 9)); tone(f, { type: 'triangle', dur: 0.14, gain: 0.045, rv: 0.35 }); tone(f * 2, { dur: 0.07, gain: 0.01, rv: 0 }); break; }
        case 'nav': tone(698.46, { type: 'triangle', dur: 0.1, gain: 0.035, rv: 0.3 }); break;
        case 'bump': tone(160, { dur: 0.1, gain: 0.07, rv: 0, glide: 120 }); break;
        case 'select': tone(659.25, { dur: 0.55, gain: 0.065 }); tone(987.77, { at: 0.07, dur: 0.75, gain: 0.055 }); tone(1318.51, { at: 0.07, dur: 0.35, gain: 0.012 }); break;
        case 'tap': tone(880, { type: 'triangle', dur: 0.09, gain: 0.04, rv: 0.25 }); break;
        case 'open': air(500, 2400, 0.34, 0.045); tone(392, { at: 0.02, dur: 0.4, gain: 0.045, glide: 523.25 }); break;
        case 'close': air(2200, 450, 0.3, 0.035); tone(523.25, { dur: 0.32, gain: 0.04, glide: 392 }); break;
        case 'on': tone(880, { type: 'triangle', dur: 0.08, gain: 0.045, rv: 0.2 }); tone(1318.51, { at: 0.055, dur: 0.14, gain: 0.045, rv: 0.3 }); break;
        case 'off': tone(1046.5, { type: 'triangle', dur: 0.08, gain: 0.04, rv: 0.2 }); tone(698.46, { at: 0.055, dur: 0.14, gain: 0.04, rv: 0.3 }); break;
        case 'input': air(300, 1500, 0.5, 0.035); [440, 554.37, 659.25].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.7, gain: 0.035 })); break;
        case 'scene': [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.9, gain: 0.03, rv: 0.8 })); break;
        case 'vol': tone(392 * Math.pow(2, arg / 50), { type: 'triangle', dur: 0.08, gain: 0.045, rv: 0.2 }); break;
        case 'error': tone(330, { type: 'triangle', dur: 0.16, gain: 0.04, rv: 0.2 }); tone(262, { at: 0.12, dur: 0.22, gain: 0.04, rv: 0.3 }); break;
        case 'wake': [261.63, 392, 523.25, 659.25].forEach((f, i) => tone(f, { at: i * 0.09, dur: 1.2, gain: 0.025, attack: 0.08, rv: 0.9 })); break;
        case 'sleep': [659.25, 523.25, 392, 261.63].forEach((f, i) => tone(f, { at: i * 0.11, dur: 1.3, gain: 0.022, attack: 0.08, rv: 0.9 })); break;
      }
    } catch (e) { /* sound is never worth breaking the screen over */ }
  }

  window.Sound = { play, setLevel(v) { level = Math.max(0, Math.min(1, v)); }, getLevel() { return level; } };
})();
