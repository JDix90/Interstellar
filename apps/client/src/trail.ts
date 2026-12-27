// Finds out what a frozen page was in the middle of, while playing on one's own
// computer. A page that has frozen can say nothing itself, but a worker beside
// it runs on: the page notes what it is doing in memory they share, and the
// worker reads that out once the page has stood still for too long.
// None of this is in what players get. It has to be imported before anything else.

/** How many things within things are kept. */
const DEEPEST = 24;
/** Where things are in the shared memory: a count that goes up while all is well, whether the page is in sight, how deep it is, and what it is doing. */
const BEAT = 0;
const SEEN = 1;
const DEPTH = 2;
const DOING = 3;

type Any = (this: unknown, ...args: never[]) => unknown;

let marks: Int32Array | null = null;
let worker: Worker | null = null;
const ids = new Map<string, number>();

function idOf(name: string): number {
  let id = ids.get(name);
  if (id === undefined) {
    id = ids.size;
    ids.set(name, id);
    worker?.postMessage(name);
  }
  return id;
}

/** The same function, noted while it runs. */
function noted<F extends Any>(name: string, run: F): F {
  const id = idOf(name);
  return function (this: unknown, ...args: never[]) {
    const m = marks!;
    const depth = m[DEPTH]!;
    if (depth < DEEPEST) m[DOING + depth] = id;
    m[DEPTH] = depth + 1;
    try {
      return run.apply(this, args);
    } finally {
      m[DEPTH] = depth;
    }
  } as F;
}

/** Notes every method of a class. */
function noteAll(name: string, proto: object): void {
  for (const key of Object.getOwnPropertyNames(proto)) {
    const has = Object.getOwnPropertyDescriptor(proto, key)!;
    if (key === 'constructor' || typeof has.value !== 'function' || !has.configurable) continue;
    Object.defineProperty(proto, key, { ...has, value: noted(`${name}.${key}`, has.value as Any) });
  }
}

/** Notes what the game's own objects do. */
export function noteObjects(objects: Record<string, object>): void {
  if (!marks) return;
  for (const [name, object] of Object.entries(objects)) noteAll(name, Object.getPrototypeOf(object) as object);
}

/** Where in the code something was asked for. */
const from = (): string => /\/([\w.-]+\.ts)[^:]*:(\d+)/.exec((new Error().stack ?? '').split('\n').filter((line) => !line.includes('trail.ts')).join('\n'))?.slice(1).join(':') ?? 'elsewhere';

const WORKER = `
  let marks, page, origin, names = [], last = -1, since = 0, told = false, seen = new Map(), looks = 0;
  const say = (text) => fetch(origin + '/__page', { method: 'POST', body: page + ': ' + text }).catch(() => {});
  onmessage = ({ data }) => {
    if (typeof data === 'string') return names.push(data);
    ({ marks, page, origin, names } = data);
    since = Date.now();
    let lookedAt = Date.now();
    setInterval(() => {
      const now = Date.now();
      // The computer slept, or this was held up as well.
      if (now - lookedAt > 3000) since = now;
      lookedAt = now;
      const beat = Atomics.load(marks, ${BEAT});
      if (beat !== last || !Atomics.load(marks, ${SEEN})) {
        if (told) say('goes on again after ' + Math.round((now - since) / 1000) + ' s');
        last = beat; since = now; told = false; looks = 0; seen.clear();
        return;
      }
      if (now - since < 2500) return;
      const depth = Math.min(Atomics.load(marks, ${DEPTH}), ${DEEPEST});
      const doing = [];
      for (let i = 0; i < depth; i++) doing.push(names[Atomics.load(marks, ${DOING} + i)]);
      const what = doing.join(' > ') || 'nothing of the game\\'s own';
      seen.set(what, (seen.get(what) || 0) + 1);
      looks++;
      if (now - since < 5000 || told) return;
      told = true;
      say('FROZE while doing: ' + [...seen].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, n]) => w + ' (' + n + ' of ' + looks + ' looks)').join('; or '));
    }, 50);
  };
`;

