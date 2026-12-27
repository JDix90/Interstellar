import type { GalaxyData, Lane, LaneKind } from './schema.ts';

/** How ships get from one system to the next: along a lane, across open space, or through a gate (see greatworks.ts). */
export type LegKind = LaneKind | 'open' | 'gate';
/** What a hop through a gate has in place of a lane's id. */
export const GATE_LANE = 'gate';

/** Travel speed in grid squares per hour. */
export const SPEED: Record<LegKind, number> = { major: 1, minor: 0.5, open: 0.15, gate: Infinity };
/** Fixed time cost of each hop, in hours. Open-space jumps need plotting. */
export const HOP_HOURS: Record<LegKind, number> = { major: 0.1, minor: 0.2, open: 0.75, gate: 2 };
/** Open-space jumps link each system to its nearest neighbours within range. */
export const OPEN_JUMP_RANGE = 2.5;
export const OPEN_JUMP_NEIGHBOURS = 6;

interface Edge {
  to: number;
  distance: number;
  hours: number;
  /** Index into graph.lanes, -1 for an open-space jump, or -2 for a gate. */
  lane: number;
}

export interface RouteGraph {
  ids: string[];
  index: Map<string, number>;
  x: Float64Array;
  y: Float64Array;
  edges: Edge[][];
  lanes: Lane[];
  /** Set if there are gates in it, which make straight lines no guide to how far off anything is. */
  gated?: boolean;
}

export interface RouteLeg {
  kind: LegKind;
  laneId: string | null;
  name: string;
  color: string | null;
  /** System ids along this leg, including both ends. */
  path: string[];
  /** Grid squares. */
  distance: number;
  hours: number;
}

export interface Route {
  from: string;
  to: string;
  legs: RouteLeg[];
  /** Every system id visited, in order. */
  path: string[];
  distance: number;
  hours: number;
  jumps: number;
}

/** Hours one hop takes: its distance at that kind of travel's speed, plus the fixed overhead. */
export const hopHours = (kind: LegKind, distance: number): number => distance / SPEED[kind] + HOP_HOURS[kind];

/** Builds the travel graph once; reuse it for every route query. */
export function buildRouteGraph(data: Pick<GalaxyData, 'systems' | 'lanes'>): RouteGraph {
  const n = data.systems.length;
  const ids = data.systems.map((s) => s.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const x = Float64Array.from(data.systems, (s) => s.gx);
  const y = Float64Array.from(data.systems, (s) => s.gy);
  const edges: Edge[][] = Array.from({ length: n }, () => []);
  const dist = (a: number, b: number) => Math.hypot(x[a]! - x[b]!, y[a]! - y[b]!);

  const link = (a: number, b: number, kind: LegKind, lane: number) => {
    const distance = dist(a, b);
    const hours = hopHours(kind, distance);
    edges[a]!.push({ to: b, distance, hours, lane });
    edges[b]!.push({ to: a, distance, hours, lane });
  };

  data.lanes.forEach((lane, laneIndex) => {
    for (let i = 0; i + 1 < lane.via.length; i++) {
      const a = index.get(lane.via[i]!);
      const b = index.get(lane.via[i + 1]!);
      if (a !== undefined && b !== undefined && a !== b) link(a, b, lane.kind, laneIndex);
    }
  });

  const linked = new Set<number>();
  for (let a = 0; a < n; a++) {
    const near: { b: number; d: number }[] = [];
    for (let b = 0; b < n; b++) {
      if (b === a) continue;
      const d = dist(a, b);
      if (d <= OPEN_JUMP_RANGE) near.push({ b, d });
    }
    near.sort((p, q) => p.d - q.d);
    for (const { b } of near.slice(0, OPEN_JUMP_NEIGHBOURS)) {
      const key = Math.min(a, b) * n + Math.max(a, b);
      if (linked.has(key)) continue;
      linked.add(key);
      link(a, b, 'open', -1);
    }
  }

  return { ids, index, x, y, edges, lanes: data.lanes };
}

/** The same graph for someone who has the use of some gates. */
export function withGates(graph: RouteGraph, gates: readonly (readonly [string, string])[]): RouteGraph {
  const known = gates.map(([a, b]) => [graph.index.get(a), graph.index.get(b)] as const).filter(([a, b]) => a !== undefined && b !== undefined && a !== b);
  if (known.length === 0) return graph;
  const edges = [...graph.edges];
  for (const [a, b] of known) {
    const distance = Math.hypot(graph.x[a!]! - graph.x[b!]!, graph.y[a!]! - graph.y[b!]!);
    for (const [from, to] of [[a!, b!], [b!, a!]] as const) edges[from] = [...edges[from]!, { to, distance, hours: hopHours('gate', distance), lane: -2 }];
  }
  return { ...graph, edges, gated: true };
}

/** What a hop's edge is called in a journey: its lane's id, or null for open space. */
export const laneOf = (graph: RouteGraph, lane: number): string | null => (lane === -2 ? GATE_LANE : lane < 0 ? null : graph.lanes[lane]!.id);

/** Minimal binary min-heap of (priority, node) pairs. */
class MinHeap {
  private readonly keys: number[] = [];
  private readonly nodes: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: number, node: number): void {
    let i = this.keys.length;
    this.keys.push(key);
    this.nodes.push(node);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent]! <= key) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number {
    const top = this.nodes[0]!;
    const lastKey = this.keys.pop()!;
    const lastNode = this.nodes.pop()!;
    if (this.keys.length > 0) {
      this.keys[0] = lastKey;
      this.nodes[0] = lastNode;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.keys.length && this.keys[l]! < this.keys[m]!) m = l;
        if (r < this.keys.length && this.keys[r]! < this.keys[m]!) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.keys[a], this.keys[b]] = [this.keys[b]!, this.keys[a]!];
    [this.nodes[a], this.nodes[b]] = [this.nodes[b]!, this.nodes[a]!];
  }
}

