// The time in the game. It runs with the clock on the wall for as long as the
// game does, and stands still whenever it does not: while the server is off,
// while the computer it runs on is asleep, and while an admin has paused it.
// So nothing is earned, built, flown or attacked in the meantime, and
// everyone finds the galaxy as it was.

/** Nothing asks the time for this long unless the machine was asleep. */
const ASLEEP_MS = 30_000;

export class GameClock {
  /** How far the game is behind the clock on the wall. */
  private behind: number;
  /** When it was last asked, by the clock on the wall. */
  private last: number;
  /** What the game's time stands at while it is paused, or null while it runs. */
  private stopped: number | null = null;
  /** How long it has stood still that nobody has been told of. */
  private held = 0;
  private readonly wall: () => number;
  /** Called when it is paused or goes on. */
  onPause: (paused: boolean) => void = () => {};

  /** Goes on from `from`, or from now in a game that has not begun. */
  constructor(from: number | null = null, wall: () => number = Date.now) {
    this.wall = wall;
    this.last = wall();
    this.behind = from === null ? 0 : this.last - from;
  }

  /** The time in the game. */
  now = (): number => {
    const wall = this.wall();
    const gap = wall - this.last;
    this.last = wall;
    // It never goes back, even if the clock on the wall does.
    if (gap > ASLEEP_MS || gap < 0) this.hold(gap);
    return this.stopped ?? wall - this.behind;
  };

  get paused(): boolean {
    return this.stopped !== null;
  }

  /** When something in the game happened, by the clock on the wall as it is now. */
  onWall(at: number): number {
    return at + this.wall() - this.now();
  }

  pause(on: boolean): void {
    if (on === this.paused) return;
    const now = this.now();
    if (on) this.stopped = now;
    else {
      this.stopped = null;
      const stood = this.wall() - this.behind - now;
      this.behind += stood;
      this.held += stood;
    }
    this.onPause(on);
  }

  /** How long it has stood still since this was last asked. */
  takeHeld(): number {
    const { held } = this;
    this.held = 0;
    return held;
  }

  private hold(ms: number): void {
    // While it is paused all of it is counted once, when it goes on.
    if (this.stopped !== null) return;
    this.behind += ms;
    this.held += ms;
  }
}
