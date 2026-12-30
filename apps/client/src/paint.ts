import * as THREE from 'three';
import { DEFAULT_LIVERY, FINS, FITS, FIT_IDS, HULL_PAINTS, LORE_TRIM, MARKS, TIDE_TRIM, TRIM_PAINTS, liveryBar, type Fit, type Livery, type Paint } from '@galaxy/shared';
import { buildCraft, shipLook, type CraftMesh } from './models.ts';
import type { GameStore } from './store.ts';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** One ship on a turntable, on a canvas of its own. It takes a drawing context only while it is on show. */
class Turntable {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  private ship: CraftMesh | null = null;
  /** How far it has been turned, by itself or by hand. */
  private turn = 0.6;
  private held = false;

  constructor(canvas: HTMLCanvasElement, moving: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.camera.aspect = canvas.clientWidth / canvas.clientHeight;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 3.7, 5.2);
    this.camera.lookAt(0, -0.05, 0);
    canvas.onpointerdown = (e) => {
      this.held = true;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      if (this.held) this.turn += e.movementX * 0.012;
    };
    canvas.onpointerup = canvas.onpointercancel = () => (this.held = false);
    let last: number | null = null;
    this.renderer.setAnimationLoop((now) => {
      if (moving && !this.held && last !== null) this.turn += Math.min(100, now - last) * 0.00035;
      last = now;
      if (this.ship) this.ship.rotation.y = this.turn;
      this.renderer.render(this.scene, this.camera);
    });
  }

  show(fit: Fit, livery: Livery, color: string): void {
    this.ship?.removeFromParent();
    this.ship?.material.dispose();
    this.ship = buildCraft(fit, shipLook(livery, color), livery.fins);
    const { uniforms } = this.ship.material;
    uniforms.uSun!.value.set(9, 9, 12);
    uniforms.uSunColor!.value.setScalar(0.62);
    uniforms.uBurn!.value = 0.7;
    this.scene.add(this.ship);
  }

  close(): void {
    this.renderer.setAnimationLoop(null);
    this.ship?.material.dispose();
    this.renderer.dispose();
  }
}

/** The paint shop: how a pilot's ships look, tried on a turntable before it is saved. */
export function setupPaint(store: GameStore, onSave: (livery: Livery) => void): { open(fit?: Fit): void; readonly showing: boolean } {
  const dialog = el<HTMLDialogElement>('paint');
  let livery: Livery = { ...DEFAULT_LIVERY };
  let fit: Fit = 'cutter';
  let table: Turntable | null = null;

  const choices = (title: string, options: readonly { id: string; name: string; color?: string; earned?: string }[], chosen: string, pick: (id: string) => void) => {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    group.append(legend);
    legend.textContent = `${title}: ${options.find((option) => option.id === chosen)?.name ?? ''}`;
    const row = document.createElement('div');
    group.append(row);
    for (const option of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(option.id === chosen));
      const locked = option.earned !== undefined && liveryBar({ ...DEFAULT_LIVERY, trim: option.id }, store.me ?? { renown: 0 }) !== null;
      if (option.color) {
        button.className = 'swatch';
        button.style.setProperty('--paint', option.color);
        button.setAttribute('aria-label', locked ? `${option.name}. To earn it: ${option.earned}` : option.name);
        button.title = locked ? `${option.name}. To earn it: ${option.earned}` : option.name;
        button.classList.toggle('locked', locked);
      } else button.textContent = option.name;
      button.addEventListener('click', () => {
        pick(option.id);
        const at = [...dialog.querySelectorAll('button')].indexOf(button);
        render();
        // The buttons are made afresh, so keep the keyboard where it was.
        dialog.querySelectorAll('button')[at]?.focus();
      });
      row.append(button);
    }
    return group;
  };

  /** Those that seasons give out are not shown where there are none, except to someone who has them. */
  const trims = (): readonly Paint[] => TRIM_PAINTS.filter(({ id, earned }) => !earned || id === TIDE_TRIM || (id === LORE_TRIM && store.relics.size > 0) || store.season !== null || store.me?.trims?.includes(id));

  const render = () => {
    const set = (part: keyof Livery) => (id: string) => (livery = { ...livery, [part]: id });
    el('paintFits').replaceChildren(...choices('Shown on', FIT_IDS.map((id) => ({ id, name: FITS[id].name })), fit, (id) => (fit = id as Fit)).querySelectorAll('button'));
    el('paintChoices').replaceChildren(
      choices('Hull', HULL_PAINTS as readonly Paint[], livery.hull, set('hull')),
      choices('Trim', trims(), livery.trim, set('trim')),
      choices('Markings', MARKS, livery.mark, set('mark')),
      choices('Fins', FINS, livery.fins, set('fins')),
    );
    const bar = liveryBar(livery, store.me ?? { renown: 0 });
    el('paintWhy').textContent = bar ? `You can try this trim on, but it has to be earned. ${bar}.` : '';
    el<HTMLButtonElement>('paintSave').disabled = bar !== null;
    table?.show(fit, livery, store.me?.color ?? '#ffffff');
  };

  el('paintClose').addEventListener('click', () => dialog.close());
  el('paintSave').addEventListener('click', () => {
    onSave(livery);
    dialog.close();
  });
  dialog.addEventListener('click', (e) => {
    // A press outside the card lands on the dialog itself.
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    table?.close();
    table = null;
    // A canvas keeps the drawing context it was given, so the next turntable needs a new one.
    const canvas = el('paintShip');
    canvas.replaceWith(canvas.cloneNode());
  });

  return {
    get showing() {
      return dialog.open;
    },
    open(shown) {
      if (!store.me || dialog.open) return;
      livery = { ...store.me.livery };
      fit = shown ?? store.myShips[0]?.fit ?? 'cutter';
      dialog.showModal();
      table = new Turntable(el<HTMLCanvasElement>('paintShip'), !matchMedia('(prefers-reduced-motion: reduce)').matches);
      render();
    },
  };
}
