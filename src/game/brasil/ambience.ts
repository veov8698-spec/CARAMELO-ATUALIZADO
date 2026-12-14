/**
 * AGENTE 4 — Paisagem sonora procedural por mapa (Web Audio, sem arquivos externos).
 * Camadas contínuas (vento, água, trânsito, ondas) + eventos aleatórios espacializados
 * (pan estéreo + volume por distância) para criar profundidade ambiental.
 */
import type { AmbienceKind } from './maps';

type Bed = { noise: 'white' | 'pink' | 'brown'; type: BiquadFilterType; freq: number; q?: number; gain: number; lfo?: [number, number] };
type Ev = { fn: string; every: [number, number]; gain: number };
const SCAPES: Record<string, { beds: Bed[]; events: Ev[] }> = {
  forest: { beds: [{ noise: 'pink', type: 'bandpass', freq: 2600, q: 0.6, gain: 0.05, lfo: [0.17, 0.5] }, { noise: 'brown', type: 'lowpass', freq: 380, gain: 0.07 }], events: [{ fn: 'chirp', every: [0.5, 1.6], gain: 0.07 }, { fn: 'parrot', every: [3, 7], gain: 0.07 }, { fn: 'howl', every: [6, 14], gain: 0.06 }, { fn: 'cicada', every: [4, 9], gain: 0.04 }, { fn: 'drip', every: [1, 3], gain: 0.05 }] },
  sertao: { beds: [{ noise: 'pink', type: 'bandpass', freq: 700, q: 0.5, gain: 0.07, lfo: [0.09, 0.8] }, { noise: 'white', type: 'highpass', freq: 5200, gain: 0.012, lfo: [0.2, 0.9] }], events: [{ fn: 'chirp', every: [3, 8], gain: 0.05 }, { fn: 'rooster', every: [14, 30], gain: 0.05 }, { fn: 'engine', every: [9, 18], gain: 0.05 }] },
  city: { beds: [{ noise: 'brown', type: 'lowpass', freq: 520, gain: 0.14 }, { noise: 'pink', type: 'bandpass', freq: 1400, q: 0.4, gain: 0.04, lfo: [0.3, 0.4] }], events: [{ fn: 'horn', every: [2.5, 6], gain: 0.07 }, { fn: 'engine', every: [2, 5], gain: 0.07 }, { fn: 'beep', every: [5, 10], gain: 0.04 }, { fn: 'siren', every: [18, 36], gain: 0.04 }] },
  wetland: { beds: [{ noise: 'pink', type: 'bandpass', freq: 1800, q: 0.5, gain: 0.05, lfo: [0.2, 0.5] }, { noise: 'brown', type: 'lowpass', freq: 300, gain: 0.06 }], events: [{ fn: 'croak', every: [0.6, 1.8], gain: 0.07 }, { fn: 'chirp', every: [1.5, 4], gain: 0.06 }, { fn: 'splashfar', every: [4, 9], gain: 0.07 }, { fn: 'parrot', every: [6, 12], gain: 0.05 }] },
  dunes: { beds: [{ noise: 'pink', type: 'bandpass', freq: 900, q: 0.4, gain: 0.08, lfo: [0.11, 0.9] }, { noise: 'white', type: 'highpass', freq: 4000, gain: 0.018, lfo: [0.15, 1] }], events: [{ fn: 'gull', every: [6, 14], gain: 0.04 }, { fn: 'splashfar', every: [8, 16], gain: 0.04 }] },
  cerrado: { beds: [{ noise: 'pink', type: 'bandpass', freq: 1200, q: 0.5, gain: 0.05, lfo: [0.12, 0.6] }, { noise: 'brown', type: 'lowpass', freq: 260, gain: 0.05 }], events: [{ fn: 'chirp', every: [1.5, 4], gain: 0.06 }, { fn: 'parrot', every: [6, 14], gain: 0.05 }, { fn: 'cicada', every: [5, 10], gain: 0.04 }, { fn: 'waterfall', every: [30, 60], gain: 0.0 }] },
  colonial: { beds: [{ noise: 'brown', type: 'lowpass', freq: 400, gain: 0.07 }, { noise: 'pink', type: 'bandpass', freq: 1800, q: 0.5, gain: 0.025, lfo: [0.2, 0.5] }], events: [{ fn: 'bell', every: [10, 20], gain: 0.07 }, { fn: 'chirp', every: [2, 5], gain: 0.05 }, { fn: 'engine', every: [6, 14], gain: 0.04 }, { fn: 'rooster', every: [20, 40], gain: 0.04 }] },
  coast: { beds: [{ noise: 'pink', type: 'lowpass', freq: 900, gain: 0.1, lfo: [0.12, 0.9] }, { noise: 'brown', type: 'lowpass', freq: 350, gain: 0.05 }], events: [{ fn: 'gull', every: [3, 8], gain: 0.05 }, { fn: 'engine', every: [5, 12], gain: 0.05 }, { fn: 'horn', every: [14, 26], gain: 0.04 }] },
  pampa: { beds: [{ noise: 'pink', type: 'bandpass', freq: 600, q: 0.4, gain: 0.08, lfo: [0.1, 0.8] }], events: [{ fn: 'chirp', every: [2, 5], gain: 0.05 }, { fn: 'moo', every: [8, 18], gain: 0.05 }, { fn: 'engine', every: [10, 20], gain: 0.04 }, { fn: 'rooster', every: [18, 36], gain: 0.04 }] },
  beach: { beds: [{ noise: 'pink', type: 'lowpass', freq: 800, gain: 0.1, lfo: [0.12, 0.9] }], events: [{ fn: 'gull', every: [4, 9], gain: 0.04 }] },
};

