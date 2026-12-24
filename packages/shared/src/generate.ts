import { ECONOMIES } from './economy.ts';
import { ARMS, GALAXY_RADIUS, GRID, armAngle } from './grid.ts';
import { createRng, type Rng } from './rng.ts';
import { pointInPolygon } from './regions.ts';
import type { GalaxyData, Lane, Region, StarSystem, Tier } from './schema.ts';

/**
 * Concentric regions, from the centre outwards. `to` is the normalised radius
 * of the outer edge and `wobble` scales how irregular that edge is.
 */
const REGION_BANDS = [
  { id: 'HL', name: 'Heartlands', color: '#ffd98a', to: 0.14, wobble: 1 },
  { id: 'IR', name: 'Inner Reach', color: '#ffab7a', to: 0.32, wobble: 1 },
  { id: 'ME', name: 'Midway Expanse', color: '#7fd8c8', to: 0.56, wobble: 1 },
  { id: 'OD', name: 'Outer Drift', color: '#7fa8ff', to: 0.8, wobble: 1 },
  { id: 'FR', name: 'The Fringe', color: '#b392f0', to: 1.06, wobble: 0.3 },
];

const MAJOR_LANE_COLORS = ['#ffb86b', '#ff7f7f', '#6fb7ff', '#a5e06c', '#d59bff'];
const MAJOR_LANE_SUFFIXES = [' Run', ' Spine', ' Way', ' Corridor'];
const MINOR_LANE_COLOR = '#9fb3d8';

const ONSETS = ['b', 'br', 'c', 'ch', 'd', 'dr', 'f', 'g', 'gl', 'h', 'j', 'k', 'kr', 'l', 'm', 'n', 'p', 'qu', 'r', 's', 'sh', 'st', 't', 'th', 'tr', 'v', 'vr', 'w', 'x', 'y', 'z', 'zh', '', ''];
const NUCLEI = ['a', 'e', 'i', 'o', 'u', 'a', 'e', 'o', 'ae', 'ai', 'ei', 'ia', 'io', 'oa', 'ou', 'y'];
const CODAS = ['', '', '', '', 'n', 'r', 's', 'l', 'th', 'x', 'sh', 'm', 'nd', 'rn', 'sk', 'lt'];
const SUFFIXES = [' Prime', ' Minor', ' Major', ' II', ' III', ' IV', ' V', ' Reach', ' Station'];

/** Every terrain, and the climates that go with it. */
const CLIMATES: Record<string, string[]> = {
  'Open plains': ['Temperate', 'Mild', 'Arid', 'Stormy'],
  'Shallow seas': ['Temperate', 'Humid', 'Stormy', 'Mild'],
  'Mountain chains': ['Temperate', 'Mild', 'Stormy', 'Thin and cold'],
  'Dune fields': ['Arid', 'Scorching'],
  Rainforest: ['Humid', 'Dense and hot', 'Stormy'],
  'Ice shelves': ['Frozen', 'Thin and cold'],
  'Canyon lands': ['Arid', 'Scorching', 'Mild'],
  'Volcanic ridges': ['Scorching', 'Dense and hot', 'Stormy'],
  Archipelagos: ['Temperate', 'Humid', 'Stormy', 'Mild'],
  'City sprawl': ['Temperate', 'Mild', 'Humid', 'Arid'],
  'Salt flats': ['Arid', 'Scorching', 'Thin and cold'],
  'Fungal forest': ['Humid', 'Dense and hot', 'Mild'],
};
const TERRAINS = Object.keys(CLIMATES);
const POPULATIONS: Record<Tier, string[]> = {
  1: ['Billions', 'Tens of billions'],
  2: ['Hundreds of millions', 'Billions'],
  3: ['Millions', 'Tens of millions'],
  4: ['Thousands', 'Hundreds of thousands', 'A few outposts'],
};
const DESCRIPTORS = ['Crowded', 'Old', 'Wealthy', 'Remote', 'Contested', 'Quiet', 'Fortified', 'Busy', 'Storied'];
const KINDS: Record<Tier, string[]> = {
  1: ['capital world', 'trade capital', 'fleet anchorage'],
  2: ['port world', 'industrial world', 'crossroads system'],
  3: ['colony', 'waystation', 'mining world'],
  4: ['outpost'],
};

