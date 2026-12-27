import type { WebGLRenderer } from 'three';
import { PAGE, noteObjects } from './trail.ts';

/** How often the page says that it is well, and how long a gap between two frames is worth a word. */
const BEAT_MS = 2000;
const STILL_MS = 700;

/**
 * Tells the page's own server how it is doing, while playing on one's own
 * computer: `npm run checkup` reports it. A page that has frozen cannot say so,
 * so what tells is that it stops saying it is well.
 */
export function watchPage(canvas: HTMLCanvasElement, renderer: WebGLRenderer, objects: Record<string, object>, where: () => string): void {
  // Vite only provides this where it is spelled out.
  const hot = import.meta.hot;
  if (!hot) return;
  const page = PAGE ?? Math.random().toString(36).slice(2, 6);
  noteObjects(objects);
  const say = (kind: 'beat' | 'note' | 'gone', text = '') => hot.send('page', { page, kind, text });
  const note = (text: string) => say('note', `${text} (${where()})`);

  const gl = renderer.getContext();
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  note(`opened: ${navigator.userAgent}; drawn by ${names ? gl.getParameter(names.UNMASKED_RENDERER_WEBGL) : 'unknown'}; ${innerWidth}x${innerHeight} at ${devicePixelRatio}${PAGE ? '' : '; it CANNOT tell what it was doing if it freezes'}`);

  let frames = 0;
  let longest = 0;
  let last = 0;
  const frame = (now: number) => {
    const gap = last ? now - last : 0;
    last = now;
    frames += 1;
    longest = Math.max(longest, gap);
    if (gap > STILL_MS) note(`nothing was drawn for ${(gap / 1000).toFixed(1)} s`);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // The browser stops drawing a page nobody can see.
  document.addEventListener('visibilitychange', () => {
    last = 0;
    say(document.hidden ? 'gone' : 'beat', 'out of sight');
  });
  let from = performance.now();
  setInterval(() => {
    if (!document.hidden) say('beat', `${Math.round((frames * 1000) / (performance.now() - from))} frames a second, longest ${longest.toFixed(0)} ms, page scale ${(window.visualViewport?.scale ?? 1).toFixed(2)}, ${where()}`);
    from = performance.now();
    frames = longest = 0;
  }, BEAT_MS);

  canvas.addEventListener('webglcontextlost', () => note('LOST the graphics processor'));
  canvas.addEventListener('webglcontextrestored', () => note('has the graphics processor back'));
  window.addEventListener('error', (e) => note(`error: ${e.message} at ${e.filename.split('/').pop()}:${e.lineno}`));
  window.addEventListener('unhandledrejection', (e) => note(`error: ${String(e.reason)}`));
  window.addEventListener('pagehide', () => say('gone', 'closed or reloaded'));
}
