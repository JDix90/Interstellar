import { isRising, oneOf, type Rigger, type Work } from '@galaxy/shared';
import { workTime } from './building.ts';
import type { GameStore } from './store.ts';

// Riggers in the system view: which there are to pick, and what the dock says
// of the one that is picked. They fly themselves, so picking one is for seeing
// what it does, or for having it and no other build what is ordered next.

/** This player's Riggers in a system, those with nothing to do first. */
export const rigsAt = (store: GameStore, system: string): Rigger[] =>
  store.myRiggers.filter((rigger) => !rigger.journey && rigger.at === system).sort((a, b) => Number(a.job !== null) - Number(b.job !== null) || a.id.localeCompare(b.id));

/**
 * What one is doing, and the world of what it is building, or null if it is
 * free. `steered` is for just after somebody has tried to fly it by hand.
 */
export function rigNote(store: GameStore, rigger: Rigger, tap: string, steered = false): { text: string; body: number | null } {
  const { job, at } = rigger;
  const lead = steered ? 'Riggers fly themselves. ' : '';
  if (!job) return { text: `${lead || 'Free. '}${tap} a world to build there.`, body: null };
  const work: Work | undefined = store.worksAt(at).find(({ body, kind }) => body === job.body && kind === job.kind);
  const left = work && isRising(work) ? `, ${workTime(store, at, work)} left` : '';
  return { text: `${lead}Building ${oneOf(job.kind)}${left}.`, body: job.body };
}
