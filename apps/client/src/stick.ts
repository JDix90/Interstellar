// The thumb control: a stick on the screen that flies ships by hand, as W, A, S
// and D do on a keyboard. How far it is pushed sets how fast they go.

export interface Push {
  /** From -1 to 1, to the right and up the screen. Together no longer than 1. */
  right: number;
  up: number;
}

/** A thumb resting on the stick is not still: this much of its travel counts for nothing. */
const DEAD = 0.14;

/** What a thumb this far from the middle asks for, with the stick's travel in the same units. Down the page is positive `dy`. */
export function pushOf(dx: number, dy: number, travel: number): Push {
  const out = Math.hypot(dx, dy) / travel;
  if (out <= DEAD) return { right: 0, up: 0 };
  const speed = (Math.min(1, out) - DEAD) / (1 - DEAD);
  const k = speed / (out * travel);
  return { right: dx * k, up: dy === 0 ? 0 : -dy * k };
}

export interface Stick {
  /** What it asks for right now. */
  readonly push: Push;
  /** Lets go of it, whether or not a thumb is still there. */
  release(): void;
}

/** Makes `base` a stick, whose knob is its first child. `onGrab` is called as a thumb takes hold. */
export function setupStick(base: HTMLElement, onGrab: () => void): Stick {
  const knob = base.firstElementChild as HTMLElement;
  let holder: number | null = null;
  let push: Push = { right: 0, up: 0 };

  const release = () => {
    holder = null;
    push = { right: 0, up: 0 };
    knob.style.transform = '';
    base.classList.remove('held');
  };
  const follow = (e: PointerEvent) => {
    const box = base.getBoundingClientRect();
    const travel = (box.width - knob.offsetWidth) / 2;
    const [dx, dy] = [e.clientX - (box.left + box.width / 2), e.clientY - (box.top + box.height / 2)];
    push = pushOf(dx, dy, travel);
    const k = Math.min(1, travel / (Math.hypot(dx, dy) || 1));
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  };

  base.addEventListener('pointerdown', (e) => {
    if (holder !== null) return;
    e.preventDefault();
    holder = e.pointerId;
    // The thumb may slide off it and still steer.
    base.setPointerCapture(e.pointerId);
    base.classList.add('held');
    onGrab();
    follow(e);
  });
  base.addEventListener('pointermove', (e) => e.pointerId === holder && follow(e));
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    base.addEventListener(end, (e) => e.pointerId === holder && release());
  }
  // A long press is not a request for a menu.
  base.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    get push() {
      return push;
    },
    release,
  };
}
