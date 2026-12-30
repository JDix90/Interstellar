// A rush of stars on the way into a place, for the few arrivals that are worth
// one: the first systems a pilot ever enters, each relic the first time, and,
// shorter, each signal. All the rest keep the quick fade, so that it does not
// wear thin. Any press ends it, and it is never shown while there is trouble
// at the place, because that goes on without waiting.

export type Entrance = 'system' | 'relic' | 'signal';
/** How long the stars rush by. The view of a relic comes after that. */
export const RUSH_MS: Record<Entrance, number> = { system: 2100, relic: 2300, signal: 1250 };
/** How long a relic is looked at before the view goes to the ships. */
export const GAZE_MS = 3400;
/** How many systems get one before it is nothing new. */
export const FIRST_SYSTEMS = 3;
/** Signals come and go for good, so only the latest have to be remembered. */
const SIGNALS_KEPT = 24;

export interface Entered {
  systems: string[];
  relics: string[];
  signals: string[];
}

export interface Place {
  system: string;
  signal: string | null;
  relic: string | null;
}

/** The entrance a place gets, given where this pilot has been before, or null for the quick fade. */
export function entranceFor(been: Entered, { system, signal, relic }: Place): Entrance | null {
  if (signal !== null) return been.signals.includes(signal) ? null : 'signal';
  if (relic !== null && !been.relics.includes(relic)) return 'relic';
  return been.systems.length < FIRST_SYSTEMS && !been.systems.includes(system) ? 'system' : null;
}

/** The same with a place entered. */
export function withEntered(been: Entered, { system, signal, relic }: Place): Entered {
  const add = (list: string[], id: string | null) => (id === null || list.includes(id) ? list : [...list, id]);
  if (signal !== null) return { ...been, signals: add(been.signals, signal).slice(-SIGNALS_KEPT) };
  return { ...been, systems: been.systems.length < FIRST_SYSTEMS ? add(been.systems, system) : been.systems, relics: add(been.relics, relic) };
}

const NOWHERE: Entered = { systems: [], relics: [], signals: [] };
/** What was kept of it, or nothing if that makes no sense. */
export function readEntered(text: string | null): Entered {
  try {
    const saved = JSON.parse(text ?? 'null') as Partial<Entered> | null;
    const ids = (list: unknown): string[] => (Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []);
    return saved && typeof saved === 'object' ? { systems: ids(saved.systems), relics: ids(saved.relics), signals: ids(saved.signals) } : NOWHERE;
  } catch {
    return NOWHERE;
  }
}

/** How fast the stars go by, from 0 to 1, at a share of the way through: off quickly, and braking at the end. */
export function rushAt(share: number): number {
  const off = Math.min(1, share / 0.22);
  const brake = Math.min(1, (1 - share) / 0.3);
  return Math.max(0, off * off * brake ** 1.6);
}

export interface Journey {
  kind: Entrance;
  /** Where to, and the colour of its light. */
  name: string;
  color: string;
  /** What is looked at once the stars are gone, if anything is. */
  sight: string | null;
  /** Puts the place on the screen. It takes a moment, so it is done in the dark. */
  swap: () => void;
  /** The place comes into view. */
  onSight: () => void;
  /** It is over, or was cut short. */
  onEnd: () => void;
}

interface Star {
  x: number;
  y: number;
  z: number;
  /** How bright it is, and whether it has the colour of the place. */
  light: number;
  tinted: boolean;
}

const STARS = 340;
const DARK_MS = 260;
const CLEAR_MS = 620;