/**
 * Hours of travel from one system to every system, by the fastest route,
 * indexed like graph.ids. This is how anything that spreads at ship speed
 * reaches the galaxy: it arrives at each system at the origin's time plus
 * these hours. Null if the origin is unknown.
 */
export function travelHoursFrom(graph: RouteGraph, fromId: string): Float64Array | null {
  const start = graph.index.get(fromId);
  if (start === undefined) return null;
  const hours = new Float64Array(graph.ids.length).fill(Infinity);
  const done = new Uint8Array(graph.ids.length);
  const heap = new MinHeap();
  hours[start] = 0;
  heap.push(0, start);
  while (heap.size > 0) {
    const node = heap.pop();
    if (done[node]) continue;
    done[node] = 1;
    for (const edge of graph.edges[node]!) {
      const reach = hours[node]! + edge.hours;
      if (reach < hours[edge.to]!) {
        hours[edge.to] = reach;
        heap.push(reach, edge.to);
      }
    }
  }
  return hours;
}

/**
 * Fastest route between two systems (A* on travel time). Lanes are quicker
 * than open space, so routes follow them where they can. Returns null if
 * either id is unknown or they are the same system.
 *
 * Systems in `avoid` are not passed through, though the route may still start
 * or end at one. If that leaves no way through, they are ignored.
 */
export function findRoute(graph: RouteGraph, fromId: string, toId: string, avoid?: ReadonlySet<string>): Route | null {
  const start = graph.index.get(fromId);
  const goal = graph.index.get(toId);
  if (start === undefined || goal === undefined || start === goal) return null;
  const blocked = new Set<number>();
  for (const id of avoid ?? []) {
    const node = graph.index.get(id);
    if (node !== undefined && node !== start && node !== goal) blocked.add(node);
  }

  const n = graph.ids.length;
  const best = new Float64Array(n).fill(Infinity);
  const cameFrom = new Int32Array(n).fill(-1);
  const viaEdge: (Edge | null)[] = new Array<Edge | null>(n).fill(null);
  const done = new Uint8Array(n);
  const fastest = Math.max(SPEED.major, SPEED.minor, SPEED.open);
  const estimate = (a: number) => graph.gated ? 0 : Math.hypot(graph.x[a]! - graph.x[goal]!, graph.y[a]! - graph.y[goal]!) / fastest;

  const heap = new MinHeap();
  best[start] = 0;
  heap.push(estimate(start), start);
  while (heap.size > 0) {
    const node = heap.pop();
    if (done[node]) continue;
    done[node] = 1;
    if (node === goal) break;
    for (const edge of graph.edges[node]!) {
      if (blocked.has(edge.to)) continue;
      const hours = best[node]! + edge.hours;
      if (hours < best[edge.to]!) {
        best[edge.to] = hours;
        cameFrom[edge.to] = node;
        viaEdge[edge.to] = edge;
        heap.push(hours + estimate(edge.to), edge.to);
      }
    }
  }

  if (!done[goal] && blocked.size > 0) return findRoute(graph, fromId, toId);

  const legs: RouteLeg[] = [];
  if (!done[goal]) {
    // No chain of jumps connects them: cross open space directly.
    const distance = Math.hypot(graph.x[start]! - graph.x[goal]!, graph.y[start]! - graph.y[goal]!);
    legs.push({
      kind: 'open',
      laneId: null,
      name: 'Open space',
      color: null,
      path: [fromId, toId],
      distance,
      hours: hopHours('open', distance),
    });
  } else {
    const hops: { from: number; edge: Edge }[] = [];
    for (let node = goal; node !== start; node = cameFrom[node]!) {
      hops.push({ from: cameFrom[node]!, edge: viaEdge[node]! });
    }
    hops.reverse();
    let lastLane = -3;
    for (const { from, edge } of hops) {
      const lane = edge.lane >= 0 ? graph.lanes[edge.lane]! : null;
      if (edge.lane !== lastLane) {
        legs.push({
          kind: lane ? lane.kind : edge.lane === -2 ? 'gate' : 'open',
          laneId: laneOf(graph, edge.lane),
          name: lane ? lane.name : edge.lane === -2 ? 'Gate' : 'Open space',
          color: lane ? lane.color : null,
          path: [graph.ids[from]!],
          distance: 0,
          hours: 0,
        });
        lastLane = edge.lane;
      }
      const leg = legs[legs.length - 1]!;
      leg.path.push(graph.ids[edge.to]!);
      leg.distance += edge.distance;
      leg.hours += edge.hours;
    }
  }

  const path = [fromId];
  for (const leg of legs) path.push(...leg.path.slice(1));
  return {
    from: fromId,
    to: toId,
    legs,
    path,
    distance: legs.reduce((sum, leg) => sum + leg.distance, 0),
    hours: legs.reduce((sum, leg) => sum + leg.hours, 0),
    jumps: path.length - 1,
  };
}
