// Every sound in the game, made here out of tones and noise, so there are no
// files to load and nobody else's work in them. This part only does the sums
// and can be tested anywhere; sound.ts plays the results.

/** Samples a second. Browsers fit it to whatever the speakers want. */
export const SOUND_RATE = 32_000;
/** The background is all low, and long: a quarter as many are enough for it, and take a quarter of the time to make. */
export const BED_RATE = 8000;
/** The one that whatever is being made now is made at. */
let rate = SOUND_RATE;

type Samples = Float32Array<ArrayBuffer>;
type Curve = (t: number) => number;

const lengthOf = (seconds: number) => Math.round(seconds * rate);

/** Samples worked out one by one from the time in seconds. */
function make(seconds: number, at: Curve): Samples {
  const out = new Float32Array(lengthOf(seconds));
  for (let i = 0; i < out.length; i++) out[i] = at(i / rate);
  return out;
}

/** The same noise every time, so that a sound is the same sound on every visit. */
function noise(seconds: number, seed = 1): Samples {
  let state = seed * 0x9e3779b9;
  return make(seconds, () => {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9;
    return ((state ^ (state >>> 13)) >>> 0) / 0x80000000 - 1;
  });
}

const sine = (turns: number) => Math.sin(turns * 2 * Math.PI);
const saw = (turns: number) => 2 * (turns - Math.floor(turns)) - 1;

/** A tone whose pitch changes as it goes. Its wave is followed round, so it never jumps. */
function tone(seconds: number, pitch: Curve, wave: Curve = sine): Samples {
  let turns = 0;
  return make(seconds, (t) => {
    turns += pitch(t) / rate;
    return wave(turns);
  });
}

/** Takes off what is above a pitch, which may change as it goes. */
function dull(samples: Samples, above: Curve): Samples {
  let y = 0;
  return samples.map((x, i) => (y += (x - y) * (1 - Math.exp((-2 * Math.PI * above(i / rate)) / rate))));
}

/** Takes off what is below a pitch. */
function thin(samples: Samples, below: number): Samples {
  const low = dull(samples, () => below);
  return samples.map((x, i) => x - low[i]!);
}

/** Changes how loud something is as it goes. */
const shape = (samples: Samples, by: Curve): Samples => samples.map((x, i) => x * by(i / rate));

/** Comes up over `rise` seconds and dies away: it is down to a third every `fall`. */
const struck = (rise: number, fall: number): Curve => (t) => (t < rise ? t / rise : Math.exp((rise - t) / fall));

/** From one pitch to another over a time, evenly to the ear. */
const slide = (from: number, to: number, over: number): Curve => (t) => from * (to / from) ** Math.min(1, t / over);

function mix(...parts: [Samples, number][]): Samples {
  const out = new Float32Array(Math.max(...parts.map(([samples]) => samples.length)));
  for (const [samples, gain] of parts) samples.forEach((x, i) => (out[i] = out[i]! + x * gain));
  return out;
}

/** The same thing, some time in. */
function later(samples: Samples, by: number): Samples {
  const out = new Float32Array(samples.length + lengthOf(by));
  out.set(samples, lengthOf(by));
  return out;
}

const warm = (samples: Samples, by: number): Samples => samples.map((x) => Math.tanh(x * by));

/** Sets how loud its loudest moment is, and lets it end in silence rather than a click. */
function finish(samples: Samples, peak: number): Samples {
  const most = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0) || 1;
  const fade = lengthOf(0.012);
  return samples.map((x, i) => (x * peak * Math.min(1, (samples.length - 1 - i) / fade)) / most);
}

/** A bell: a note with a few of those above it, each dying away sooner than the last. */
const bell = (pitch: number, fall: number): Samples =>
  mix(...[1, 2.01, 3.02].map((k, i): [Samples, number] => [shape(tone(fall * 5, () => pitch * k), struck(0.004, fall / (1 + i * 0.7))), 0.5 ** i]));

/** Runs the end of something into its start, so that it can go round for ever. */
function loop(samples: Samples, over: number): Samples {
  const lap = lengthOf(over);
  const out = samples.slice(0, samples.length - lap);
  for (let i = 0; i < lap; i++) {
    const k = i / lap;
    // Two stretches of noise add up by their power, not their height.
    out[i] = samples[i]! * Math.sqrt(k) + samples[out.length + i]! * Math.sqrt(1 - k);
  }
  return out;
}

