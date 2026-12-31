import { FITS } from './fits.ts';
import { createRng, hashString } from './rng.ts';
import type { Point } from './field.ts';

// The outskirts: the dark space round a system beyond its inner ring. What is
// out there is seeded from the map, so it costs nothing to keep: the server
// saves only what players have changed, and what each of them has found.

/** Inside this distance of the main world everyone present sees everything, and raiders do not come while anyone holds or guards the system. */
export const HAVEN_RADIUS = 80;
/** How far a ship sees in the outskirts. */
export const SENSOR_RANGE = FITS.cutter.sensors;
/** A ship hears an echo of something it has not found from this far off: a rough direction, no more. */
export const ECHO_RANGE = 110;
/** How strong an echo is at the least where they carry any distance, as at a signal. */
export const FAINT_ECHO = 0.1;
/** How close a ship must stay to a structure to use it. */
export const SITE_REACH = 10;
/** How long it takes to strip a derelict, or to read a beacon, in milliseconds. */
export const SALVAGE_MS = 4000;
export const BEACON_MS = 2500;
/** Hull a drydock mends each second, for ships nothing has hit for DOCK_DELAY_MS. */
export const DOCK_RATE = 20;
export const DOCK_DELAY_MS = 2000;

/** What a raider flies. */
export const RAIDER = { hull: 45, damage: 6, range: 21 };
/**
 * A den: its guns fire on any ship that comes in range, further than most can
 * fire back. The first shot to hit it has the raiders inside man their ships.
 * They come out a few at a time, and any still inside when it is destroyed are
 * lost with it.
 */
export const DEN = { hull: 400, damage: 10, range: 28 };
/** How many raiders are inside, how many come out at once at most, and how long there is between one lot and the next. */
export const DEN_CREW = { least: 2, most: 10, atOnce: 3, soonestMs: 5000, latestMs: 10_000 };
/** Raiders from inside a den are numbered from here on, clear of those the map seeds. */
export const DEN_RAIDERS = 100;
/**
 * And from here on, those who came from elsewhere: word gets round when a large
 * force goes for a system, and a few more raiders turn up for the ships of it
 * beyond the first three. They are good ones, and better the more of them come.
 */
export const DRAWN_RAIDERS = 200;
export const MOST_DRAWN = 15;
export const drawnBy = (ships: number): number => Math.min(MOST_DRAWN, Math.round(1.25 * Math.max(0, ships - 3)));
/** Credits for destroying a den, and for each raider. */
export const DEN_BOUNTY = 120;
export const RAIDER_BOUNTY = 14;
/** While a system's den stands, or raiders hold the system, those lost there are replaced this long after the last was destroyed. */
export const RAIDER_RETURN_MS = 5 * 60_000;

/**
 * derelict: a wreck. Whoever strips it first gets its worth in credits.
 * beacon: shows whoever reads it every other structure in the system.
 * drydock: mends any ship beside it, quickly, for ever.
 * den: where raiders come from. Destroy it and no more come.
 * ark, vault, hulk: only found at signals (see signals.ts).
 * adrift, claim, crew, door, post, market: and so are these (see encounters.ts).
 * wreck: what the Tide carried off from a system it took (see wild.ts). Never seeded.
 */
export type SiteKind = 'survivors' | 'derelict' | 'beacon' | 'drydock' | 'den' | 'wreck' | 'ark' | 'vault' | 'hulk' | 'heart' | 'adrift' | 'claim' | 'crew' | 'door' | 'post' | 'market';

/** The number the wreck goes by, clear of those of seeded structures. */
export const WRECK_SITE = 99;
/** And that of the people who got away when the Tide took a system. */
export const SURVIVOR_SITE = 98;

/**
 * Raiders and who holds a system. They keep to its outskirts while it has a
 * holder or wardens. Once its wardens are gone and nobody holds it, those left
 * come in for it: whoever wants it has to destroy them too, and their den if it
 * stands, and if nobody does, they hold it, hostile to everyone, until someone comes who can.
 */
export const raidersIn = (plan: Outskirts, downed: readonly number[]): number => plan.raiders.filter((_, n) => !downed.includes(n)).length;

