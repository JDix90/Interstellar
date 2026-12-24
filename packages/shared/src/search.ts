import { parseGridLabel } from './grid.ts';
import type { StarSystem } from './schema.ts';

const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Lower is better; -1 means no match. */
function score(name: string, query: string): number {
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.split(' ').some((word) => word.startsWith(query))) return 2;
  if (name.includes(query)) return 3;
  return -1;
}

/**
 * Finds systems by name, alias or grid square ("K-12"). Results are ranked by
 * match quality, then prominence, then name.
 */
export function searchSystems(systems: readonly StarSystem[], rawQuery: string, limit = 8): StarSystem[] {
  const query = normalise(rawQuery);
  if (!query) return [];

  const square = parseGridLabel(rawQuery);
  const ranked: { system: StarSystem; rank: number }[] = [];
  for (const system of systems) {
    let rank = score(normalise(system.name), query);
    for (const alias of system.aliases ?? []) {
      const aliasRank = score(normalise(alias), query);
      if (aliasRank >= 0 && (rank < 0 || aliasRank + 0.5 < rank)) rank = aliasRank + 0.5;
    }
    if (square && Math.floor(system.gx) === square.col && Math.floor(system.gy) === square.row) {
      rank = rank < 0 ? 4 : rank;
    }
    if (rank >= 0) ranked.push({ system, rank });
  }

  ranked.sort(
    (a, b) => a.rank - b.rank || a.system.tier - b.system.tier || a.system.name.localeCompare(b.system.name),
  );
  return ranked.slice(0, limit).map((r) => r.system);
}