class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private timers: number[] = [];
  private kind: string | null = null;
  private vol = 0.7;
  private noiseBufs: Record<string, AudioBuffer> = {};

  private ensure(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx!.createGain();
        this.master!.gain.value = this.vol;
        this.master!.connect(this.ctx!.destination);
      }
      if (this.ctx!.state === 'suspended') void this.ctx!.resume();
      return this.ctx;
    } catch { return null; }
  }
  setVolume(v: number) { this.vol = Math.max(0, Math.min(1, v)); if (this.master) this.master.gain.value = this.vol; }

  private noise(kind: 'white' | 'pink' | 'brown'): AudioBuffer {
    const ctx = this.ctx!;
    if (this.noiseBufs[kind]) return this.noiseBufs[kind];
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = w * 0.5;
      else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      else { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.05; d[i] = (b0 + b1 + b2 + w * 0.18) * 0.16; }
    }
    this.noiseBufs[kind] = buf;
    return buf;
  }

  start(kind: AmbienceKind) {
    if (this.kind === kind) return;
    this.stop();
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    this.kind = kind;
    const sc = SCAPES[kind] ?? SCAPES.forest;
    for (const bed of sc.beds) {
      const src = ctx.createBufferSource(); src.buffer = this.noise(bed.noise); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = bed.type; f.frequency.value = bed.freq; f.Q.value = bed.q ?? 0.7;
      const g = ctx.createGain(); g.gain.value = bed.gain;
      src.connect(f); f.connect(g); g.connect(this.master);
      if (bed.lfo) { const l = ctx.createOscillator(); l.frequency.value = bed.lfo[0]; const lg = ctx.createGain(); lg.gain.value = bed.gain * bed.lfo[1]; l.connect(lg); lg.connect(g.gain); l.start(); this.nodes.push(l, lg); }
      src.start(); this.nodes.push(src, f, g);
    }
    for (const ev of sc.events) this.schedule(ev);
  }
  private schedule(ev: Ev) {
    const next = () => {
      if (!this.kind) return;
      const dist = Math.random(); // 0 perto .. 1 longe
      this.play(ev.fn, ev.gain * (1 - dist * 0.75), (Math.random() * 2 - 1) * (0.4 + dist * 0.6), 1 + dist * 0.2);
      this.timers.push(window.setTimeout(next, (ev.every[0] + Math.random() * (ev.every[1] - ev.every[0])) * 1000));
    };
    this.timers.push(window.setTimeout(next, Math.random() * ev.every[1] * 1000));
  }
  stop() {
    this.kind = null;
    this.timers.forEach((t) => clearTimeout(t)); this.timers = [];
    this.nodes.forEach((n) => { try { (n as any).stop?.(); n.disconnect(); } catch { /* ignore */ } });
    this.nodes = [];
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, pan: number, slide = 0, delay = 0, lp = 0) {
    const ctx = this.ctx; if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(0.03, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) p.pan.value = Math.max(-1, Math.min(1, pan));
    let tail: AudioNode = o;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); tail = f; }
    tail.connect(g); if (p) { g.connect(p); p.connect(this.master); } else g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  private burst(dur: number, freq: number, gain: number, pan: number, type: BiquadFilterType = 'bandpass', q = 1) {
    const ctx = this.ctx; if (!ctx || !this.master) return;
    const src = ctx.createBufferSource(); src.buffer = this.noise('white');
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); const t = ctx.currentTime; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) p.pan.value = pan;
    src.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(this.master); } else g.connect(this.master);
    src.start(t, Math.random() * 2); src.stop(t + dur + 0.05);
  }

  play(fn: string, gain = 0.06, pan = 0, pitch = 1) {
    if (!this.ensure()) return;
    switch (fn) {
      case 'chirp': { const b = 2600 + Math.random() * 1800; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.tone(b * (0.9 + Math.random() * 0.3), 0.07, 'sine', gain, pan, 1.5, i * 0.1); break; }
      case 'parrot': this.tone(900, 0.18, 'sawtooth', gain * 0.5, pan, 1.8, 0, 2600); this.tone(1300, 0.22, 'sawtooth', gain * 0.45, pan, 0.6, 0.2, 2600); break;
      case 'howl': this.tone(220, 0.9, 'sawtooth', gain * 0.5, pan, 1.8, 0, 900); this.tone(330, 0.7, 'square', gain * 0.2, pan, 0.6, 0.15, 900); break;
      case 'cicada': this.burst(1.6, 6200, gain * 0.7, pan, 'bandpass', 4); break;
      case 'drip': this.tone(1500, 0.1, 'sine', gain, pan, 0.5); break;
      case 'croak': this.tone(160 * pitch, 0.12, 'square', gain * 0.6, pan, 0.7, 0, 700); this.tone(190 * pitch, 0.1, 'square', gain * 0.5, pan, 0.7, 0.14, 700); break;
      case 'splashfar': this.burst(0.5, 900, gain * 1.2, pan, 'lowpass'); break;
      case 'splash': this.burst(0.6, 1800, 0.18, pan, 'bandpass', 0.6); break;
      case 'gull': this.tone(1400, 0.35, 'sawtooth', gain * 0.5, pan, 0.55, 0, 3000); this.tone(1700, 0.3, 'sawtooth', gain * 0.4, pan, 0.6, 0.38, 3000); break;
      case 'horn': { const f = 330 + Math.random() * 120; this.tone(f, 0.38, 'square', gain * 0.5, pan, 1, 0, 1400); this.tone(f * 1.25, 0.38, 'square', gain * 0.4, pan, 1, 0, 1400); break; }
      case 'honk': this.play('horn', 0.12, pan); break;
      case 'engine': this.tone(80 * pitch, 1.6, 'sawtooth', gain * 0.7, pan, 1.5, 0, 420); break;
      case 'beep': this.tone(1100, 0.12, 'square', gain, pan, 1, 0, 3000); this.tone(1100, 0.12, 'square', gain, pan, 1, 0.2, 3000); break;
      case 'siren': for (let i = 0; i < 4; i++) this.tone(i % 2 ? 700 : 960, 0.4, 'sine', gain, pan, 1, i * 0.4); break;
      case 'bell': for (const m of [1, 2.4, 3.9]) this.tone(520 * m, 2.2, 'sine', gain / m, pan, 0.995); break;
      case 'rooster': this.tone(520, 0.2, 'sawtooth', gain * 0.5, pan, 1.5, 0, 2200); this.tone(780, 0.25, 'sawtooth', gain * 0.5, pan, 0.8, 0.22, 2200); this.tone(640, 0.5, 'sawtooth', gain * 0.5, pan, 0.55, 0.5, 2200); break;
      case 'moo': this.tone(140, 1.2, 'sawtooth', gain * 0.6, pan, 0.8, 0, 500); break;
      case 'gator_hiss': this.burst(0.9, 3500, 0.12, pan, 'highpass', 0.7); this.tone(70, 0.8, 'sawtooth', 0.06, pan, 0.8, 0, 300); break;
      case 'gator_snap': this.burst(0.14, 1200, 0.35, pan, 'bandpass', 2); this.tone(110, 0.22, 'square', 0.14, pan, 0.4, 0, 500); break;
      case 'car_pass': this.tone(120, 0.7, 'sawtooth', gain * 0.4, pan, 0.8, 0, 600); break;
      case 'car_hit': this.burst(0.25, 700, 0.3, pan, 'lowpass'); this.tone(90, 0.3, 'square', 0.1, pan, 0.5); break;
      case 'thud': this.burst(0.18, 400, 0.25, pan, 'lowpass'); break;
      default: break;
    }
  }
  sfx(name: string, pan = 0, gain = 1) { this.play(name, 0.14 * gain, pan); }
}
export const brasilAmbience = new Ambience();
