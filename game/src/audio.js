// Procedural WebAudio: engine hum tied to speed, plus synthesized effects
// for pickup, boost, crashes, countdown, and the finish fanfare.
// No audio files, no network. Safe to construct outside a browser.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  // Must be called from a user gesture at least once.
  unlock() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startEngine();
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = "square";
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  // speedRatio 0..1.35, racing bool.
  updateEngine(speedRatio, racing, drifting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165 + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(320 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0.012, t, 0.09);
  }

  tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.2, filterFreq = 900, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  play(event) {
    if (!this.ctx) return;
    switch (event) {
      case "count":
        this.tone(440, 0.16, "square", 0.12);
        break;
      case "go":
        this.tone(880, 0.42, "square", 0.16);
        this.tone(1320, 0.42, "sine", 0.1, null, 0.02);
        break;
      case "pickup":
        this.tone(784, 0.12, "sine", 0.16);
        this.tone(1047, 0.14, "sine", 0.16, null, 0.08);
        this.tone(1319, 0.2, "sine", 0.16, null, 0.16);
        break;
      case "pickup-full":
        this.tone(587, 0.12, "sine", 0.1);
        break;
      case "boost":
      case "drift-boost":
        this.noise(0.55, 0.22, 1400);
        this.tone(220, 0.5, "sawtooth", 0.08, 880);
        break;
      case "crash":
        this.noise(0.22, 0.3, 320);
        this.tone(90, 0.25, "sine", 0.28, 45);
        break;
      case "splash":
        this.noise(0.4, 0.2, 700);
        this.tone(660, 0.35, "sine", 0.12, 180);
        break;
      case "player-spin":
      case "rival-spin":
        this.tone(720, 0.55, "triangle", 0.14, 160);
        break;
      case "shield-pop":
        this.tone(1180, 0.2, "sine", 0.16, 500);
        this.noise(0.18, 0.14, 2200);
        break;
      case "lap":
        this.tone(659, 0.14, "square", 0.1);
        this.tone(988, 0.22, "square", 0.1, null, 0.12);
        break;
      case "finish":
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.34, "square", 0.13, null, i * 0.15));
        this.noise(0.8, 0.08, 3000, 0.1);
        break;
      default:
        if (event.startsWith("item-")) this.tone(520, 0.14, "triangle", 0.12, 760);
        break;
    }
  }
}