/** Starts noting. Returns what this page is called, or null if it cannot be done in this browser. */
function begin(): string | null {
  if (typeof SharedArrayBuffer === 'undefined' || !crossOriginIsolated) return null;
  marks = new Int32Array(new SharedArrayBuffer(4 * (DOING + DEEPEST)));
  const page = Math.random().toString(36).slice(2, 6);
  worker = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
  worker.postMessage({ marks, page, origin: location.origin, names: [...ids.keys()] });
  const m = marks;
  const look = () => (m[SEEN] = document.hidden ? 0 : 1);
  look();
  document.addEventListener('visibilitychange', look);
  window.addEventListener('pagehide', () => (m[SEEN] = 0));
  window.addEventListener('pageshow', look);
  setInterval(() => Atomics.add(m, BEAT, 1), 100);

  // Whatever sets the page going.
  const listeners = new WeakMap<object, Map<string, EventListenerOrEventListenerObject>>();
  const target = EventTarget.prototype;
  const { addEventListener, removeEventListener } = target;
  target.addEventListener = function (type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
    if (typeof listener !== 'function') return addEventListener.call(this, type, listener, options);
    const same = listeners.get(listener) ?? new Map<string, EventListenerOrEventListenerObject>();
    listeners.set(listener, same);
    if (!same.has(type)) same.set(type, noted(`on ${type} (${from()})`, listener as Any) as unknown as EventListener);
    return addEventListener.call(this, type, same.get(type)!, options);
  };
  target.removeEventListener = function (type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | EventListenerOptions) {
    return removeEventListener.call(this, type, (listener && listeners.get(listener)?.get(type)) ?? listener, options);
  };
  for (const key of ['setTimeout', 'setInterval'] as const) {
    const real = window[key].bind(window) as (run: unknown, ...rest: unknown[]) => number;
    Object.assign(window, { [key]: (run: unknown, ...rest: unknown[]) => real(typeof run === 'function' ? noted(`${key} (${from()})`, run as Any) : run, ...rest) });
  }
  const frame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (run) => frame(noted('a frame', run as unknown as Any) as unknown as FrameRequestCallback);
  const Real = window.ResizeObserver;
  window.ResizeObserver = class extends Real {
    constructor(run: ResizeObserverCallback) {
      super(noted(`a change of size (${from()})`, run as unknown as Any) as unknown as ResizeObserverCallback);
    }
  };

  // Whatever the page asks of the browser that could keep it waiting.
  const asked: [string, { prototype: object } | undefined][] = [
    ['canvas', window.CanvasRenderingContext2D], ['webgl', window.WebGL2RenderingContext], ['sound', window.BaseAudioContext], ['sound', window.AudioContext], ['sound', window.AudioNode],
    ['sound', window.AudioScheduledSourceNode], ['sound', window.AudioBufferSourceNode], ['sound', window.AudioParam], ['sound', window.AudioBuffer], ['storage', window.Storage], ['socket', window.WebSocket], ['dialog', window.HTMLDialogElement],
  ];
  for (const [name, kind] of asked) if (kind) noteAll(name, kind.prototype);
  for (const key of ['AudioContext', 'DynamicsCompressorNode', 'GainNode', 'AudioBufferSourceNode', 'StereoPannerNode', 'AudioBuffer', 'WebSocket'] as const) {
    const make = window[key] as unknown as (new (...args: unknown[]) => object) | undefined;
    if (!make) continue;
    Object.assign(window, { [key]: new Proxy(make, { construct: (_, args, as) => noted(`new ${key}`, (() => Reflect.construct(make, args, as)) as Any)() as object }) });
  }
  for (const key of ['getBoundingClientRect', 'replaceChildren', 'append'] as const) {
    Element.prototype[key] = noted(`element.${key}`, Element.prototype[key] as unknown as Any) as never;
  }
  return page;
}

export const PAGE = import.meta.env.DEV ? begin() : null;
