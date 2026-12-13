// audio.js — every sound is synthesized with WebAudio: no files, no network.
// A soft lake bed (filtered noise swells), cast whoosh, splash, the bite bell,
// reel clicks under tension, and a little pentatonic chime when a fish lands.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientOn = false;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startLakeBed();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  noiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  startLakeBed() {
    if (this.ambientOn || !this.ctx) return;
    this.ambientOn = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(4);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
  }

  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  splash(big) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.5);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(big ? 700 : 1100, t0);
    filter.frequency.exponentialRampToValueAtTime(300, t0 + 0.35);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(big ? 0.4 : 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (big ? 0.55 : 0.35));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  castWhoosh() {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.6);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.5;
    filter.frequency.setValueAtTime(500, t0);
    filter.frequency.exponentialRampToValueAtTime(2400, t0 + 0.28);
    filter.frequency.exponentialRampToValueAtTime(700, t0 + 0.55);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  nibble() { this.tone(880, 0.09, 'sine', 0.05, 660); }
  biteBell() {
    this.tone(1568, 0.35, 'sine', 0.22);
    this.tone(2093, 0.3, 'sine', 0.14, null, 0.07);
  }
  hookSet(perfect) {
    this.tone(perfect ? 1175 : 784, 0.18, 'triangle', 0.2, perfect ? 1568 : 988);
    this.splash(false);
  }
  reelClick(tension) { this.tone(1800 + tension * 14, 0.03, 'square', 0.028); }
  lineStrain() { this.tone(196, 0.16, 'sawtooth', 0.05, 147); }
  snap() {
    this.tone(1400, 0.12, 'sawtooth', 0.16, 180);
    this.splash(true);
  }
  escape() { this.tone(523, 0.4, 'sine', 0.12, 262); }
  coin() {
    this.tone(1319, 0.12, 'sine', 0.12);
    this.tone(1760, 0.22, 'sine', 0.12, null, 0.08);
  }
  buy() {
    this.coin();
    this.tone(988, 0.25, 'triangle', 0.12, null, 0.16);
  }
  denied() { this.tone(220, 0.2, 'square', 0.07, 185); }

  catchChime(rarity) {
    const scale = [523, 587, 659, 784, 880, 1047, 1175];
    const notes = 3 + rarity;
    for (let i = 0; i < notes; i++) {
      this.tone(scale[Math.min(scale.length - 1, i + rarity)], 0.5, 'sine', 0.16, null, i * 0.11);
    }
    this.splash(true);
  }
}
