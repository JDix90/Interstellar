import type { RouteGraph } from './route.ts';

/**
 * Works out which systems a capital supplies. Supply spreads from the capital
 * across lanes and short jumps, one system to the next, through systems that
 * are `friendly` (held by the player or an ally). A `blockaded` system is
 * still reached, but passes nothing on.
 *
 * Returns each supplied system with the system its supply comes from; the
 * capital maps to null. Empty if there is no capital.
 */
export function supplyTree(
  graph: RouteGraph,
  capital: string | null,
  friendly: (system: string) => boolean,
  blockaded: (system: string) => boolean,
): Map<string, string | null> {
  const tree = new Map<string, string | null>();
  if (capital === null || !graph.index.has(capital)) return tree;
  tree.set(capital, null);
  const queue = blockaded(capital) ? [] : [capital];
  for (let head = 0; head < queue.length; head++) {
    const from = queue[head]!;
    for (const edge of graph.edges[graph.index.get(from)!]!) {
      const to = graph.ids[edge.to]!;
      if (tree.has(to) || !friendly(to)) continue;
      tree.set(to, from);
      if (!blockaded(to)) queue.push(to);
    }
  }
  return tree;
}