const TIER_TARGETS: { tier: Tier; count: number; spacing: number }[] = [
  { tier: 1, count: 30, spacing: 2.0 },
  { tier: 2, count: 65, spacing: 0.9 },
  { tier: 3, count: 65, spacing: 0.5 },
];

const round = (v: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

function makeName(rng: Rng): string {
  const syllables = rng.next() < 0.55 ? 2 : 3;
  let word = '';
  for (let i = 0; i < syllables; i++) {
    word += rng.pick(ONSETS) + rng.pick(NUCLEI);
    if (i === syllables - 1 || rng.next() < 0.25) word += rng.pick(CODAS);
  }
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function uniqueName(rng: Rng, taken: Set<string>): string {
  for (;;) {
    let name = makeName(rng);
    if (name.length < 4) continue;
    if (rng.next() < 0.12) name += rng.pick(SUFFIXES);
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
  }
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Wavy closed outlines for each region band, innermost first. */
function buildRegions(rng: Rng): Region[] {
  const steps = 120;
  const clamp = (v: number, max: number) => Math.min(max - 0.02, Math.max(0.02, v));
  return REGION_BANDS.map((band) => {
    const phase = [rng.range(0, Math.PI * 2), rng.range(0, Math.PI * 2), rng.range(0, Math.PI * 2)];
    const outline: [number, number][] = [];
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wave =
        0.06 * Math.sin(3 * a + phase[0]!) + 0.04 * Math.sin(5 * a + phase[1]!) + 0.03 * Math.sin(9 * a + phase[2]!);
      const r = band.to * GALAXY_RADIUS * (1 + band.wobble * wave);
      outline.push([
        round(clamp(GRID.cols / 2 + Math.cos(a) * r, GRID.cols), 3),
        round(clamp(GRID.rows / 2 + Math.sin(a) * r, GRID.rows), 3),
      ]);
    }
    return { id: band.id, name: band.name, color: band.color, outline };
  });
}

/**
 * Lays out the lane network: one major route along each spiral arm from a
 * central hub, one ring route, and short minor lanes between neighbours.
 */
function buildLanes(rng: Rng, systems: StarSystem[], names: Set<string>): Lane[] {
  const cx = GRID.cols / 2;
  const cy = GRID.rows / 2;
  const rOf = (s: StarSystem) => Math.hypot(s.gx - cx, s.gy - cy) / GALAXY_RADIUS;
  const stops = systems.filter((s) => s.tier <= 3);
  if (stops.length < 2) return [];

  /** Best unused stop near a target point, favouring prominent systems. */
  const nearest = (tx: number, ty: number, reach: number, used: Set<string>, minR = -1) => {
    let best: StarSystem | null = null;
    let bestScore = Infinity;
    for (const s of stops) {
      if (used.has(s.id) || rOf(s) <= minR) continue;
      const d = Math.hypot(s.gx - tx, s.gy - ty);
      if (d > reach) continue;
      const score = d + s.tier * 0.3;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    return best;
  };

  /** Drops waypoints that make a lane double back on itself. */
  const byId = new Map(systems.map((s) => [s.id, s]));
  const straighten = (via: string[]): string[] => {
    const out = via.slice();
    for (let i = 1; i + 1 < out.length; ) {
      const [a, b, c] = [byId.get(out[i - 1]!)!, byId.get(out[i]!)!, byId.get(out[i + 1]!)!];
      const ux = b.gx - a.gx;
      const uy = b.gy - a.gy;
      const vx = c.gx - b.gx;
      const vy = c.gy - b.gy;
      const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
      if (cos < -0.25) {
        out.splice(i, 1);
        i = Math.max(1, i - 1);
      } else {
        i++;
      }
    }
    return out;
  };

  const lanes: Lane[] = [];
  const laneName = () => uniqueName(rng, names).split(' ')[0]!;
  const hub = stops.reduce((a, b) => (rOf(b) < rOf(a) ? b : a));

  for (let arm = 0; arm < ARMS.count; arm++) {
    const via = [hub.id];
    const used = new Set(via);
    let lastR = rOf(hub);
    for (let r = 0.12; r <= 0.97; r += 0.065) {
      const angle = armAngle(arm, r);
      const pick = nearest(cx + Math.cos(angle) * r * GALAXY_RADIUS, cy + Math.sin(angle) * r * GALAXY_RADIUS, 1.6, used, lastR + 0.01);
      if (!pick) continue;
      via.push(pick.id);
      used.add(pick.id);
      lastR = rOf(pick);
    }
    if (via.length >= 4) {
      lanes.push({
        id: `major-${lanes.length + 1}`,
        name: laneName() + MAJOR_LANE_SUFFIXES[arm % MAJOR_LANE_SUFFIXES.length]!,
        kind: 'major',
        color: MAJOR_LANE_COLORS[lanes.length % MAJOR_LANE_COLORS.length]!,
        via: straighten(via),
      });
    }
  }

  const ring: string[] = [];
  const ringUsed = new Set<string>();
  const ringStops = 16;
  for (let k = 0; k < ringStops; k++) {
    const angle = (k / ringStops) * Math.PI * 2;
    const pick = nearest(cx + Math.cos(angle) * 0.5 * GALAXY_RADIUS, cy + Math.sin(angle) * 0.5 * GALAXY_RADIUS, 1.8, ringUsed);
    if (!pick) continue;
    ring.push(pick.id);
    ringUsed.add(pick.id);
  }
  if (ring.length >= 5) {
    lanes.push({
      id: `major-${lanes.length + 1}`,
      name: `The ${laneName()} Circuit`,
      kind: 'major',
      color: MAJOR_LANE_COLORS[lanes.length % MAJOR_LANE_COLORS.length]!,
      via: straighten([...ring, ring[0]!]),
    });
  }

  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const taken = new Set<string>();
  for (const lane of lanes) {
    for (let i = 0; i + 1 < lane.via.length; i++) taken.add(pairKey(lane.via[i]!, lane.via[i + 1]!));
  }
  let minors = 0;
  for (const a of stops) {
    const near = stops
      .filter((b) => b !== a)
      .map((b) => ({ b, d: Math.hypot(a.gx - b.gx, a.gy - b.gy) }))
      .filter((n) => n.d <= 2.4)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2);
    for (const { b } of near) {
      const key = pairKey(a.id, b.id);
      if (taken.has(key) || minors >= 140) continue;
      taken.add(key);
      minors++;
      lanes.push({ id: `minor-${minors}`, name: `${a.name} to ${b.name}`, kind: 'minor', color: MINOR_LANE_COLOR, via: [a.id, b.id] });
    }
  }
  return lanes;
}

interface Point {
  gx: number;
  gy: number;
  rNorm: number;
  angle: number;
}

/** Scatters points across spiral arms, a central bulge and a thin disc. */
function placePoints(rng: Rng, count: number): Point[] {
  const centre = { x: GRID.cols / 2, y: GRID.rows / 2 };
  const minGap = 0.12;
  const points: Point[] = [];
  let attempts = 0;
  while (points.length < count && attempts < count * 200) {
    attempts++;
    const roll = rng.next();
    let rNorm: number;
    let angle: number;
    if (roll < 0.62) {
      rNorm = 0.08 + 0.92 * Math.pow(rng.next(), 0.75);
      angle = armAngle(rng.int(ARMS.count), rNorm) + rng.gauss() * 0.22 * (1.1 - 0.5 * rNorm);
    } else if (roll < 0.76) {
      rNorm = Math.min(0.2, Math.abs(rng.gauss()) * 0.07);
      angle = rng.range(0, Math.PI * 2);
    } else {
      rNorm = Math.sqrt(rng.next());
      angle = rng.range(0, Math.PI * 2);
    }
    const r = rNorm * GALAXY_RADIUS;
    const gx = centre.x + Math.cos(angle) * r;
    const gy = centre.y + Math.sin(angle) * r;
    if (gx < 0.5 || gx > GRID.cols - 0.5 || gy < 0.5 || gy > GRID.rows - 0.5) continue;
    if (points.some((p) => Math.hypot(p.gx - gx, p.gy - gy) < minGap)) continue;
    points.push({ gx, gy, rNorm, angle });
  }
  return points;
}

/** Spreads the prominent tiers apart so their labels do not pile up. */
function assignTiers(rng: Rng, points: Point[]): Tier[] {
  const tiers: Tier[] = points.map(() => 4);
  const order = points.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const chosen: number[] = [];
  for (const { tier, count, spacing } of TIER_TARGETS) {
    let placed = 0;
    for (const i of order) {
      if (placed >= count) break;
      if (tiers[i] !== 4) continue;
      const p = points[i]!;
      if (chosen.some((c) => Math.hypot(points[c]!.gx - p.gx, points[c]!.gy - p.gy) < spacing)) continue;
      tiers[i] = tier;
      chosen.push(i);
      placed++;
    }
  }
  return tiers;
}

/**
 * Builds an original galaxy from a seed. The same seed always gives the same
 * map, so the client and a future game server can agree on it.
 */
export function generateGalaxy(seed: number, count = 800): GalaxyData {
  const rng = createRng(seed);
  // Regions and lanes draw from their own stream so the systems stay the same
  // if either is retuned.
  const layoutRng = createRng(seed ^ 0x9e3779b9);
  const regions = buildRegions(layoutRng);
  const points = placePoints(rng, count);
  const tiers = assignTiers(rng, points);

  const names = new Set<string>();
  const wedges = 8;
  const sectorNames = REGION_BANDS.map(() =>
    Array.from({ length: wedges }, () => `${uniqueName(rng, names).split(' ')[0]} Sector`),
  );

  const ids = new Set<string>();
  const systems: StarSystem[] = points.map((p, i) => {
    const tier = tiers[i]!;
    const gx = round(p.gx, 3);
    const gy = round(p.gy, 3);
    const inside = regions.findIndex((r) => pointInPolygon(gx, gy, r.outline));
    const band = inside < 0 ? regions.length - 1 : inside;
    const region = regions[band]!;
    const turn = ((p.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const sector = sectorNames[band]![Math.floor((turn / (Math.PI * 2)) * wedges) % wedges]!;

    const name = uniqueName(rng, names);
    let id = slug(name);
    for (let n = 2; ids.has(id); n++) id = `${slug(name)}-${n}`;
    ids.add(id);

    const thickness = 0.4 + 2.2 * Math.max(0, 1 - p.rNorm * 1.6);
    const system: StarSystem = {
      id,
      name,
      gx,
      gy,
      h: round(rng.gauss() * thickness * 0.5, 2),
      region: region.id,
      tier,
      sector,
    };

    const economy = rng.pick(ECONOMIES);
    const weather = rng.next();
    const terrain = rng.pick(TERRAINS);
    const climates = CLIMATES[terrain]!;
    system.facts = {
      climate: climates[Math.floor(weather * climates.length)]!,
      terrain,
      population: rng.pick(POPULATIONS[tier]),
      economy,
    };
    if (tier < 4) {
      system.desc = `${rng.pick(DESCRIPTORS)} ${rng.pick(KINDS[tier])} in the ${sector}. Main industry: ${economy.toLowerCase()}.`;
    }
    return system;
  });

  // Most prominent first, so label placement and search ties favour them.
  systems.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));

  const lanes = buildLanes(layoutRng, systems, names);

  return { version: 2, seed, regions, systems, lanes };
}
