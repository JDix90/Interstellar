import { GRID } from './grid.ts';
import type { SystemDetail } from './system.ts';

export type Tier = 1 | 2 | 3 | 4;

export interface Region {
  id: string;
  name: string;
  /** CSS hex colour used for markers and swatches. */
  color: string;
  /**
   * Outer edge as a closed polygon of [gx, gy] points. Regions are nested and
   * listed innermost first, so each one covers its outline minus the previous.
   */
  outline: [number, number][];
}

export type LaneKind = 'major' | 'minor';

/** A travel lane through a chain of systems. Faster than open space. */
export interface Lane {
  id: string;
  name: string;
  kind: LaneKind;
  color: string;
  /** System ids in order. A loop repeats its first id at the end. */
  via: string[];
}

export interface SystemFacts {
  climate: string;
  terrain: string;
  population: string;
  economy: string;
}

export interface StarSystem {
  /** URL-safe unique id, used in deep links. */
  id: string;
  name: string;
  /** Fractional grid coordinates. */
  gx: number;
  gy: number;
  /** Height above the galactic plane, in world units. */
  h: number;
  region: string;
  /** Prominence. Tier 1 is always labelled; tier 4 only when zoomed in. */
  tier: Tier;
  sector: string;
  desc?: string;
  aliases?: string[];
  facts?: SystemFacts;
  /** Hand-authored suns and worlds. When absent, they are generated. */
  detail?: SystemDetail;
}

export interface GalaxyData {
  version: 2;
  seed: number;
  regions: Region[];
  systems: StarSystem[];
  lanes: Lane[];
}

/** Checks map data loaded from disk or the network. Throws on the first problem. */
export function validateGalaxy(input: unknown): GalaxyData {
  const fail = (msg: string): never => {
    throw new Error(`Invalid galaxy data: ${msg}`);
  };
  if (typeof input !== 'object' || input === null) fail('not an object');
  const data = input as Partial<GalaxyData>;
  if (data.version !== 2) fail(`unsupported version ${String(data.version)}`);
  if (!Array.isArray(data.regions) || data.regions.length === 0) fail('no regions');
  if (!Array.isArray(data.systems) || data.systems.length === 0) fail('no systems');

  const regionIds = new Set<string>();
  for (const r of data.regions!) {
    if (!r || typeof r.id !== 'string' || typeof r.name !== 'string') fail('bad region');
    if (!/^#[0-9a-f]{6}$/i.test(r.color)) fail(`region ${r.id} has a bad colour`);
    if (!Array.isArray(r.outline) || r.outline.length < 3) fail(`region ${r.id} has no outline`);
    if (r.outline.some((p) => !Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) {
      fail(`region ${r.id} has a bad outline point`);
    }
    regionIds.add(r.id);
  }

  const ids = new Set<string>();
  for (const s of data.systems!) {
    if (!s || typeof s.id !== 'string' || !s.id) fail('system without an id');
    if (ids.has(s.id)) fail(`duplicate system id ${s.id}`);
    ids.add(s.id);
    if (typeof s.name !== 'string' || !s.name) fail(`system ${s.id} has no name`);
    if (!Number.isFinite(s.gx) || s.gx < 0 || s.gx >= GRID.cols) fail(`system ${s.id} gx out of range`);
    if (!Number.isFinite(s.gy) || s.gy < 0 || s.gy >= GRID.rows) fail(`system ${s.id} gy out of range`);
    if (!Number.isFinite(s.h)) fail(`system ${s.id} has no height`);
    if (![1, 2, 3, 4].includes(s.tier)) fail(`system ${s.id} has a bad tier`);
    if (!regionIds.has(s.region)) fail(`system ${s.id} is in unknown region ${s.region}`);
    if (s.detail !== undefined) {
      const d = s.detail;
      if (!d || !Array.isArray(d.stars) || d.stars.length === 0) fail(`system ${s.id} detail has no stars`);
      if (!Array.isArray(d.bodies) || d.bodies.length === 0) fail(`system ${s.id} detail has no bodies`);
    }
  }

  if (!Array.isArray(data.lanes)) fail('no lanes');
  const laneIds = new Set<string>();
  for (const lane of data.lanes!) {
    if (!lane || typeof lane.id !== 'string' || !lane.id) fail('lane without an id');
    if (laneIds.has(lane.id)) fail(`duplicate lane id ${lane.id}`);
    laneIds.add(lane.id);
    if (typeof lane.name !== 'string') fail(`lane ${lane.id} has no name`);
    if (lane.kind !== 'major' && lane.kind !== 'minor') fail(`lane ${lane.id} has a bad kind`);
    if (!/^#[0-9a-f]{6}$/i.test(lane.color)) fail(`lane ${lane.id} has a bad colour`);
    if (!Array.isArray(lane.via) || lane.via.length < 2) fail(`lane ${lane.id} needs two or more systems`);
    for (const id of lane.via) if (!ids.has(id)) fail(`lane ${lane.id} visits unknown system ${id}`);
  }
  return data as GalaxyData;
}
