import { PLAY_RHYTHM, SLOW_TIDE_PACE, TIDE_STRENGTHS, rhythmOf, type GameSettings, type TideRhythm } from '@galaxy/shared';
import type { GameClock } from './clock.ts';
import type { Store } from './store.ts';
import type { Outcome, World } from './world.ts';

// What an admin can change about the game itself while it runs. What they
// choose is kept in the save, and counts over what the server was started with.

/** When the Tide comes at each setting, given the pace of the rest of the game, or null for none. */
export const tideRhythmOf = (tide: GameSettings['tide'], pace: number): TideRhythm | null =>
  tide === 'off' ? null : tide === 'fast' ? rhythmOf(pace) : tide === 'clock' ? rhythmOf(Math.max(pace, SLOW_TIDE_PACE)) : PLAY_RHYTHM;

const no = (message: string): Outcome => ({ ok: false, code: 'bad-message', message });

export interface Rig {
  store: Pick<Store, 'settings' | 'saveSettings' | 'commit'>;
  world: World;
  clock: GameClock;
  /** What the server was started with. */
  usual: GameSettings;
  /** Stops playing, does something to the save, and starts again with it. Null where that cannot be done. */
  reopen: ((change: () => void) => void) | null;
  /** Puts a copy of the galaxy as it is aside for good, and starts it again from the beginning. Says where the copy is. */
  startOver: () => string;
}

export class Controls {
  private readonly rig: Rig;

  constructor(rig: Rig) {
    this.rig = rig;
    const { paused } = this.settings();
    rig.clock.pause(paused);
  }

  settings(): GameSettings {
    return { ...this.rig.usual, ...this.rig.store.settings() };
  }

  private change(to: Partial<GameSettings>): void {
    const { store } = this.rig;
    store.saveSettings({ ...store.settings(), ...to });
    store.commit();
  }

  pause(on: boolean): Outcome {
    this.change({ paused: on });
    this.rig.clock.pause(on);
    return { ok: true };
  }

  tide(tide: GameSettings['tide'], strength: number): Outcome {
    const { world } = this.rig;
    if (!TIDE_STRENGTHS.some((each) => each.is === strength)) return no('The Tide has no such strength.');
    if (world.tideBroken && tide !== 'off') return no('The Tide was broken when the last season ended, so there is none in this one.');
    this.change({ tide, strength });
    world.tuneTide(tideRhythmOf(tide, world.pace), strength);
    return { ok: true };
  }

  surge(): Outcome {
    return this.settings().paused ? no('The game is paused. Let it go on first.') : this.rig.world.surge();
  }

  /** Whether seasons can be turned on and off, and the galaxy started again. */
  get canReopen(): boolean {
    return this.rig.reopen !== null;
  }

  /** What has to be done once whoever asked has been answered. */
  seasons(on: boolean): () => void {
    return () => this.rig.reopen!(() => this.change({ seasons: on }));
  }

  restart(): () => void {
    return () => this.rig.reopen!(() => void console.log(`The galaxy has been started again. The one before is kept in ${this.rig.startOver()}`));
  }
}