/** How evenly spread numbers from 0 to 1 come, the same ones every time. */
function rolls(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * Small hard things striking one another. Each is two rings and a knock, over
 * so soon that there is hardly any pitch to it. `apart` says how long until
 * the next, and `loud` how loud each is. It goes round without a seam: what
 * runs over the end is heard at the start.
 */
function clicks(seconds: number, seed: number, peak: number, apart: (random: () => number) => number, loud: (random: () => number) => number): Samples {
  const random = rolls(seed);
  const out = new Float32Array(lengthOf(seconds));
  const long = lengthOf(0.03);
  for (let t = 0; t < seconds; t += apart(random)) {
    const [pitch, knock, gain] = [1700 + 3600 * random() ** 1.5, 480 + 420 * random(), loud(random)];
    const start = lengthOf(t);
    for (let i = 0; i < long; i++) {
      const s = i / rate;
      const ring = sine(pitch * s) * Math.exp(-s / 0.0017) + 0.6 * sine(pitch * 1.63 * s) * Math.exp(-s / 0.0009) + 0.4 * sine(knock * s) * Math.exp(-s / 0.0045);
      out[(start + i) % out.length] = out[(start + i) % out.length]! + ring * gain;
    }
  }
  const most = out.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  return out.map((x) => (x * peak) / most);
}

/** Lets through what is near a pitch, and makes it ring: `wide` is how far to either side it reaches. */
function near(samples: Samples, pitch: number, wide: number): Samples {
  const r = Math.exp((-Math.PI * wide) / rate);
  const [a, b] = [2 * r * Math.cos((2 * Math.PI * pitch) / rate), -r * r];
  let [y1, y2] = [0, 0];
  return samples.map((x) => {
    const y = x * (1 - r) + a * y1 + b * y2;
    [y1, y2] = [y, y1];
    return y;
  });
}

/** Where a mouth rings when it says each of a few vowels. */
const VOWELS = [[690, 1180], [410, 1980], [360, 820], [520, 1720], [590, 980]] as const;
/**
 * Somebody saying a name of so many beats on a radio a long way off. There are
 * no words in it: only the rise and fall of one, with static that comes up
 * before it and stays a little after.
 */
function said(beats: number, seed: number): Samples {
  const random = rolls(seed);
  const [lead, beat] = [0.45, 0.2];
  const seconds = lead + beats * beat + 0.75;
  const words = mix(...Array.from({ length: beats }, (_, i): [Samples, number] => {
    const [low, high] = VOWELS[Math.floor(random() * VOWELS.length)]!;
    const long = beat * (0.85 + 0.35 * random());
    const from = 128 - (34 * i) / beats + 8 * random();
    const throat = shape(tone(long, (t) => from * (1 - 0.18 * t / long), saw), (t) => Math.sin(Math.min(1, t / long) * Math.PI) ** 0.6);
    const lips = shape(thin(noise(long, seed + i), 2100), struck(0.004, 0.018));
    return [later(mix([near(throat, low, 110), 1], [near(throat, high, 150), 0.7], [lips, 0.16]), lead + i * beat), 1];
  }));
  const radio = warm(thin(dull(words, () => 2500), 380), 9);
  const swell: Curve = (t) => Math.min(1, t / 0.35) * Math.min(1, Math.max(0, seconds - t) / 0.55);
  const hiss = shape(thin(dull(noise(seconds, seed + 50), () => 3400), 900), (t) => swell(t) * (0.8 + 0.2 * sine(t * 6.3)));
  return finish(mix([shape(radio, (t) => 0.78 + 0.22 * sine(t * 7.1)), 1], [hiss, 0.2]), 0.4);
}

/** How long each layer of the background goes on before it comes round. Every tone in one goes round a whole number of times in it, so there is no seam. */
const BED_S = 8;
const evenly = (pitch: number) => Math.round(pitch * BED_S) / BED_S;
/** Tones held for as long as the layer lasts, each swelling and sinking `slow` times in it by itself. */
const held = (...tones: [pitch: number, gain: number, slow: number][]): Samples =>
  mix(...tones.map(([pitch, gain, slow], i): [Samples, number] => [shape(tone(BED_S, () => evenly(pitch)), (t) => 0.62 + 0.38 * sine((t / BED_S) * slow + i * 0.37)), gain]));
/** Sets how loud a layer is, without a fade at its end: it has none. */
function level(samples: Samples, peak: number): Samples {
  const most = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0) || 1;
  return samples.map((x) => (x * peak) / most);
}
/** Wind where there is no air: noise that comes and goes. */
const wind = (seed: number, above: number, below: number, gusts: number): Samples =>
  shape(loop(thin(dull(noise(BED_S + 1, seed), () => above), below), 1), (t) => 0.55 + 0.45 * sine((t / BED_S) * gusts));

