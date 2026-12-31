// Plays the sounds made in sounds.ts. Browsers allow no sound until the page
// has been clicked, tapped or typed at, so nothing is set up before that.
import type { Levels } from './ambience.ts';
import { Gate, LAYERS, SOUND_NAMES, SWAY, makeSound, rateOf, type Heard, type Layer, type SoundName } from './sounds.ts';

const SOUND_KEY = 'atlas.sound';
const VOLUME = 0.6;
/** How loud the background is beside everything else. */
const BED_VOLUME = 0.36;

/** How much a player wants to hear: everything, all but the background, or nothing. As it is stored. */
export type Hearing = 'on' | 'quiet' | 'off';
const NEXT: Record<Hearing, Hearing> = { on: 'quiet', quiet: 'off', off: 'on' };

/** Things that go on under everything else are let through only while there is room. */
const MATTERS: ReadonlySet<SoundName> = new Set(['blast', 'boom', 'incoming', 'warn', 'lost', 'target', 'overcharge', 'surge', 'pierce', 'brace', 'restore', 'arrive', 'relic', 'horn']);

export interface Playing extends Partial<Heard> {
  /** How fast it is played: above 1 it is higher and shorter. */
  rate?: number;
  /** Seconds of it to leave out at the start, or, below 0, to wait first. */
  skip?: number;
}

/** How much is to be heard of the Tide's clicking. */
export interface Clicking {
  /** Of the single ones, and of those beyond counting, from 0 to 1. */
  few: number;
  many: number;
  /** How far round the listener they are, from 0, all in one place, to 1, and which side that place is on, from -1 to 1. */
  wide: number;
  pan: number;
}

/** Whatever can be told that something made a noise. */
export interface Ear {
  play(name: SoundName, how?: Playing): void;
  /** How hard the player's engines are burning, from 0 to 1, and how high they run. Falls silent if not told again. */
  engine(level: number, rate: number): void;
  /** The Tide's clicking. When there is none left it stops dead. Fades if not told again. */
  clicks(how: Clicking): void;
  /** The background, which goes on as it was last told to. */
  background(levels: Levels): void;
}

export class SoundBoard implements Ear {
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly gate = new Gate();
  private hum: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private toldAt = -Infinity;
  private hail: { ticks: GainNode; many: GainNode; dull: BiquadFilterNode; pans: [StereoPannerNode, StereoPannerNode, StereoPannerNode] } | null = null;
  private hailAt = -Infinity;
  private hailing = false;
  private readonly bed = new Map<Layer, GainNode>();
  private hearing: Hearing = 'on';

  constructor() {
    try {
      const kept = localStorage.getItem(SOUND_KEY);
      if (kept === 'quiet' || kept === 'off') this.hearing = kept;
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

  /** Whether there is anything to hear. */
  private get wanted(): boolean {
    return this.hearing !== 'off';
  }

  get wants(): Hearing {
    return this.hearing;
  }

  /** From everything to all but the background, to nothing, and round again. */
  turn(): void {
    this.hearing = NEXT[this.hearing];
    try {
      localStorage.setItem(SOUND_KEY, this.hearing);
    } catch {
      // Not saved; it still applies for this visit.
    }
    if (this.hearing !== 'on') for (const gain of this.bed.values()) this.ease(gain, 0, 0.15);
    if (this.wanted) this.wake();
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
    const names = SOUND_NAMES.filter((name) => this.hearing === 'on' || !(LAYERS as readonly SoundName[]).includes(name));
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
      buffer = new AudioBuffer({ length: samples.length, sampleRate: rateOf(name) });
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

  private ease({ gain }: GainNode, level: number, over: number): void {
    const now = this.context!.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, over);
  }

  background(levels: Levels): void {
    const { context, out } = this;
    if (this.hearing !== 'on' || !context || !out || context.state !== 'running') return;
    for (const layer of LAYERS) {
      const level = levels[layer] * BED_VOLUME;
      let gain = this.bed.get(layer);
      if (!gain) {
        if (level <= 0.005) continue;
        const { rate, every } = SWAY[layer];
        const source = new AudioBufferSourceNode(context, { buffer: this.buffer(layer), loop: true, playbackRate: rate });
        gain = new GainNode(context, { gain: 0 });
        const sway = new GainNode(context, { gain: 0.75 });
        const swing = new OscillatorNode(context, { frequency: 1 / every });
        swing.connect(new GainNode(context, { gain: 0.25 })).connect(sway.gain);
        source.connect(sway).connect(gain).connect(out);
        source.start();
        swing.start();
        this.bed.set(layer, gain);
      }
      // It steps back quickly, and comes back slowly.
      this.ease(gain, level, level < gain.gain.value ? 0.9 : 2.6);
    }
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

  clicks({ few, many, wide, pan }: Clicking): void {
    const { context, out } = this;
    if (!context || !out || context.state !== 'running') return;
    const now = context.currentTime;
    const any = few > 0.005 || many > 0.005;
    // That they stop is heard at once, and everything else is told often enough.
    if (any ? now - this.hailAt < 0.08 : !this.hailing) return;
    this.hailAt = now;
    this.hailing = any;
    if (!this.hail) {
      const dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1500, Q: 0.4 });
      const [ticks, much] = [new GainNode(context, { gain: 0 }), new GainNode(context, { gain: 0 })];
      dull.connect(out);
      const pans = [ticks, much, much].map((gain) => {
        const side = new StereoPannerNode(context);
        gain.connect(dull);
        return side;
      }) as [StereoPannerNode, StereoPannerNode, StereoPannerNode];
      // Two of the many at different speeds, one to each side, so that it is never the same twice.
      ([['ticks', 1, ticks], ['hail', 0.96, much], ['hail', 1.05, much]] as const).forEach(([name, rate, gain], i) => {
        const source = new AudioBufferSourceNode(context, { buffer: this.buffer(name), loop: true, playbackRate: rate });
        source.connect(pans[i]!).connect(gain);
        source.start(now, i * 1.7);
      });
      this.hail = { ticks, many: much, dull, pans };
    }
    const { ticks, many: much, dull, pans } = this.hail;
    for (const [{ gain }, level] of [[ticks, few * 1.5], [much, many * 1.6]] as const) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(level, now, any ? 0.25 : 0.006);
      if (any) gain.setTargetAtTime(0, now + 0.4, 0.15);
    }
    if (!any) return;
    // From far off only the dull part of it carries.
    dull.frequency.setTargetAtTime(1900 + 3500 * few + 6000 * many, now, 0.3);
    pans.forEach((side, i) => side.pan.setTargetAtTime(Math.max(-0.95, Math.min(0.95, pan * (1 - wide) + [0, -0.9, 0.9][i]! * wide)), now, 0.2));
  }
}