export function setupEntrance(layer: HTMLElement, onRush: (kind: Entrance) => void, trouble: () => boolean): { play: (journey: Journey) => void; readonly on: boolean } {
  const canvas = layer.querySelector('canvas')!;
  const words = layer.querySelector('p')!;
  const pen = canvas.getContext('2d')!;
  let now: Journey | null = null;
  let swapped = false;
  let seen = false;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const arrive = () => {
    if (!now || swapped) return;
    swapped = true;
    now.swap();
  };
  const sight = () => {
    if (!now || seen) return;
    seen = true;
    now.onSight();
  };
  const end = () => {
    if (!now) return;
    const journey = now;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    arrive();
    sight();
    now = null;
    layer.className = 'entrance';
    layer.hidden = true;
    document.body.classList.remove('arriving');
    journey.onEnd();
  };
  // A click is let go of here too, or it would send ships somewhere.
  layer.addEventListener('click', end);
  layer.addEventListener('wheel', end, { passive: true });
  window.addEventListener('keydown', (event) => {
    if (!now) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) end();
  }, { capture: true });

  const newStar = (z: number): Star => {
    const angle = Math.random() * Math.PI * 2;
    const off = 0.05 + Math.random() ** 0.6 * 1.1;
    return { x: Math.cos(angle) * off, y: Math.sin(angle) * off, z, light: 0.35 + Math.random() * 0.65, tinted: Math.random() < 0.3 };
  };

  const rush = (journey: Journey) => {
    const lasts = RUSH_MS[journey.kind];
    // Half as many dots each way as the screen has: that is soft, and quick to draw.
    const scale = 0.6;
    canvas.width = Math.round(innerWidth * scale);
    canvas.height = Math.round(innerHeight * scale);
    const { width, height } = canvas;
    const reach = Math.hypot(width, height) * 0.5;
    const stars = Array.from({ length: STARS }, () => newStar(0.1 + Math.random() * 0.9));
    const from = performance.now();
    let last = from;
    onRush(journey.kind);
    const draw = (time: number) => {
      if (now !== journey) return;
      const share = Math.min(1, (time - from) / lasts);
      const dt = Math.min(0.05, Math.max(0, time - last) / 1000);
      last = time;
      const speed = 0.05 + rushAt(share) * 1.5;
      // What was drawn before is dimmed and not wiped, which is what blurs it.
      pen.globalCompositeOperation = 'source-over';
      pen.fillStyle = 'rgba(2, 3, 8, 0.34)';
      pen.fillRect(0, 0, width, height);
      pen.globalCompositeOperation = 'lighter';
      const glow = pen.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, reach * (0.12 + share * 0.5));
      glow.addColorStop(0, journey.color);
      glow.addColorStop(1, 'transparent');
      pen.globalAlpha = 0.05 + 0.2 * share ** 2;
      pen.fillStyle = glow;
      pen.fillRect(0, 0, width, height);
      pen.lineCap = 'round';
      stars.forEach((star, i) => {
        star.z -= speed * dt;
        const out = reach / Math.max(0.04, star.z);
        if (star.z <= 0.04 || Math.hypot(star.x, star.y) * out > reach * 1.7) return void (stars[i] = newStar(1));
        const tail = reach / (star.z + 0.012 + speed * 0.055);
        pen.globalAlpha = star.light * Math.min(1, (1 - star.z) * 2.2);
        pen.strokeStyle = star.tinted ? journey.color : '#dfe9ff';
        pen.lineWidth = Math.min(3.2, 0.5 + 0.35 / star.z);
        pen.beginPath();
        pen.moveTo(width / 2 + star.x * tail, height / 2 + star.y * tail);
        pen.lineTo(width / 2 + star.x * out, height / 2 + star.y * out);
        pen.stroke();
      });
      pen.globalAlpha = 1;
      // Whatever is wrong there will not wait for the end of this.
      if (trouble()) return end();
      if (share >= 1 && !seen) {
        layer.classList.add('clear');
        sight();
        if (journey.sight !== null) {
          words.textContent = journey.sight;
          layer.classList.add('sight');
        }
        timer = setTimeout(end, journey.sight === null ? CLEAR_MS : GAZE_MS);
      }
      if (!seen) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
  };

  return {
    get on() {
      return now !== null;
    },
    play(journey) {
      end();
      now = journey;
      swapped = seen = false;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      words.textContent = journey.name;
      layer.hidden = false;
      layer.className = `entrance ${journey.kind}`;
      // Read, so that the dark fades in.
      void layer.offsetWidth;
      layer.classList.add('on');
      document.body.classList.add('arriving');
      timer = setTimeout(() => {
        arrive();
        // The first picture of a new place is the slowest to draw, so the stars set off after it.
        frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => rush(journey))));
      }, DARK_MS);
    },
  };
}