export const SITE_INFO: Record<SiteKind, { name: string; use: string }> = {
  derelict: { name: 'Derelict', use: 'Hold a ship beside it to strip it for credits.' },
  beacon: { name: 'Old beacon', use: 'Hold a ship beside it to learn where everything else out here is.' },
  drydock: { name: 'Drydock', use: 'Ships beside it are mended quickly.' },
  den: { name: 'Raider den', use: 'Its guns fire on ships in range, and more raiders launch once it is hit. Destroy it for a bounty.' },
  ark: { name: 'Ark', use: 'Keep a ship beside it until the settlers wake.' },
  vault: { name: 'Vault', use: 'Hold a Cutter beside it to scan it open.' },
  hulk: { name: 'Lost ship', use: 'Keep a ship beside it to bring it back to life.' },
  adrift: { name: 'Ship adrift', use: 'Bring a ship beside it to hear them.' },
  claim: { name: 'Wreck', use: 'Keep a ship beside it to look it over.' },
  crew: { name: 'Crew', use: 'Bring a ship beside them to hear them.' },
  door: { name: 'The door', use: 'Bring one ship beside it, and send the rest away.' },
  post: { name: 'Listening post', use: 'Bring a ship beside it, and keep all of them still.' },
  market: { name: 'Market', use: 'Bring a ship beside it to see what they have.' },
  heart: { name: 'The Heart', use: 'Keep ships beside it, with nobody else’s about, to hold it.' },
  survivors: { name: 'Survivors', use: 'Keep a ship beside them until they are all aboard. They make their home in a city of yours.' },
  wreck: { name: 'Tidewreck', use: 'What the Tide carried off. Hold a ship beside it to recover it.' },
};

export interface SitePlan extends Point {
  /** Its number within the system. */
  id: number;
  kind: SiteKind;
  /** Credits in it, for a derelict. */
  worth: number;
}

export interface Outskirts {
  sites: SitePlan[];
  /** Each raider's beat: the points it flies between, over and over. */
  raiders: Point[][];
  /** What tells its raiders from those of another place: see craftOfRaider(). Without it they are all plain ones. */
  pack?: number;
  /** Whether an echo is heard from any distance: so at a signal, where there is no haven to search from and little time. */
  carries?: boolean;
  /** Whether its raiders see only what moves, so that ships keeping still are safe from them: see Field.still(). */
  hush?: boolean;
  /** Whether its raiders run from ships rather than go for them. */
  flees?: boolean;
}

export const packOf = (seed: number, place: string): number => (hashString(`pack|${place}`) ^ seed) >>> 0;

const ring = (centre: Point, radius: number, from: number, count: number, way: 1 | -1): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = from + (way * i * Math.PI * 2) / count;
    return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius };
  });

/** What lies in a system's outskirts: the same every time, for a given map. */
export function outskirtsOf(seed: number, systemId: string): Outskirts {
  const rng = createRng((hashString(`outskirts|${systemId}`) ^ seed) >>> 0);
  // Always a derelict, then two to four more: at most one each of the others.
  const more: SiteKind[] = ['beacon', 'drydock', 'den', 'derelict', 'den'];
  for (let i = more.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [more[i], more[j]] = [more[j]!, more[i]!];
  }
  const kinds: SiteKind[] = ['derelict', ...more.slice(0, 2 + rng.int(3))];
  if (kinds.indexOf('den') !== kinds.lastIndexOf('den')) kinds.splice(kinds.lastIndexOf('den'), 1);

  const turn = rng.range(0, Math.PI * 2);
  const sites = kinds.map((kind, id) => {
    const angle = turn + ((id + rng.range(-0.25, 0.25)) / kinds.length) * Math.PI * 2;
    const radius = rng.range(125, 215);
    return { id, kind, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, worth: kind === 'derelict' ? 40 + 10 * rng.int(7) : 0 };
  });

  const way = () => (rng.next() < 0.5 ? 1 : -1);
  const raiders: Point[][] = [];
  const den = sites.find((site) => site.kind === 'den');
  if (den) {
    const from = rng.range(0, Math.PI * 2);
    raiders.push(ring(den, 20, from, 6, 1), ring(den, 20, from + Math.PI, 6, 1));
  }
  // Two or three more rove right round the system. Their beats are chords of a circle that keep well outside the haven.
  for (let i = 2 + rng.int(2); i > 0; i--) raiders.push(ring({ x: 0, y: 0 }, rng.range(130, 200), rng.range(0, Math.PI * 2), 10, way()));
  return { sites, raiders, pack: packOf(seed, systemId) };
}

/** A structure as sent to a player who has found it. */
export interface Site extends Point {
  id: number;
  kind: SiteKind;
  /** Stripped or destroyed: nothing more to be had from it. */
  spent: boolean;
  /** For a den: what is left of it, out of DEN.hull, and the id of the ship its guns are on, if any. */
  hull: number | null;
  aim: string | null;
  /** How far along this player is with using it, from 0 to 1. */
  progress: number;
}

const between = (random: () => number, least: number, most: number): number => least + Math.floor(random() * (most - least + 1));
/** How many raiders are in a den that nobody has disturbed. */
export const denCrew = (random: () => number): number => between(random, DEN_CREW.least, DEN_CREW.most);
/** How many of those left inside come out next. */
export const denSortie = (random: () => number, inside: number): number => Math.min(inside, between(random, 1, DEN_CREW.atOnce));
/** How long until the next come out, in milliseconds. */
export const denPause = (random: () => number): number => DEN_CREW.soonestMs + random() * (DEN_CREW.latestMs - DEN_CREW.soonestMs);
