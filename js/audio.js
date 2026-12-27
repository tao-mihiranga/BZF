// ---------------------------------------------------------------------------
// AudioEngine: every sound is synthesized with WebAudio — no asset files.
// ---------------------------------------------------------------------------
import { clamp, rand } from './utils.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.sfxBus = null;
    this.crowdGain = null;
    this.crowdBase = 0.014;
    this.crowdLevel = 0;
    this.bgmOn = false;
    this._bgmNext = 0;
    this._bgmStep = 0;
    this._stepDur = 60 / 96 / 2; // 8th notes @96bpm
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 1;
    this.sfxBus.connect(this.master);

    // shared noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // crowd loop
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = 0.6;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0;
    src.connect(bp); bp.connect(this.crowdGain); this.crowdGain.connect(this.master);
    src.start();
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  _tone({ f0 = 440, f1 = null, dur = 0.1, type = 'sine', g = 0.3, delay = 0, curve = 'exp' }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const gn = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 != null) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      else o.frequency.linearRampToValueAtTime(Math.max(20, f1), t + dur);
    }
    gn.gain.setValueAtTime(g, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(this.sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise({ dur = 0.1, type = 'lowpass', f0 = 800, f1 = null, g = 0.3, Q = 1, delay = 0 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.playbackRate.value = rand(0.9, 1.1);
    const fl = this.ctx.createBiquadFilter();
    fl.type = type; fl.Q.value = Q;
    fl.frequency.setValueAtTime(f0, t);
    if (f1 != null) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const gn = this.ctx.createGain();
    gn.gain.setValueAtTime(g, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(gn); gn.connect(this.sfxBus);
    s.start(t); s.stop(t + dur + 0.02);
  }

  // ------------------------------------------------------------------ SFX
  punch() {
    this._noise({ dur: 0.08, f0: 1400, f1: 300, g: 0.5 });
    this._tone({ f0: 170, f1: 65, dur: 0.09, type: 'triangle', g: 0.55 });
  }
  kick() {
    this._tone({ f0: 130, f1: 42, dur: 0.16, type: 'sine', g: 0.95 });
    this._noise({ dur: 0.07, f0: 900, f1: 200, g: 0.45 });
  }
  whoosh() {
    this._noise({ dur: 0.16, type: 'bandpass', f0: 350, f1: 1600, g: 0.22, Q: 1.4 });
  }
  block() {
    this._tone({ f0: 260, f1: 170, dur: 0.05, type: 'square', g: 0.18 });
    this._noise({ dur: 0.05, type: 'highpass', f0: 2600, g: 0.16 });
  }
  jump() { this._noise({ dur: 0.12, type: 'bandpass', f0: 500, f1: 1400, g: 0.1, Q: 1.2 }); }
  land() { this._tone({ f0: 120, f1: 55, dur: 0.08, type: 'sine', g: 0.3 }); this._noise({ dur: 0.05, f0: 500, g: 0.15 }); }
  step() { this._noise({ dur: 0.04, f0: 400, g: 0.05 }); }
  bell(n = 1) {
    for (let i = 0; i < n; i++) {
      const dl = i * 0.55;
      this._tone({ f0: 740, dur: 1.3, type: 'sine', g: 0.3, delay: dl });
      this._tone({ f0: 1108, dur: 1.0, type: 'sine', g: 0.16, delay: dl });
      this._tone({ f0: 1480, dur: 0.6, type: 'sine', g: 0.07, delay: dl });
    }
  }
  count() { this._tone({ f0: 620, dur: 0.07, type: 'square', g: 0.22 }); this._tone({ f0: 930, dur: 0.05, type: 'sine', g: 0.12 }); }
  ko() {
    this._tone({ f0: 100, f1: 28, dur: 0.8, type: 'sine', g: 1.0 });
    this._noise({ dur: 0.5, f0: 500, f1: 90, g: 0.6 });
    this._tone({ f0: 60, f1: 24, dur: 1.2, type: 'triangle', g: 0.5, delay: 0.1 });
  }
  special() {
    this._tone({ f0: 180, f1: 980, dur: 0.32, type: 'sawtooth', g: 0.16, curve: 'exp' });
    this._noise({ dur: 0.34, type: 'bandpass', f0: 400, f1: 2400, g: 0.2, Q: 2 });
  }
  uiTap() { this._tone({ f0: 880, f1: 660, dur: 0.06, type: 'sine', g: 0.15 }); }
  select() { this._tone({ f0: 520, f1: 780, dur: 0.09, type: 'triangle', g: 0.2 }); this._tone({ f0: 1040, dur: 0.1, type: 'sine', g: 0.1, delay: 0.06 }); }
  crowdSwell(v = 1) {
    this.crowdLevel = Math.min(1.2, this.crowdLevel + v);
  }

  // ------------------------------------------------------------------ BGM
  startBGM() {
    if (!this.ctx || this.bgmOn) return;
    this.bgmOn = true;
    this._bgmNext = this.ctx.currentTime + 0.1;
    this._bgmStep = 0;
  }
  stopBGM() { this.bgmOn = false; }

  _drum(t, kind) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.connect(g); g.connect(this.sfxBus);
    if (kind === 'kick') {
      o.type = 'sine';
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.11);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.start(t); o.stop(t + 0.16);
    } else if (kind === 'snare') {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.16, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      s.connect(f); f.connect(ng); ng.connect(this.sfxBus);
      s.start(t); s.stop(t + 0.1);
    } else { // hat
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 7000;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.05, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      s.connect(f); f.connect(ng); ng.connect(this.sfxBus);
      s.start(t); s.stop(t + 0.04);
    }
  }

  _bass(t, freq, dur) {
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(180, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.085, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _scheduleStep(step, t) {
    const bar8 = step % 8;
    if (bar8 === 0 || bar8 === 4) this._drum(t, 'kick');
    if (bar8 === 2 || bar8 === 6) this._drum(t, 'snare');
    this._drum(t, 'hat');
    const bassLine = [55, 55, 65.41, 55, 49, 49, 58.27, 65.41];
    if (bar8 % 2 === 0) this._bass(t, bassLine[bar8], this._stepDur * 1.8);
  }

  update(dt) {
    if (!this.ctx) return;
    // crowd decay
    this.crowdLevel = Math.max(0, this.crowdLevel - dt * 0.35);
    const target = this.muted ? 0 : this.crowdBase + this.crowdLevel * 0.16;
    if (this.crowdGain) this.crowdGain.gain.value += (target - this.crowdGain.gain.value) * Math.min(1, dt * 6);
    // bgm scheduler
    if (this.bgmOn && this.ctx.state === 'running') {
      const ahead = this.ctx.currentTime + 0.18;
      while (this._bgmNext < ahead) {
        this._scheduleStep(this._bgmStep, this._bgmNext);
        this._bgmStep++;
        this._bgmNext += this._stepDur;
      }
    }
  }
}

export const AUDIO = new AudioEngine();
