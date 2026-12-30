// Plays the sounds made in sounds.ts. Browsers allow no sound until the page
// has been clicked, tapped or typed at, so nothing is set up before that.
import { Gate, SOUND_NAMES, SOUND_RATE, makeSound, type Heard, type SoundName } from './sounds.ts';

const SOUND_KEY = 'atlas.sound';
const VOLUME = 0.6;

/** Things that go on under everything else are let through only while there is room. */
const MATTERS: ReadonlySet<SoundName> = new Set(['blast', 'boom', 'incoming', 'warn', 'lost', 'target', 'overcharge', 'surge', 'pierce', 'brace', 'restore', 'arrive', 'relic', 'horn']);

export interface Playing extends Partial<Heard> {
  /** How fast it is played: above 1 it is higher and shorter. */
  rate?: number;
  /** Seconds of it to leave out at the start, or, below 0, to wait first. */
  skip?: number;
}

/** Whatever can be told that something made a noise. */
export interface Ear {
  play(name: SoundName, how?: Playing): void;
  /** How hard the player's engines are burning, from 0 to 1, and how high they run. Falls silent if not told again. */
  engine(level: number, rate: number): void;
}

export class SoundBoard implements Ear {
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly gate = new Gate();
  private hum: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private toldAt = -Infinity;
  private wanted = true;

  constructor() {
    try {
      this.wanted = localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      // Blocked storage: on for this visit.
    }
    const wake = () => this.wake();
    for (const type of ['pointerup', 'keydown', 'touchend']) window.addEventListener(type, wake, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.context?.suspend();
      else this.wake();
    });
  }

  get on(): boolean {
    return this.wanted;
  }

  set on(on: boolean) {
    this.wanted = on;
    try {
      localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch {
      // Not saved; it still applies for this visit.
    }
    if (on) this.wake();
    else void this.context?.suspend();
  }

  /** Sets the sound going if it may: called whenever the player does something. */
  private wake(): void {
    if (!this.wanted || document.hidden || typeof AudioContext === 'undefined') return;
    if (this.context) {
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
      return;
    }
    const context = new AudioContext({ latencyHint: 'interactive' });
    this.context = context;
    // However much goes on at once, it is held below what a speaker can take.
    const limit = new DynamicsCompressorNode(context, { threshold: -14, knee: 10, ratio: 10, attack: 0.003, release: 0.2 });
    this.out = new GainNode(context, { gain: VOLUME });
    this.out.connect(limit).connect(context.destination);
    // One at a time, so that the click that started this is not held up.
    const names = [...SOUND_NAMES];
    const next = () => {
      const name = names.pop();
      if (!name) return;
      this.buffer(name);
      setTimeout(next, 0);
    };
    setTimeout(next, 0);
    void context.resume().catch(() => {});
  }

  private buffer(name: SoundName): AudioBuffer {
    let buffer = this.buffers.get(name);
    if (!buffer) {
      const samples = makeSound(name);
      buffer = new AudioBuffer({ length: samples.length, sampleRate: SOUND_RATE });
      buffer.copyToChannel(samples, 0);
      this.buffers.set(name, buffer);
    }
    return buffer;
  }

  play(name: SoundName, { gain = 1, pan = 0, rate = 1, skip = 0 }: Playing = {}): void {
    const { context, out } = this;
    if (!this.wanted || !context || !out || context.state !== 'running' || gain < 0.02) return;
    const buffer = this.buffer(name);
    const lasts = buffer.duration / rate - skip;
    if (lasts <= 0 || !this.gate.pass(name, context.currentTime * 1000, lasts * 1000, MATTERS.has(name))) return;
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
    source.connect(new GainNode(context, { gain })).connect(new StereoPannerNode(context, { pan })).connect(out);
    source.start(context.currentTime + Math.max(0, -skip), Math.max(0, skip) * rate);
  }

  engine(level: number, rate: number): void {
    const { context, out } = this;
    if (!context || !out || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - this.toldAt < 0.08) return;
    this.toldAt = now;
    if (!this.hum) {
      if (level <= 0.01) return;
      const source = new AudioBufferSourceNode(context, { buffer: this.buffer('engine'), loop: true });
      const gain = new GainNode(context, { gain: 0 });
      source.connect(gain).connect(out);
      source.start();
      this.hum = { source, gain };
    }
    const { source, gain } = this.hum;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(level * 0.4, now, 0.12);
    gain.gain.setTargetAtTime(0, now + 0.4, 0.15);
    source.playbackRate.setTargetAtTime(rate, now, 0.15);
  }
}
