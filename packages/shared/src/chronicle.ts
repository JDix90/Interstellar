// The chronicle: the galaxy's public history, written by the server as things
// happen and never reworded. Each entry is a sentence in the names of the
// time, so a pilot who later renames is still found under the name they bore.

export type ChronicleKind = 'arrival' | 'tide' | 'capital' | 'conquest' | 'alliance' | 'betrayal' | 'relic' | 'battle' | 'departure' | 'discovery' | 'governor' | 'pirate' | 'great' | 'story';

export interface ChronicleEntry {
  /** Counts up from 1 for the life of the galaxy. */
  id: number;
  /** Server time it happened. */
  at: number;
  kind: ChronicleKind;
  text: string;
  /** The system it happened at, if it happened somewhere. */
  system: string | null;
  /** The player it is chiefly about, if anyone: the one who acted, or won. */
  who: string | null;
}

/** How many entries a client is sent on joining, and keeps. */
export const CHRONICLE_SENT = 80;
