// The chronicle: the galaxy's public history, written by the server as things
// happen and never reworded. Each entry is a sentence in the names of the
// time, so a pilot who later renames is still found under the name they bore.

export type ChronicleKind = 'arrival' | 'tide' | 'capital' | 'conquest' | 'alliance' | 'betrayal' | 'relic' | 'battle' | 'departure' | 'discovery' | 'governor' | 'pirate' | 'great' | 'story' | 'calling';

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

/** How many of the latest entries a client is sent on joining, and keeps. */
export const CHRONICLE_SENT = 80;
/** And how many older ones besides, that are about the player themselves. */
export const CHRONICLE_OWN = 40;

/** Whose view of the chronicle is asked for: the player, the name they go by, their allies and the systems they hold. */
export interface Reader {
  id: string;
  name: string;
  allies: readonly string[];
  holds(system: string): boolean;
}

const LETTER = /[\p{L}\p{N}]/u;
/** Whether a text has a name in it, and not only as part of a longer one. */
function names(text: string, name: string): boolean {
  if (name === '') return false;
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    if (!LETTER.test(text[at - 1] ?? ' ') && !LETTER.test(text[at + name.length] ?? ' ')) return true;
  }
  return false;
}

/** Whether an entry is about a player: what they or an ally did, what was done to them, or what happened where they hold the system. */
export const concerns = ({ who, system, text }: ChronicleEntry, reader: Reader): boolean =>
  who === reader.id || (who !== null && reader.allies.includes(who)) || (system !== null && reader.holds(system)) || names(text, reader.name);

/** The latest entries, and before them the latest of the older ones that are about `reader`. Oldest first. */
export function chronicleFor(entries: readonly ChronicleEntry[], reader: Reader | null): ChronicleEntry[] {
  const older = entries.slice(0, -CHRONICLE_SENT);
  return [...(reader ? older.filter((entry) => concerns(entry, reader)).slice(-CHRONICLE_OWN) : []), ...entries.slice(-CHRONICLE_SENT)];
}
