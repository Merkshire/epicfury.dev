// Sound: one short preview per world, faded from one to the next, plus effects made on the spot.
import { damp } from './engine.js';

//            home        ok ok   iceman    king kong   tv off   music        store        live
const SONG = ['hv', 'okok', 'iceman', 'kingkong', 'tvoff', 'supernova', 'supernova', 'omg'];
const TONE = [900, 18000, 18000, 18000, 18000, 18000, 1400, 18000], LEVEL = [.34, .8, .8, .85, .8, .8, .42, .8], MUSIC = document.documentElement.dataset.songs !== 'off', AIR = MUSIC ? ['rain', null, 'crowd', 'wind', null, null, null, 'crowd'] : ['rain', 'crowd', 'crowd', 'wind', 'rain', 'wind', 'wind', 'crowd'];

const HAS = new Set(['okok', 'iceman', 'kingkong', 'tvoff', 'supernova', 'omg', 'overdose', 'titanic', 'forgive']);

export class Sound {
  constructor() { this.on = false; this.world = 0; this.pickKey = null; this.level = 0; this.peak = .06; this.buffers = {}; this.playing = null; }
  async toggle(world) {
    this.world = world; if (this.on) { this.on = false; this.master.gain.setTargetAtTime(0, this.c.currentTime, .12); setTimeout(() => { if (!this.on) this.c.suspend(); }, 700); return false; }
    if (!this.c) this.build(); this.on = true; await this.c.resume(); this.master.gain.setTargetAtTime(.9, this.c.currentTime, .25); this.scene(world); return true;
  }
  build() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 8; lim.release.value = .2;
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(lim).connect(c.destination); this.music = c.createGain(); this.an = c.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = .5; this.bins = new Uint8Array(256); this.music.connect(this.an); this.music.connect(this.master); this.sfx = c.createGain(); this.sfx.gain.value = .9; this.sfx.connect(this.master);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A small room for the effects, so they sit in the scene.
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2); } this.room = c.createConvolver(); this.room.buffer = ir; const wet = c.createGain(); wet.gain.value = .35; this.sfx.connect(this.room).connect(wet).connect(this.master);
    this.air = {}; for (const [k, type, f, q, g] of [['rain', 'highpass', 1700, .3, .055], ['wind', 'bandpass', 320, .8, .16], ['crowd', 'bandpass', 760, .7, .07]]) { const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.playbackRate.value = k === 'crowd' ? .7 : 1; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const o = c.createGain(); o.gain.value = 0; s.connect(b).connect(o).connect(this.master); s.start(); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = k === 'rain' ? .07 : .16; lg.gain.value = f * .35; l.connect(lg).connect(b.frequency); l.start(); this.air[k] = { o, g }; }
  }
  load(k) { return this.buffers[k] ||= fetch(`a/${k}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((y, n) => this.c.decodeAudioData(b, y, n))).catch(() => null); }
  scene(i) { if (i !== 5) this.pickKey = null; this.world = i; if (this.on) this.song(); }
  pick(k) { this.pickKey = HAS.has(k) ? k : k === 'colors' ? 'forgive' : null; if (this.on) this.song(); }
  async song() {
    const i = this.world, k = this.pickKey || SONG[i], t = this.c.currentTime; for (const a in this.air) this.air[a].o.gain.setTargetAtTime(a === AIR[i] ? this.air[a].g : 0, t, .7);
    if (!k || !MUSIC) return; if (this.playing?.k === k) { if (!this.playing.f) return; this.playing.f.frequency.setTargetAtTime(TONE[i], t, .5); this.playing.g.gain.setTargetAtTime(LEVEL[i], t, .5); return; }
    const old = this.playing, me = this.playing = { k }; if (old?.g) { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, .28); old.s.stop(t + 2); }
    const b = await this.load(k); if (!b || this.playing !== me) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = TONE[this.world]; f.Q.value = .5; g.gain.value = 0; s.connect(f).connect(g).connect(this.music); s.start(); g.gain.setTargetAtTime(LEVEL[this.world], c.currentTime, .35); Object.assign(me, { s, g, f });
    const next = SONG[Math.min(7, i + 1)]; this.load(next);
  }
  // 0 to 1, jumping on each kick drum.
  beat(dt) {
    let v = 0; if (this.on && this.c.state === 'running') { this.an.getByteFrequencyData(this.bins); let e = 0; for (let i = 1; i < 5; i++) e += this.bins[i]; e /= 4 * 255; this.avg = damp(this.avg || e, e, 1.6, dt); const over = Math.max(0, e - this.avg * 1.03); this.peak = Math.max(.03, damp(this.peak, 0, .25, dt), over); v = e < .04 ? 0 : over / this.peak; }
    this.level = v > this.level ? v : damp(this.level, 0, 7, dt); return this.level;
  }
  pause(hide) { if (!this.c || !this.on) return; hide ? this.c.suspend() : this.c.resume(); }

  hiss(t, len, { type = 'bandpass', from = 1000, to = from, q = 1, gain = .5, attack = .005 } = {}) { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(this.sfx); s.start(t, Math.random() * 2); s.stop(t + len + .05); }
  tone(t, len, { type = 'sine', from = 200, to = from, gain = .4, attack = .004 } = {}) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + len + .05); }
  fx(name) {
    if (!this.on) return; const t = this.c.currentTime + .005, H = (d, l, o) => this.hiss(t + d, l, o), O = (d, l, o) => this.tone(t + d, l, o);
    ({
      thunder: () => { H(0, .16, { type: 'highpass', from: 2600, to: 700, gain: .5 }); H(.04, 2.6, { type: 'lowpass', from: 420, to: 60, gain: 1.1, q: .4 }); H(.5, 2.4, { type: 'lowpass', from: 170, to: 50, gain: .8, attack: .25 }); O(.03, 1.6, { from: 70, to: 28, gain: .6 }); },
      flash: () => { for (let i = 0; i < 14; i++) { const d = i ? Math.random() * .7 : 0; H(d, .035, { from: 3400, q: 1.4, gain: .5 }); H(d + .05, .03, { from: 2200, q: 1.4, gain: .35 }); } O(.05, .9, { from: 3800, to: 7600, gain: .02, attack: .2 }); },
      kick: () => { O(0, .22, { from: 190, to: 48, gain: .9 }); H(0, .05, { from: 1800, gain: .5 }); H(.05, .7, { from: 900, to: 300, gain: .08, attack: .1 }); },
      good: () => { [523, 659, 784, 1046].forEach((f, i) => O(i * .07, .5, { type: 'triangle', from: f, gain: .16 })); H(0, 2.6, { from: 900, to: 700, q: .6, gain: .5, attack: .35 }); },
      cheer: () => { H(0, 3.6, { from: 800, to: 1100, q: .5, gain: .7, attack: .5 }); H(.1, 2.6, { from: 2100, to: 1500, q: .8, gain: .25, attack: .6 }); O(0, .5, { from: 90, to: 36, gain: .7 }); H(0, .4, { type: 'highpass', from: 3000, gain: .3 }); },
      roar: () => { const c = this.c, g = c.createGain(), f = c.createBiquadFilter(), ws = c.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 5); } ws.curve = cv; f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(950, t + .5); f.frequency.linearRampToValueAtTime(240, t + 1.9); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.6, t + .22); g.gain.setValueAtTime(.6, t + 1.1); g.gain.exponentialRampToValueAtTime(.001, t + 2.1); for (const [a, b] of [[62, 48], [66.5, 50], [93, 70]]) { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(a * 1.35, t + .45); o.frequency.linearRampToValueAtTime(b, t + 2); l.frequency.value = 23 + Math.random() * 8; lg.gain.value = 16; l.connect(lg).connect(o.frequency); o.connect(ws); o.start(t); l.start(t); o.stop(t + 2.2); l.stop(t + 2.2); } ws.connect(f).connect(g).connect(this.sfx); H(.05, 1.9, { from: 420, to: 260, q: .8, gain: .55, attack: .25 }); [1.0, 1.18, 1.36, 1.54, 1.72].forEach(d => O(d, .2, { from: 110, to: 42, gain: .65 })); },
      click: () => { H(0, .025, { from: 2400, q: 2, gain: .8 }); O(.01, .07, { type: 'square', from: 320, to: 120, gain: .08 }); O(.02, .5, { from: 9800, to: 2600, gain: .035 }); H(.02, .25, { from: 5200, to: 900, q: 2, gain: .12 }); },
      whoosh: () => { H(0, .5, { from: 380, to: 2600, q: 1.3, gain: .5, attack: .16 }); },
      boom: () => { O(0, 1.8, { from: 120, to: 24, gain: 1 }); H(0, 2.4, { type: 'lowpass', from: 2400, to: 80, gain: .8 }); H(.1, 1.6, { type: 'highpass', from: 5000, to: 2500, gain: .07, attack: .3 }); },
      shine: () => { [1568, 1976, 2349, 2960, 3520].forEach((f, i) => O(i * .055, 1.1, { from: f, gain: .07 })); },
    })[name]?.();
  }
}