const RECIPES = {
  /** A gun's bolt: a short falling zap. */
  bolt: () => finish(shape(mix([dull(tone(0.17, slide(1250, 240, 0.12), saw), slide(5200, 900, 0.14)), 0.6], [dull(noise(0.17, 2), slide(5000, 900, 0.1)), 0.45]), struck(0.0015, 0.038)), 0.5),
  /** A lance's or a Longeye's beam: a crack and a hum that sinks away. */
  beam: () => finish(shape(mix([tone(0.6, slide(760, 300, 0.5), saw), 0.32], [tone(0.6, slide(384, 148, 0.5), saw), 0.4], [thin(dull(noise(0.6, 3), slide(8000, 1200, 0.3)), 700), 0.5]), struck(0.002, 0.13)), 0.55),
  /** What the Tide and Lurkers fire: a crackle that will not hold still. */
  arc: () => finish(shape(mix([dull(tone(0.26, (t) => 95 + 60 * sine(t * 31), saw), () => 3200), 0.7], [thin(shape(noise(0.26, 4), (t) => (sine(t * 57) > 0.1 ? 1 : 0.15)), 1800), 0.55]), struck(0.002, 0.08)), 0.45),
  /** A shot striking home: a tick over a thump. */
  hit: () => finish(shape(mix([thin(noise(0.13, 5), 2600), 0.6], [tone(0.13, slide(420, 130, 0.1)), 0.8]), struck(0.0008, 0.026)), 0.5),
  /** A ship or a warden destroyed: a thump, a roar and falling pieces. */
  blast: () => {
    const pieces = noise(1.6, 7);
    const crackle = shape(noise(1.6, 8), (t) => (Math.abs(pieces[Math.floor(t * 90) * 7]!) > 0.72 ? Math.exp(-((t * 90) % 1) * 5) * Math.exp(-t * 2) : 0));
    return finish(warm(mix([shape(tone(1.6, slide(115, 32, 0.8)), struck(0.004, 0.32)), 1.1], [shape(dull(noise(1.6, 6), slide(6500, 160, 1.3)), struck(0.003, 0.3)), 1.2], [thin(crackle, 1200), 0.4]), 1.4), 0.9);
  },
  /** A heavy shot landing: lower and shorter than a ship going up. */
  boom: () => finish(warm(mix([shape(tone(1, slide(92, 30, 0.5)), struck(0.003, 0.24)), 1.2], [shape(dull(noise(1, 9), slide(3200, 120, 0.7)), struck(0.002, 0.16)), 1.1]), 1.6), 0.9),
  /** A heavy shot on its way down. It lasts as long as the shot takes, and swells to the end. */
  incoming: () => finish(shape(mix([tone(2, (t) => slide(1500, 420, 2)(t) + 9 * sine(t * 6)), 0.5], [thin(dull(noise(2, 10), slide(3800, 1500, 2)), 500), 0.35]), (t) => 0.05 + 0.95 * (t / 2) ** 2.2), 0.42),
  /** One of the player's ships is where a heavy shot will land: two quick notes, twice. */
  warn: () => {
    const note = (pitch: number) => shape(tone(0.09, () => pitch, (turns) => sine(turns) + 0.3 * sine(turns * 3)), (t) => Math.min(1, t / 0.004, (0.09 - t) / 0.02));
    return finish(mix([note(880), 1], [later(note(1175), 0.09), 1], [later(note(880), 0.24), 1], [later(note(1175), 0.33), 1]), 0.42);
  },
  /** Overcharge: something winding up. */
  overcharge: () => finish(shape(mix([dull(tone(0.8, slide(170, 760, 0.5), saw), slide(700, 5000, 0.5)), 0.5], [tone(0.8, slide(342, 1525, 0.5)), 0.5]), (t) => Math.min(1, t / 0.06) * (t < 0.5 ? 0.4 + 1.2 * t : Math.exp((0.5 - t) / 0.08))), 0.5),
  /** Surge: a rush of air going past. */
  surge: () => finish(shape(mix([thin(dull(noise(0.95, 11), (t) => 500 + 4200 * Math.sin(Math.min(1, t / 0.7) * Math.PI)), 260), 1], [tone(0.95, slide(110, 260, 0.4)), 0.4]), (t) => Math.min(1, t / 0.1) * (t < 0.3 ? 1 : Math.exp((0.3 - t) / 0.17))), 0.55),
  /** Coming in from between the stars: a rush that rises, falls away and lands softly. */
  arrive: () => {
    const rise = (t: number) => Math.sin(Math.min(1, t / 1.9) * Math.PI) ** 1.4;
    return finish(mix(
      [shape(thin(dull(noise(2.3, 15), (t) => 180 + 3600 * rise(t)), 120), (t) => rise(t)), 1],
      [shape(tone(2.3, (t) => 70 + 120 * rise(t)), (t) => rise(t) * 0.8), 0.6],
      [later(shape(tone(0.65, slide(74, 38, 0.4)), struck(0.02, 0.18)), 1.62), 1],
    ), 0.5);
  },
  /** Something very old and very large comes into view: low notes that do not quite agree. */
  relic: () => finish(shape(mix([tone(2.38, () => 65.4), 1], [tone(2.38, () => 98.3), 0.7], [tone(2.38, () => 154.6), 0.4], [tone(2.38, () => 156.4), 0.4], [tone(2.38, () => 233.4), 0.16]), (t) => Math.min(1, t / 0.7) ** 2 * Math.exp(-Math.max(0, t - 0.9) / 0.5)), 0.5),
  /**
   * The Tide's horn. One long note, too low for anything that size, with
   * enough above it that a small speaker still carries it. A second voice that
   * does not agree comes in under it, and both come back once from far away.
   */
  horn: () => {
    const wave: Curve = (turns) => sine(turns) + 0.75 * sine(turns * 2) + 0.55 * sine(turns * 3) + 0.34 * sine(turns * 4) + 0.3 * sine(turns * 5) + 0.16 * sine(turns * 7) + 0.1 * sine(turns * 9);
    // It leans into the note, holds it, and sinks a little as it lets go.
    const bend = (pitch: number): Curve => (t) => pitch * (0.955 + 0.045 * Math.min(1, t / 0.9) - 0.03 * Math.max(0, t - 3) ** 1.5 + 0.0025 * sine(t * 3.1));
    const swell = (rise: number, hold: number, fall: number): Curve => (t) => Math.min(1, t / rise) ** 1.6 * (t < hold ? 1 : Math.exp((hold - t) / fall));
    const call = shape(dull(mix([tone(4.8, bend(73.4), wave), 1], [shape(tone(4.8, bend(77.9), wave), (t) => Math.max(0, Math.min(1, (t - 1.1) / 1.4))), 0.55], [dull(noise(4.8, 16), () => 420), 0.5]), (t) => 260 + 1150 * swell(1.3, 2.6, 0.7)(t)), swell(0.9, 2.9, 0.42));
    const back = dull(call, () => 420);
    return finish(warm(mix([call, 1], [later(back, 1.35), 0.42], [later(dull(back, () => 260), 2.3), 0.3]), 0.8), 0.8);
  },
  /** Pierce: a beam held on, and heavy with it. */
  pierce: () => finish(warm(shape(mix([tone(1, (t) => 118 + 5 * sine(t * 23), saw), 0.5], [tone(1, slide(1450, 610, 0.7), saw), 0.25], [thin(dull(noise(1, 12), slide(9000, 2200, 0.7)), 900), 0.4]), (t) => Math.min(1, t / 0.008) * (t < 0.58 ? 1 : Math.exp((0.58 - t) / 0.09))), 1.5), 0.62),
  /** Brace: plates closing, and a ring from them. */
  brace: () => finish(mix([shape(thin(noise(0.7, 13), 900), struck(0.001, 0.02)), 0.8], [shape(tone(0.7, slide(190, 95, 0.12)), struck(0.002, 0.07)), 1], [shape(tone(0.7, () => 523), struck(0.02, 0.18)), 0.3], [shape(tone(0.7, () => 788), struck(0.02, 0.14)), 0.2]), 0.55),
  /** Restore: three notes going up. */
  restore: () => finish(mix([bell(523.3, 0.2), 1], [later(bell(659.3, 0.2), 0.1), 0.9], [later(bell(784, 0.26), 0.2), 0.9]), 0.42),
  /** An enemy named as the target: a chirp from the console. */
  target: () => finish(shape(mix([tone(0.1, slide(1100, 1750, 0.07)), 1], [tone(0.1, slide(2200, 3500, 0.07)), 0.2]), struck(0.002, 0.03)), 0.35),
  /** One of the player's own ships is gone: two low notes going down. */
  lost: () => finish(mix([bell(311.1, 0.2), 1], [later(bell(207.7, 0.32), 0.19), 1]), 0.5),
  /** Engines burning, for as long as they do. */
  engine: () => {
    // The hum goes round a whole number of times, so only the noise has to be run together.
    const rumble = loop(dull(noise(2.4, 14), () => 260), 0.4);
    const hum = tone(2, () => 55, (turns) => sine(turns) + 0.4 * sine(turns * 2) + 0.2 * sine(turns * 3));
    const both = mix([rumble, 3], [hum, 0.28]);
    const most = both.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
    return both.map((x) => (x * 0.5) / most);
  },
  /** The Tide close by: single clicks with waits between them, and now and then a quick run, as of something with many legs. */
  ticks: () => {
    let run = 0;
    return clicks(5.3, 21, 0.6, (random) => {
      if (run === 0 && random() < 0.3) run = 3 + Math.floor(random() * 6);
      if (run > 0 && --run > 0) return 0.024 + random() * 0.016;
      return 0.1 + random() ** 2 * 0.7;
    }, (random) => 0.25 + 0.75 * random() ** 2);
  },
  /** One fewer. */
  count: () => finish(mix([shape(tone(0.12, () => 1900), struck(0.0006, 0.007)), 1], [shape(tone(0.12, () => 410), struck(0.001, 0.014)), 0.7]), 0.3),
  /** Someone reading a name out, by how many beats it has. */
  said2: () => said(2, 31),
  said3: () => said(3, 32),
  said4: () => said(4, 33),
  said5: () => said(5, 34),
  // The background: see ambience.ts for when each is heard.
  /** Under everything: two low notes that do not quite agree, and enough above them for a small speaker. */
  deep: () => level(mix([held([55, 1, 1], [55.5, 0.7, 2], [82.5, 0.5, 1], [110, 0.42, 2], [165.25, 0.16, 3]), 1], [wind(41, 150, 40, 1), 1.6]), 0.5),
  /** Space itself: a wind that comes and goes. */
  air: () => level(mix([wind(42, 620, 170, 1), 1], [wind(43, 1500, 700, 2), 0.3]), 0.5),
  /** Where people live and are glad of it: an open chord, breathing. */
  warm: () => level(held([110, 1, 1], [165, 0.75, 2], [220, 0.55, 1], [247.5, 0.35, 3], [330, 0.22, 2], [440, 0.08, 1]), 0.5),
  /** Far from anyone: thin high notes that lean on each other. */
  lone: () => level(mix([held([329.6, 0.7, 1], [349.25, 0.32, 2], [493.9, 0.45, 3], [523.25, 0.18, 1], [987.75, 0.08, 2]), 1], [wind(44, 2600, 1400, 1), 0.25]), 0.5),
  /** Beside something very old: the notes a relic is met with, going on. */
  old: () => level(held([65.4, 1, 1], [98.25, 0.7, 2], [154.6, 0.4, 1], [156.4, 0.4, 1], [233.4, 0.2, 3], [311.25, 0.08, 2]), 0.5),
  /** Something calling, too far off to say what. */
  far: () => {
    const call = shape(tone(3.4, (t) => 196 * (1 + 0.06 * Math.sin(Math.min(1, t / 2.2) * Math.PI)) + 1.2 * sine(t * 4.6), (turns) => sine(turns) + 0.28 * sine(turns * 2) + 0.1 * sine(turns * 3)), (t) => Math.sin(Math.min(1, t / 3.3) * Math.PI) ** 1.5);
    const back = dull(call, () => 300);
    return finish(mix([dull(call, () => 700), 1], [later(back, 1.1), 0.6], [later(back, 2.3), 0.35]), 0.4);
  },
  /** One note, struck once, a very long way away. */
  toll: () => {
    const note = mix([bell(146.8, 0.75), 1], [bell(219.4, 0.5), 0.35]);
    return finish(mix([dull(note, () => 900), 1], [later(dull(note, () => 380), 0.9), 0.45]), 0.4);
  },
  /** All of the Tide, on every side: so many that they run together, like hail. */
  hail: () => clicks(3.7, 22, 0.6, (random) => -Math.log(1 - random()) / 170, (random) => 0.05 + 0.95 * random() ** 5),
};

