import { GREAT_ID, HAVEN_RADIUS, ORBIT, PART_KINDS, RING_ID, STATION_KINDS, WORLD_SIZE, greatPost, relicKind, systemDetail, workKindsAt, workPost, worldPost, type Relic, type StarSystem } from '@galaxy/shared';
import type { GameStore } from './store.ts';

// Where a relic stands in the system it rests at, and what is said of it. It
// is only ever looked at: nobody can fire on one, and ships fly past it, so
// the server has no need to know where it is.

/** How far out they stand, in field units: just inside the haven, clear of what is built in it. */
const OUT = [70, 62, HAVEN_RADIUS + 4];
const places = new Map<string, { x: number; y: number }>();

/** Where a relic stands in a system: the same place every time, for a given map, as clear as can be of worlds and of anything that could be built. */
export function relicPost(seed: number, system: StarSystem): { x: number; y: number } {
  const key = `${seed}|${system.id}`;
  let place = places.get(key);
  if (!place) {
    const detail = systemDetail(seed, system);
    const suns = worldPost(detail, detail.bodies.findIndex((body) => body.main));
    const taken = [
      { ...suns, r: 12 },
      ...detail.bodies.map((body, i) => ({ ...worldPost(detail, i), r: body.radius * WORLD_SIZE + 8 })),
      ...detail.bodies.flatMap((_, body) => workKindsAt(seed, system, body).map((kind) => ({ ...workPost(seed, system, { body, kind }), r: 0 }))),
      ...[...STATION_KINDS, ...PART_KINDS].map((kind) => ({ ...workPost(seed, system, { body: ORBIT, kind }), r: 3 })),
      ...[GREAT_ID, RING_ID].map((id) => ({ ...greatPost(seed, system, id), r: 6 })),
    ];
    let best = -Infinity;
    for (const out of OUT) {
      for (let i = 0; i < 48; i++) {
        const at = { x: Math.cos((i / 24) * Math.PI) * out, y: Math.sin((i / 24) * Math.PI) * out };
        const room = Math.min(...taken.map((other) => Math.hypot(other.x - at.x, other.y - at.y) - other.r));
        if (room > best + 0.5) [best, place] = [room, at];
      }
    }
    places.set(key, place!);
  }
  return place!;
}

/** Who has the use of a relic that rests at a system, as a sentence. */
export function wielderText(store: GameStore, relic: Relic): string {
  const wielder = store.wielderOf(relic);
  if (wielder !== null) return wielder === store.you ? 'You wield it.' : `${store.players.get(wielder)?.name ?? 'Another pilot'} wields it.`;
  return store.holdings.has(relic.at) ? 'This system has gone dark, so nobody wields it.' : 'Nobody holds this system, so nobody wields it.';
}

/** What the card of a relic says. */
export function relicFacts(store: GameStore, relic: Relic): { title: string; lore: string; effect: string; whose: string; mine: boolean } {
  const { name, lore, effect } = relicKind(relic.id);
  const wielder = store.wielderOf(relic);
  const mine = wielder !== null && wielder === store.you;
  return { title: name, lore, effect, whose: mine ? 'You wield it.' : `${wielder === null ? '' : `${wielderText(store, relic)} `}Hold this system, supplied, and it is yours.`, mine };
}

