/** The most one step of a pinch may zoom by, since Ctrl and the wheel of a mouse looks the same but moves far more at a time. */
const MOST_PINCH = 25;

/** What a turn of the wheel or a pinch on a trackpad does to the camera's distance: below 1 is nearer. */
export function wheelZoom({ deltaY, deltaMode, ctrlKey }: Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>): number {
  const step = deltaMode === 1 ? deltaY * 16 : deltaY;
  // Browsers send a pinch as the wheel with Ctrl held, a hundredth of its logarithm at a time: this way the map keeps to the fingers.
  return ctrlKey ? Math.exp(Math.max(-MOST_PINCH, Math.min(MOST_PINCH, step)) * 0.01) : Math.exp(step * 0.0015);
}

/** Safari's own event for a pinch on a trackpad or screen. */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/**
 * Makes a pinch zoom the map wherever it starts. Left to the browser, one over
 * a panel magnifies the whole page, and the map keeps back the pinch that would
 * undo it. A page magnified already is left to the browser until it is not.
 */
export function keepPinches(zoom: (factor: number, x: number, y: number) => void): void {
  const magnified = () => (window.visualViewport?.scale ?? 1) > 1.01;
  window.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    if (magnified()) {
      // Out is the way back. Further in is no help to anyone.
      e.stopPropagation();
      if (e.deltaY <= 0) e.preventDefault();
      return;
    }
    e.preventDefault();
    if ((e.target as Element).id !== 'scene') zoom(wheelZoom(e), e.clientX, e.clientY);
  }, { passive: false, capture: true });

  // Safari sends these instead. On a touch screen the map follows the fingers themselves.
  const touch = 'ontouchstart' in window;
  let last = 1;
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    window.addEventListener(type, (event) => {
      const e = event as GestureEvent;
      if (magnified()) return;
      e.preventDefault();
      if (type === 'gesturestart') last = 1;
      if (type === 'gesturechange' && !touch && e.scale > 0) {
        zoom(last / e.scale, e.clientX, e.clientY);
        last = e.scale;
      }
    }, { passive: false });
  }
}