/** What goes round for as long as it is wanted, and has no end of its own. */
export const LOOPS: ReadonlySet<SoundName> = new Set(['engine', 'ticks', 'hail', 'deep', 'air', 'warm', 'lone', 'old']);
/** The layers of the background. */
export const LAYERS = ['deep', 'air', 'warm', 'lone', 'old'] as const satisfies readonly SoundName[];
export type Layer = (typeof LAYERS)[number];
/** How fast each goes round, so that no two keep step, and how many seconds it takes to grow and sink besides. Together they are never the same twice. */
export const SWAY: Readonly<Record<Layer, { rate: number; every: number }>> = {
  deep: { rate: 1, every: 47 },
  air: { rate: 0.91, every: 31 },
  warm: { rate: 1.003, every: 37 },
  lone: { rate: 0.996, every: 29 },
  old: { rate: 1.005, every: 41 },
};

export type SoundName = keyof typeof RECIPES;
export const SOUND_NAMES = Object.keys(RECIPES) as SoundName[];
/** How many samples a second a sound is made of. */
export const rateOf = (name: SoundName): number => ((LAYERS as readonly SoundName[]).includes(name) ? BED_RATE : SOUND_RATE);
export function makeSound(name: SoundName): Samples {
  rate = rateOf(name);
  try {
    return RECIPES[name]();
  } finally {
    rate = SOUND_RATE;
  }
}

