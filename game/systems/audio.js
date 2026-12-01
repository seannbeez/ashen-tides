// procedural WebAudio: ambient pad + SFX. Offline, no audio files, no network.
// The context is created on the first user gesture (unlock) so autoplay rules pass.
import { on } from '../core/game-state.js';
export class AudioEngine {
  constructor(getSettings) {
    this._get = getSettings || (() => ({ musicVol: 60, sfxVol: 80 }));
    this._ctx = null;
    this._musicGain = null;
    this._sfxGain = null;
    on('gather', () => this.blip(660, 0.08, 'sine', 0.15));
    on('craft', () => { this.blip(520, 0.1, 'triangle', 0.2); setTimeout(() => this.blip(780, 0.12, 'triangle', 0.2), 90); });
    on('enemy:kill', () => { this.blip(220, 0.15, 'square', 0.2); setTimeout(() => this.blip(330, 0.2, 'square', 0.18), 100); });
    on('achievement', () => { [523, 659, 784].forEach((f, i) => setTimeout(() => this.blip(f, 0.15, 'sine', 0.22), i * 110)); });
    on('damage:taken', () => this.blip(140, 0.2, 'sawtooth', 0.25));
    on('death', () => { [392, 311, 233].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'triangle', 0.22), i * 160)); });
    on('build', () => this.blip(440, 0.1, 'triangle', 0.2));
  }
  unlock() {
    if (this._ctx) {
      if (this._ctx.state === 'suspended') this._ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this._ctx = new AC();
      this._musicGain = this._ctx.createGain();
      this._sfxGain = this._ctx.createGain();
      this._musicGain.connect(this._ctx.destination);
      this._sfxGain.connect(this._ctx.destination);
      this._startPad();
      this.applyVolumes();
    } catch (e) { /* audio unavailable: the game stays silent */ }
  }
  applyVolumes() {
    if (!this._ctx) return;
    const s = this._get();
    this._musicGain.gain.value = (s.musicVol / 100) * 0.4;
    this._sfxGain.gain.value = s.sfxVol / 100;
  }
  _startPad() {
    const ctx = this._ctx;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 420;
    filt.connect(this._musicGain);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(this._musicGain.gain);
    lfo.start();
    for (const [freq, type, vol] of [[110, 'sine', 0.16], [164.8, 'triangle', 0.07], [220, 'sine', 0.05]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = (Math.random() - 0.5) * 6;
      const g = ctx.createGain();
      g.gain.value = vol;
      o.connect(g);
      g.connect(filt);
      o.start();
    }
  }
  blip(freq, dur, type, vol) {
    if (!this._ctx || !this._sfxGain) return;
    try {
      const ctx = this._ctx;
      const o = ctx.createOscillator();
      o.type = type || 'sine';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(this._sfxGain);
      o.start();
      o.stop(ctx.currentTime + dur + 0.02);
    } catch (e) {}
  }
  click() { this.blip(880, 0.05, 'sine', 0.12); }
}
