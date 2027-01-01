import { RAIDED_FROM } from './raids.ts';

// Ways to deal with a raider den other than to destroy it. Nobody takes the
// system by any of them: for that its wardens, its raiders and their den still
// have to be gone. Paid, its raiders leave one pilot alone for a while, and can
// then be sent at something of somebody else's next door. Left with nothing to
// live on, as so many ships of a pilot's lie in the haven and see what comes
// and goes, they leave one by one, and give up the den in the end.

/** What one pilot has agreed with the raiders of one den. */
export interface Deal {
  system: string;
  /** Until when they leave that pilot alone, or 0 if they no longer do. */
  until: number;
  /** How often they have been paid by them. Each time they ask for more. */
  times: number;
  /** Set once they have been sent at somebody, which they do once each time they are paid. */
  sent?: true;
}

/** How long they keep to it. */
export const QUIET_MS = 60 * 60_000;
/** What they ask of someone who holds so many systems and has paid them so often: more than the bounty on their den. */
export const quietPrice = (systems: number, times: number): number => Math.min(MOST_QUIET, Math.round(((140 + 20 * Math.max(0, systems - 1)) * 1.5 ** times) / 10) * 10);
export const MOST_QUIET = 2000;
/** What they ask on top of that to go for somebody in particular. */
export const SEND_PRICE = 200;
/** They see no point in going for someone who holds fewer systems than this. */
export const SENT_FROM = RAIDED_FROM;

/** How long it takes one of them to go for want of anything to live on, and then to give up the den. */
export const HUNGER_MS = 120_000;
/** What the people there think of whoever starved them out: half as well as if the den had been destroyed. */
export const HUNGER_TRUST = 4;