/** How a sound comes across from somewhere in the scene. */
export interface Heard {
  gain: number;
  /** From -1, all on the left, to 1. */
  pan: number;
}

/**
 * How something is heard from where it is on the screen: `x` and `y` run from
 * -1 to 1 across it. What is off the screen is faint, and everything is
 * fainter from further out.
 */
export function heardFrom(x: number, y: number, behind: boolean, distance: number): Heard {
  const near = Math.min(1, Math.max(0.2, (60 / distance) ** 0.7));
  if (behind) return { gain: near * 0.12, pan: 0 };
  const off = Math.max(0, Math.hypot(x, y) - 1.1);
  return { gain: near * Math.max(0.12, 1 / (1 + 3 * off * off)), pan: Math.min(1, Math.max(-1, x)) * 0.7 };
}

/** The most sounds at once, and of one kind. */
const MOST = 26;
const MOST_ALIKE = 6;
/** Two of a kind closer together than this, in ms, only sound like one that is louder. */
const APART_MS = 38;

/** Decides what is worth playing, so that a fleet's guns are a battle and not a roar. */
export class Gate {
  private readonly ends = new Map<SoundName, number[]>();
  private readonly last = new Map<SoundName, number>();

  /** Whether a sound may start now, at `now` ms, to go on for `lasts` ms. What matters is always let through. */
  pass(name: SoundName, now: number, lasts: number, matters = false): boolean {
    let all = 0;
    for (const [other, ends] of this.ends) {
      const on = ends.filter((end) => end > now);
      this.ends.set(other, on);
      all += on.length;
    }
    const alike = this.ends.get(name) ?? [];
    if (now - (this.last.get(name) ?? -Infinity) < APART_MS) return false;
    if (!matters && (all >= MOST || alike.length >= MOST_ALIKE)) return false;
    this.last.set(name, now);
    this.ends.set(name, [...alike, now + lasts]);
    return true;
  }
}
