import * as THREE from 'three';
import { DEFAULT_LIVERY, HULL_PAINTS, MARKS, RAIDERS, TRIM_PAINTS, type Fit, type RaiderCraft, type RaiderKind, type GreatKind, type Livery, type RelicPower, type SiteKind, type WorkKind, type WardenKind } from '@galaxy/shared';

// Everything that flies or stands in a system, built from simple solids:
// matte hulls with lit trim, in the manner of Pyxis. Shapes are made in code
// and shared by everything of a kind, so there are no model files to load.
//
// A model points along +x with +y up, and is about 2 units long.

/** What a face of a model is made of, which decides how it is coloured and lit. */
const HULL = 0; // the owner's paint
const PLATE = 1; // the same, darker
const TRIM = 2; // lit, in the trim's colour
const PILOT = 3; // lit, in the colour of whoever owns it
const ENGINE = 4; // lit as hard as the engine burns, in that colour
const METAL = 5; // bare dark metal
const GLASS = 6;
type Part = typeof HULL | typeof PLATE | typeof TRIM | typeof PILOT | typeof ENGINE | typeof METAL | typeof GLASS;

type V3 = readonly [number, number, number];
/** One cross-section of a hull: how far along it is, its half width, and how far it goes up and down. */
type Section = readonly [x: number, w: number, top: number, bottom: number];

class Kit {
  private readonly at: number[] = [];
  private readonly part: number[] = [];

  tri(a: V3, b: V3, c: V3, part: Part): this {
    this.at.push(...a, ...b, ...c);
    this.part.push(part, part, part);
    return this;
  }

  quad(a: V3, b: V3, c: V3, d: V3, part: Part): this {
    return this.tri(a, b, c, part).tri(a, c, d, part);
  }

  /** A hull through a row of six-sided cross-sections. `shoulder` is how wide its top and bottom are, as a share of its width. */
  loft(sections: readonly Section[], part: Part, shoulder = 0.5, z = 0, y = 0): this {
    const rings = sections.map(([x, w, top, bottom]): V3[] => [
      [x, y, z + w], [x, y + top, z + w * shoulder], [x, y + top, z - w * shoulder],
      [x, y, z - w], [x, y - bottom, z - w * shoulder], [x, y - bottom, z + w * shoulder],
    ]);
    for (let i = 1; i < rings.length; i++) {
      const [p, q] = [rings[i - 1]!, rings[i]!];
      for (let j = 0; j < 6; j++) this.quad(p[j]!, q[j]!, q[(j + 1) % 6]!, p[(j + 1) % 6]!, part);
    }
    for (const ring of [rings[0]!, rings.at(-1)!]) for (let j = 1; j < 5; j++) this.tri(ring[0]!, ring[j]!, ring[j + 1]!, part);
    return this;
  }

  /** A flat plate: an outline seen from above, whose corners must all be in sight of the first. `lean` raises it with distance from the middle. */
  plate(outline: readonly (readonly [x: number, z: number])[], y: number, thick: number, part: Part, lean = 0): this {
    const up = outline.map(([x, z]): V3 => [x, y + thick / 2 + Math.abs(z) * lean, z]);
    const down = outline.map(([x, z]): V3 => [x, y - thick / 2 + Math.abs(z) * lean, z]);
    for (let i = 1; i < outline.length - 1; i++) this.tri(up[0]!, up[i]!, up[i + 1]!, part).tri(down[0]!, down[i]!, down[i + 1]!, part);
    outline.forEach((_, i) => {
      const j = (i + 1) % outline.length;
      this.quad(up[i]!, up[j]!, down[j]!, down[i]!, part);
    });
    return this;
  }

  /** The same plate on both sides. */
  wings(outline: readonly (readonly [number, number])[], y: number, thick: number, part: Part, lean = 0): this {
    return this.plate(outline, y, thick, part, lean).plate(outline.map(([x, z]) => [x, -z] as const), y, thick, part, lean);
  }

  /** A box round a middle, turned by `yaw` about the vertical and `roll` about its length. */
  box([x, y, z]: V3, [sx, sy, sz]: V3, part: Part, yaw = 0, roll = 0): this {
    const corner = (a: number, b: number, c: number): V3 => {
      const [px, py0, pz0] = [(a * sx) / 2, (b * sy) / 2, (c * sz) / 2];
      const [py, pz] = [py0 * Math.cos(roll) - pz0 * Math.sin(roll), py0 * Math.sin(roll) + pz0 * Math.cos(roll)];
      return [x + px * Math.cos(yaw) - pz * Math.sin(yaw), y + py, z + px * Math.sin(yaw) + pz * Math.cos(yaw)];
    };
    const c = [corner(-1, -1, -1), corner(1, -1, -1), corner(1, 1, -1), corner(-1, 1, -1), corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)];
    for (const [i, j, k, l] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]] as const) this.quad(c[i]!, c[j]!, c[k]!, c[l]!, part);
    return this;
  }

  /** The same box on both sides. */
  pair([x, y, z]: V3, size: V3, part: Part, yaw = 0, roll = 0): this {
    return this.box([x, y, z], size, part, yaw, roll).box([x, y, -z], size, part, -yaw, -roll);
  }

  /** A round bar along x, or upright. Its two ends can differ in radius. */
  tube([x, y, z]: V3, length: number, r0: number, r1: number, part: Part, upright = false, sides = 8): this {
    const point = (end: number, i: number): V3 => {
      const a = (i / sides) * Math.PI * 2;
      const [r, l] = [end ? r1 : r0, (end - 0.5) * length];
      return upright ? [x + Math.cos(a) * r, y + l, z + Math.sin(a) * r] : [x + l, y + Math.cos(a) * r, z + Math.sin(a) * r];
    };
    for (let i = 0; i < sides; i++) {
      this.quad(point(0, i), point(1, i), point(1, i + 1), point(0, i + 1), part);
      for (const end of [0, 1]) this.tri(point(end, 0), point(end, i), point(end, i + 1), part);
    }
    return this;
  }

  /** A faceted ball, stretched to its half sizes. `rough` moves its corners about, for rocks. */
  ball([x, y, z]: V3, [rx, ry, rz]: V3, part: Part, around = 8, rough = 0): this {
    const rows = Math.max(3, around >> 1);
    const point = (row: number, i: number): V3 => {
      const [v, a] = [(row / rows) * Math.PI, ((i % around) / around) * Math.PI * 2];
      const k = 1 + rough * Math.sin(row * 12.9 + (i % around) * 78.2 * (row % rows ? 1 : 0));
      return [x + Math.sin(v) * Math.cos(a) * rx * k, y + Math.cos(v) * ry * k, z + Math.sin(v) * Math.sin(a) * rz * k];
    };
    for (let row = 0; row < rows; row++) for (let i = 0; i < around; i++) this.quad(point(row, i), point(row, i + 1), point(row + 1, i + 1), point(row + 1, i), part);
    return this;
  }

  /** A ring lying flat. */
  ring([x, y, z]: V3, radius: number, thick: number, part: Part, around = 20, from = 0, to = Math.PI * 2): this {
    const corner = (i: number, r: number, up: number): V3 => {
      const a = from + (i / around) * (to - from);
      return [x + Math.cos(a) * (radius + r * thick), y + up * thick, z + Math.sin(a) * (radius + r * thick)];
    };
    const square = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const;
    for (let i = 0; i < around; i++) {
      square.forEach(([r, up], j) => {
        const [r2, up2] = square[(j + 1) % 4]!;
        this.quad(corner(i, r, up), corner(i + 1, r, up), corner(i + 1, r2, up2), corner(i, r2, up2), part);
      });
    }
    return this;
  }

  done(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    return geometry;
  }
}

// --- Pilots' ships -----------------------------------------------------------
// Each kind can be told from its outline alone, whatever it is painted: a dart
// with two prongs, a needle with swept wings, one long rail, a slab behind
// shields, and a round hull in a ring.

/** Where fins go on each kind: how far back, how high, how far out, and how big. */
const FIN_SPOT: Record<Fit, readonly [x: number, y: number, z: number, size: number]> = {
  cutter: [-0.55, 0.12, 0.2, 1],
  runner: [-0.7, 0.1, 0.16, 0.9],
  lance: [-0.7, 0.15, 0.24, 1],
  bulwark: [-0.7, 0.26, 0.5, 1.15],
  tender: [-0.6, 0.24, 0.28, 0.95],
  rigger: [-0.8, 0.2, 0.2, 0.9],
  flagship: [-1.05, 0.34, 0.3, 1.1],
};

const SHIPS: Record<Fit, (kit: Kit) => void> = {
  cutter: (k) => {
    k.loft([[1.12, 0.03, 0.02, 0.02], [0.55, 0.19, 0.1, 0.07], [0, 0.3, 0.17, 0.1], [-0.62, 0.27, 0.15, 0.09], [-0.84, 0.18, 0.1, 0.06]], HULL);
    k.wings([[0.2, 0.22], [-0.36, 0.8], [-0.78, 0.86], [-0.62, 0.2]], 0, 0.06, HULL, -0.06);
    k.wings([[-0.42, 0.8], [-0.84, 0.92], [-0.84, 0.84], [-0.52, 0.76]], 0.02, 0.09, PILOT, -0.06);
    k.loft([[0.62, 0.05, 0.02, 0], [0.38, 0.11, 0.09, 0], [0.05, 0.08, 0.05, 0]], GLASS, 0.5, 0, 0.1);
    k.box([-0.32, 0.17, 0], [0.62, 0.04, 0.08], TRIM);
    k.pair([0.28, 0, 0.5], [0.95, 0.09, 0.1], PLATE).pair([-0.12, 0, 0.4], [0.24, 0.07, 0.24], PLATE).pair([0.8, 0, 0.5], [0.14, 0.1, 0.09], TRIM);
    k.box([-0.88, 0.02, 0], [0.12, 0.12, 0.3], ENGINE);
  },
  runner: (k) => {
    k.loft([[1.4, 0.02, 0.01, 0.01], [0.6, 0.12, 0.08, 0.05], [-0.2, 0.17, 0.12, 0.07], [-0.85, 0.12, 0.09, 0.05]], HULL);
    k.wings([[0.12, 0.12], [-0.78, 0.94], [-1.02, 0.98], [-0.66, 0.12]], 0, 0.045, HULL, 0.08);
    k.wings([[-0.74, 0.92], [-1.12, 1.06], [-1.06, 0.92]], 0, 0.07, PILOT, 0.08);
    k.loft([[0.78, 0.03, 0.02, 0], [0.5, 0.075, 0.07, 0], [0.16, 0.05, 0.03, 0]], GLASS, 0.5, 0, 0.07);
    k.wings([[0, 0.25], [-0.62, 0.8], [-0.7, 0.78], [-0.16, 0.25]], 0.035, 0.03, TRIM, 0.08);
    k.tube([-0.62, 0, 0.27], 0.72, 0.1, 0.12, PLATE).tube([-0.62, 0, -0.27], 0.72, 0.1, 0.12, PLATE);
    k.tube([-1, 0, 0.27], 0.08, 0.1, 0.1, ENGINE).tube([-1, 0, -0.27], 0.08, 0.1, 0.1, ENGINE);
    // The dish it sees far with.
    k.box([-0.32, 0.17, 0], [0.05, 0.14, 0.05], METAL).ball([-0.32, 0.28, 0], [0.09, 0.06, 0.09], TRIM);
  },
  lance: (k) => {
    k.box([0.55, 0.02, 0], [2, 0.13, 0.13], PLATE).box([1.62, 0.02, 0], [0.2, 0.1, 0.1], TRIM);
    k.wings([[1.4, 0.07], [1.1, 0.15], [0.2, 0.15], [0.2, 0.07]], 0.02, 0.05, METAL);
    for (const x of [0.2, 0.62, 1.04]) k.box([x, 0.02, 0], [0.1, 0.22, 0.26], TRIM);
    k.loft([[0.28, 0.14, 0.1, 0.08], [-0.1, 0.33, 0.2, 0.12], [-0.7, 0.36, 0.2, 0.13], [-0.96, 0.22, 0.13, 0.09]], HULL);
    k.wings([[-0.08, 0.3], [-0.42, 0.66], [-1, 0.66], [-0.8, 0.28]], 0, 0.09, HULL);
    k.pair([-0.68, 0, 0.7], [0.76, 0.16, 0.12], PLATE).pair([-0.68, 0.09, 0.7], [0.6, 0.03, 0.06], PILOT);
    k.loft([[-0.02, 0.08, 0.03, 0], [-0.24, 0.13, 0.08, 0], [-0.5, 0.1, 0.05, 0]], GLASS, 0.5, 0, 0.17);
    k.tube([-1, 0.02, 0], 0.12, 0.17, 0.15, ENGINE);
  },
  bulwark: (k) => {
    k.loft([[0.72, 0.36, 0.14, 0.12], [0.35, 0.62, 0.26, 0.2], [-0.6, 0.66, 0.28, 0.22], [-0.95, 0.46, 0.2, 0.15]], HULL, 0.66);
    // Shields across its bows, and one on each shoulder.
    k.box([0.98, 0.04, 0], [0.1, 0.42, 0.72], PLATE).box([1.04, 0.04, 0], [0.03, 0.3, 0.56], TRIM);
    k.pair([0.78, 0.04, 0.62], [0.1, 0.42, 0.62], PLATE, 0.62).pair([0.83, 0.04, 0.66], [0.03, 0.28, 0.46], TRIM, 0.62);
    k.pair([-0.18, 0.04, 0.78], [1, 0.34, 0.12], PLATE).pair([-0.18, 0.04, 0.85], [0.7, 0.1, 0.03], PILOT);
    k.pair([0.1, 0.32, 0.3], [0.34, 0.14, 0.26], PLATE).pair([0.42, 0.34, 0.3], [0.42, 0.06, 0.07], METAL);
    k.box([-0.46, 0.34, 0], [0.42, 0.16, 0.36], PLATE).box([-0.28, 0.38, 0], [0.1, 0.07, 0.3], GLASS);
    for (const z of [0.36, 0.13, -0.13, -0.36]) k.tube([-0.98, 0, z], 0.12, 0.11, 0.09, ENGINE);
  },
  tender: (k) => {
    k.loft([[0.82, 0.14, 0.12, 0.1], [0.5, 0.32, 0.24, 0.18], [-0.35, 0.36, 0.26, 0.2], [-0.8, 0.22, 0.16, 0.12]], HULL, 0.62);
    k.ring([-0.02, 0, 0], 0.84, 0.07, PLATE, 24).ring([-0.02, 0.055, 0], 0.84, 0.035, TRIM, 24);
    k.box([-0.02, 0, 0], [0.12, 0.08, 1.6], PLATE);
    // Two arms it works with, and lamps to work by.
    k.pair([0.86, -0.02, 0.24], [0.62, 0.07, 0.07], METAL, -0.12).pair([1.18, -0.02, 0.2], [0.12, 0.1, 0.1], TRIM);
    k.box([0.12, 0.27, 0], [0.44, 0.03, 0.12], PILOT).box([0.12, 0.27, 0], [0.13, 0.035, 0.42], PILOT);
    k.loft([[0.76, 0.08, 0.05, 0], [0.54, 0.15, 0.1, 0], [0.38, 0.12, 0.03, 0]], GLASS, 0.6, 0, 0.16);
    k.pair([-0.5, 0, 0.42], [0.5, 0.2, 0.18], PLATE);
    k.tube([-0.82, 0, 0.42], 0.12, 0.09, 0.08, ENGINE).tube([-0.82, 0, -0.42], 0.12, 0.09, 0.08, ENGINE);
  },
  // A cab over an open frame full of girders, with two cranes out ahead of it and lamps to work by.
  rigger: (k) => {
    k.loft([[0.42, 0.16, 0.12, 0.1], [0.18, 0.3, 0.24, 0.16], [-0.12, 0.3, 0.24, 0.16], [-0.24, 0.22, 0.18, 0.13]], HULL, 0.62);
    k.loft([[0.4, 0.1, 0.06, 0], [0.2, 0.2, 0.12, 0], [0.04, 0.16, 0.04, 0]], GLASS, 0.6, 0, 0.16);
    k.pair([-0.62, 0.12, 0.42], [0.96, 0.07, 0.07], PLATE).pair([-0.62, -0.16, 0.42], [0.96, 0.07, 0.07], PLATE);
    for (const x of [-0.26, -0.66, -1.06]) k.box([x, -0.16, 0], [0.07, 0.07, 0.84], PLATE).pair([x, -0.02, 0.42], [0.06, 0.28, 0.06], METAL);
    // What it builds with.
    for (const z of [-0.2, 0, 0.2]) k.box([-0.64, -0.04, z], [0.78, 0.12, 0.13], z === 0 ? TRIM : METAL);
    k.pair([0.72, 0, 0.44], [0.86, 0.08, 0.08], TRIM, -0.1).pair([1.12, -0.1, 0.36], [0.08, 0.22, 0.08], METAL).pair([1.2, 0.02, 0.36], [0.2, 0.1, 0.1], PILOT);
    k.box([-0.02, 0.3, 0], [0.24, 0.05, 0.5], PILOT);
    k.tube([-1.1, 0, 0.42], 0.14, 0.12, 0.1, ENGINE).tube([-1.1, 0, -0.42], 0.14, 0.12, 0.1, ENGINE);
  },
  // A long prow, a hull like a city block with turrets down both sides, and a tower.
  flagship: (k) => {
    k.loft([[1.95, 0.05, 0.05, 0.04], [1.2, 0.26, 0.17, 0.12], [0.45, 0.36, 0.26, 0.18], [-0.7, 0.42, 0.3, 0.22], [-1.35, 0.34, 0.22, 0.17]], HULL, 0.62);
    k.wings([[0.35, 0.34], [-0.05, 0.86], [-1.2, 0.92], [-1.05, 0.38]], -0.03, 0.16, HULL);
    k.pair([-0.62, 0.07, 0.82], [1, 0.05, 0.1], PILOT).box([0.85, 0.2, 0], [1, 0.05, 0.12], TRIM).pair([-0.55, 0.06, 0.6], [0.8, 0.03, 0.07], TRIM);
    for (const [x, z] of [[0.62, 0.34], [0.05, 0.5], [-0.4, 0.7], [-0.9, 0.7]] as const) k.pair([x, 0.12, z], [0.2, 0.13, 0.2], PLATE).pair([x + 0.2, 0.15, z], [0.32, 0.05, 0.05], METAL);
    k.box([-0.5, 0.4, 0], [0.62, 0.26, 0.4], PLATE).box([-0.42, 0.62, 0], [0.36, 0.22, 0.26], HULL).box([-0.23, 0.64, 0], [0.03, 0.1, 0.24], GLASS).box([-0.52, 0.86, 0], [0.05, 0.3, 0.05], METAL);
    for (const z of [0.62, 0.22, -0.22, -0.62]) k.tube([-1.38, 0, z], 0.16, 0.14, 0.12, ENGINE);
  },
};

/** Fins, of one of the kinds there are, fixed to the back of a ship. */
function addFins(k: Kit, fit: Fit, fins: string): void {
  const [x, y, z, s] = FIN_SPOT[fit];
  const upright = (z0: number, z1: number) => {
    // An upright blade: from its foot at z0 to its tip at z1.
    const at = (dx: number, dy: number, dz: number): V3 => [x + dx * s, y + dy * s, dz];
    for (const t of [-0.025, 0.025]) k.quad(at(0.28, 0, z0 + t), at(-0.18, 0.46, z1 + t), at(-0.36, 0.46, z1 + t), at(-0.2, 0, z0 + t), HULL);
    k.quad(at(0.28, 0, z0 - 0.025), at(-0.18, 0.46, z1 - 0.025), at(-0.18, 0.46, z1 + 0.025), at(0.28, 0, z0 + 0.025), HULL);
    k.quad(at(-0.14, 0.4, z1 - 0.03), at(-0.18, 0.48, z1 - 0.03), at(-0.4, 0.48, z1 + 0.03), at(-0.36, 0.4, z1 + 0.03), TRIM);
  };
  if (fins === 'twin') {
    upright(z, z + 0.34 * s);
    upright(-z, -z - 0.34 * s);
  } else if (fins === 'crest') {
    // Topped with a bar, so that it shows from above.
    upright(0, 0);
    k.wings([[x - 0.14 * s, 0], [x - 0.36 * s, 0.4 * s], [x - 0.5 * s, 0.4 * s], [x - 0.38 * s, 0]], y + 0.47 * s, 0.05, HULL);
    k.wings([[x - 0.33 * s, 0.36 * s], [x - 0.38 * s, 0.48 * s], [x - 0.54 * s, 0.48 * s], [x - 0.5 * s, 0.36 * s]], y + 0.47 * s, 0.07, TRIM);
  }
  else if (fins === 'blades') {
    k.wings([[x + 0.12 * s, z], [x - 0.5 * s, z + 0.42 * s], [x - 0.62 * s, z + 0.4 * s], [x - 0.24 * s, z]], y - 0.06, 0.05, HULL, 0.3);
    k.wings([[x - 0.4 * s, z + 0.35 * s], [x - 0.7 * s, z + 0.48 * s], [x - 0.6 * s, z + 0.36 * s]], y - 0.05, 0.06, TRIM, 0.3);
  }
}

// --- Everything else -----------------------------------------------------------

const spokes = (count: number, build: (angle: number) => void) => {
  for (let i = 0; i < count; i++) build((i / count) * Math.PI * 2);
};

const WARDEN: Record<WardenKind, (kit: Kit) => void> = {
  // A rotor of dark vanes round a lit core.
  sentry: (k) => {
    k.ball([0, 0, 0], [0.34, 0.34, 0.34], TRIM, 10);
    spokes(5, (a) => {
      k.box([Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74], [0.95, 0.16, 0.2], HULL, a);
      k.box([Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], [0.1, 0.12, 0.12], TRIM, a);
    });
    k.ring([0, 0, 0], 0.56, 0.06, PLATE, 15);
  },
  // An armoured drum.
  hulk: (k) => {
    k.tube([0, 0, 0], 0.5, 1.15, 1.15, HULL, true, 6).tube([0, 0.32, 0], 0.18, 0.9, 0.6, PLATE, true, 6).tube([0, 0.44, 0], 0.08, 0.36, 0.3, TRIM, true, 6);
    spokes(6, (a) => k.box([Math.cos(a + Math.PI / 6) * 1.06, 0, Math.sin(a + Math.PI / 6) * 1.06], [0.16, 0.62, 0.7], PLATE, a + Math.PI / 6));
    spokes(6, (a) => k.box([Math.cos(a + Math.PI / 6) * 1.16, 0, Math.sin(a + Math.PI / 6) * 1.16], [0.04, 0.08, 0.5], TRIM, a + Math.PI / 6));
  },
  // A ray, all wing.
  skimmer: (k) => {
    k.loft([[1.1, 0.04, 0.03, 0.03], [0.4, 0.26, 0.14, 0.08], [-0.3, 0.2, 0.12, 0.07], [-1.3, 0.02, 0.02, 0.02]], HULL);
    k.wings([[0.6, 0.15], [-0.3, 1.06], [-0.86, 1.2], [-0.35, 0.18]], 0, 0.06, HULL, -0.14);
    k.wings([[0.44, 0.34], [-0.3, 1.08], [-0.38, 1.02], [0.24, 0.36]], 0.035, 0.03, TRIM, -0.14);
    k.pair([0.62, 0.08, 0.1], [0.2, 0.05, 0.05], TRIM);
  },
  // An eye behind a very long barrel.
  longeye: (k) => {
    k.ball([-0.3, 0, 0], [0.6, 0.5, 0.6], HULL, 10).ring([-0.3, 0, 0], 0.72, 0.07, PLATE, 18);
    k.box([0.85, 0, 0], [1.7, 0.13, 0.13], PLATE).box([1.74, 0, 0], [0.12, 0.16, 0.16], TRIM);
    k.box([1.1, 0, 0], [0.08, 0.1, 0.62], METAL).ball([0.2, 0, 0], [0.2, 0.24, 0.24], TRIM);
    k.box([-0.95, 0, 0], [0.4, 0.5, 0.05], PLATE).box([-0.95, 0, 0], [0.4, 0.05, 0.5], PLATE);
  },
  // A claw, open towards its prey.
  lurker: (k) => {
    k.loft([[0.15, 0.3, 0.2, 0.14], [-0.4, 0.46, 0.26, 0.18], [-0.95, 0.16, 0.1, 0.08]], HULL);
    k.wings([[-0.5, 0.35], [0.05, 0.88], [1.12, 0.62], [0.42, 0.56], [0.1, 0.25]], 0, 0.14, HULL).wings([[0.5, 0.61], [1.14, 0.62], [0.55, 0.52]], 0.02, 0.1, TRIM);
    k.wings([[-0.5, 0.4], [-0.9, 0.95], [-1.05, 0.9], [-0.75, 0.3]], 0, 0.08, PLATE);
    k.ball([0.18, 0.05, 0], [0.12, 0.12, 0.2], TRIM);
  },
};

const OTHERS = {
  // A dart with hooks for wings, flown by nobody respectable.
  raider: (k: Kit) => {
    k.loft([[1.05, 0.04, 0.03, 0.03], [0.1, 0.26, 0.15, 0.1], [-0.7, 0.18, 0.11, 0.08]], HULL);
    k.wings([[0.05, 0.2], [0.24, 0.98], [0.02, 1.02], [-0.82, 0.5], [-0.5, 0.15]], 0, 0.07, HULL, 0.12);
    k.wings([[0.16, 0.8], [0.46, 1.06], [0.02, 1.04]], 0, 0.09, TRIM, 0.12);
    k.ball([0.42, 0.1, 0], [0.16, 0.07, 0.09], TRIM).box([-0.2, 0.18, 0.06], [0.5, 0.1, 0.12], METAL).box([-0.74, 0, 0], [0.12, 0.12, 0.26], ENGINE);
  },
  // Hardly more than an engine with two long hooks.
  'raider-darter': (k: Kit) => {
    k.loft([[1.15, 0.03, 0.03, 0.03], [0.1, 0.16, 0.12, 0.08], [-0.8, 0.12, 0.09, 0.07]], HULL);
    k.wings([[-0.1, 0.12], [0.62, 0.5], [0.5, 0.58], [-0.6, 0.42], [-0.7, 0.1]], 0, 0.06, HULL, 0.1).wings([[0.4, 0.42], [1.0, 0.56], [0.44, 0.58]], 0, 0.08, TRIM, 0.1);
    k.ball([0.36, 0.08, 0], [0.14, 0.05, 0.07], TRIM).pair([-0.82, 0, 0.12], [0.18, 0.13, 0.12], ENGINE);
  },
  // One very long gun, and somebody behind it.
  'raider-sniper': (k: Kit) => {
    k.tube([0.62, 0.02, 0], 1.7, 0.09, 0.06, METAL).box([1.46, 0.02, 0], [0.14, 0.18, 0.18], TRIM);
    k.loft([[0.3, 0.14, 0.12, 0.12], [-0.2, 0.26, 0.18, 0.14], [-0.9, 0.14, 0.1, 0.08]], HULL);
    k.wings([[0.1, 0.2], [-0.1, 0.86], [-0.36, 0.9], [-0.62, 0.18]], 0, 0.07, HULL, 0.3).wings([[-0.08, 0.76], [-0.06, 0.92], [-0.38, 0.92], [-0.3, 0.76]], 0.02, 0.09, TRIM, 0.3);
    k.box([-0.92, 0, 0], [0.12, 0.14, 0.2], ENGINE);
  },
  // A ram: plates bolted on plates.
  'raider-brute': (k: Kit) => {
    k.loft([[0.7, 0.42, 0.24, 0.2], [0.2, 0.52, 0.3, 0.24], [-0.8, 0.4, 0.24, 0.2]], HULL);
    k.box([0.86, 0, 0], [0.24, 0.42, 1.2], PLATE).pair([0.98, 0, 0.44], [0.2, 0.26, 0.2], TRIM);
    k.pair([-0.1, 0.02, 0.68], [1.1, 0.36, 0.26], PLATE).pair([0.05, 0.22, 0.68], [0.6, 0.06, 0.16], TRIM);
    k.box([-0.1, 0.32, 0], [0.7, 0.14, 0.4], METAL).pair([-0.86, 0, 0.26], [0.16, 0.24, 0.26], ENGINE);
  },
  // The raiders' dart grown large, with a crest and two pairs of hooks.
  'raider-captain': (k: Kit) => {
    k.loft([[1.3, 0.05, 0.05, 0.05], [0.3, 0.28, 0.22, 0.14], [-0.9, 0.24, 0.16, 0.12]], HULL);
    k.wings([[0.2, 0.2], [0.5, 1.0], [0.2, 1.08], [-0.5, 0.6], [-0.4, 0.15]], 0, 0.08, HULL, 0.14).wings([[0.38, 0.84], [0.86, 1.1], [0.2, 1.1]], 0, 0.1, TRIM, 0.14);
    k.wings([[-0.4, 0.16], [-0.6, 0.8], [-1.05, 0.96], [-0.9, 0.14]], 0.02, 0.08, PLATE, 0.3).wings([[-0.6, 0.72], [-1.0, 1.0], [-1.1, 0.92]], 0.02, 0.1, TRIM, 0.3);
    k.loft([[0.3, 0.02, 0.02, 0.02], [-0.3, 0.05, 0.2, 0.05], [-0.95, 0.03, 0.34, 0.05]], TRIM, 0.5, 0, 0.2);
    k.ball([0.6, 0.14, 0], [0.2, 0.08, 0.1], GLASS).pair([-0.95, 0, 0.13], [0.16, 0.18, 0.18], ENGINE);
  },
  // One of the Tide's: a cresting wave of splinters.
  breaker: (k: Kit) => {
    for (let i = -4; i <= 4; i++) {
      const [z, back] = [i * 0.24, Math.abs(i) * Math.abs(i) * 0.055];
      const size = 1 - Math.abs(i) * 0.13;
      k.loft([[0.95 * size - back, 0.02, 0.02, 0.02], [0.2 - back, 0.14 * size, 0.34 * size, 0.1], [-0.55 - back, 0.05, 0.1 * size, 0.04]], i % 2 ? HULL : PLATE, 0.3, z);
      if (i % 2 === 0) k.loft([[0.98 * size - back, 0.02, 0.03, 0], [0.24 - back, 0.05, 0.12, 0], [-0.3 - back, 0.02, 0.02, 0]], TRIM, 0.3, z, 0.24 * size);
    }
    k.ball([-0.25, 0, 0], [0.32, 0.16, 0.22], ENGINE);
  },
  // A cab, a long spine, and three crates slung either side of it.
  freighter: (k: Kit) => {
    k.loft([[1.42, 0.16, 0.1, 0.12], [1.2, 0.3, 0.24, 0.16], [0.86, 0.32, 0.28, 0.18]], HULL, 0.62).loft([[1.38, 0.12, 0.05, 0], [1.22, 0.2, 0.09, 0], [1.06, 0.18, 0.03, 0]], GLASS, 0.6, 0, 0.16);
    k.box([-0.12, 0.02, 0], [2.1, 0.16, 0.2], METAL).box([-0.12, 0.12, 0], [1.9, 0.04, 0.07], PILOT);
    for (const x of [0.5, -0.12, -0.74]) k.pair([x, 0, 0.34], [0.54, 0.4, 0.44], HULL).pair([x, 0.21, 0.34], [0.38, 0.03, 0.28], PLATE).pair([x, 0.02, 0.57], [0.3, 0.06, 0.03], TRIM);
    k.box([-1.26, 0, 0], [0.34, 0.36, 0.86], PLATE);
    for (const z of [0.28, 0, -0.28]) k.tube([-1.46, 0, z], 0.12, 0.11, 0.09, ENGINE);
  },
  battery: (k: Kit) => {
    k.ring([0, -0.16, 0], 1, 0.1, PLATE, 8).ring([0, -0.08, 0], 1, 0.05, PILOT, 8).tube([0, -0.14, 0], 0.24, 0.86, 0.7, HULL, true);
    k.tube([0, 0.12, 0], 0.3, 0.46, 0.34, HULL, true).box([-0.3, 0.14, 0], [0.44, 0.3, 0.5], PLATE);
    k.pair([0.78, 0.14, 0.2], [1.16, 0.13, 0.13], METAL).pair([1.36, 0.14, 0.2], [0.1, 0.18, 0.18], TRIM).box([0.12, 0.3, 0], [0.24, 0.06, 0.3], TRIM);
  },
  // What a world that has risen puts up: a chain of gun platforms right round it, with room for the world inside.
  rising: (k: Kit) => {
    k.ring([0, 0, 0], 1, 0.012, METAL, 40);
    spokes(8, (a) => {
      const [x, z] = [Math.cos(a), Math.sin(a)];
      k.box([x, 0, z], [0.13, 0.05, 0.2], HULL, a).box([x, 0.035, z], [0.09, 0.02, 0.15], TRIM, a).tube([x, 0.06, z], 0.06, 0.05, 0.035, PLATE, true, 6);
      for (const side of [-0.022, 0.022]) k.box([x * 1.09 - z * side, 0.07, z * 1.09 + x * side], [0.15, 0.018, 0.018], METAL, a);
    });
  },
};

const SITE: Record<SiteKind, (kit: Kit) => void> = {
  // A long hull broken in two, with a few of its windows still lit.
  derelict: (k) => {
    k.loft([[1.5, 0.1, 0.1, 0.08], [0.9, 0.26, 0.2, 0.18], [0.25, 0.3, 0.24, 0.2], [0.12, 0.16, 0.1, 0.18]], HULL);
    k.box([0.72, 0.28, 0.04], [0.4, 0.22, 0.24], PLATE).box([0.5, 0, 0.5], [0.6, 0.08, 0.4], PLATE, 0.3);
    k.loft([[-0.2, 0.2, 0.2, 0.08], [-0.45, 0.32, 0.22, 0.2], [-1.2, 0.28, 0.2, 0.18]], HULL, 0.5, 0.26, -0.12).box([-0.85, 0.06, 0.62], [0.5, 0.06, 0.5], PLATE, -0.4, 0.4);
    for (const x of [0.4, 0.62, 1.02]) k.box([x, 0.06, 0.25], [0.08, 0.05, 0.05], TRIM).box([x, 0.21, 0], [0.06, 0.05, 0.16], TRIM);
    k.box([-0.04, 0, 0.1], [0.3, 0.04, 0.04], METAL, 0.5).box([0, 0.1, -0.05], [0.24, 0.03, 0.03], METAL, -0.7);
  },
  beacon: (k) => {
    k.tube([0, -0.1, 0], 1.5, 0.12, 0.05, HULL, true, 6).tube([0, -0.7, 0], 0.2, 0.44, 0.3, PLATE, true, 6).ball([0, 0.78, 0], [0.17, 0.17, 0.17], TRIM);
    spokes(3, (a) => k.box([Math.cos(a) * 0.52, 0.02, Math.sin(a) * 0.52], [0.86, 0.04, 0.36], PLATE, a).box([Math.cos(a) * 0.52, 0.05, Math.sin(a) * 0.52], [0.7, 0.02, 0.05], TRIM, a));
    k.ring([0, 0.42, 0], 0.36, 0.04, HULL, 14);
  },
  // Two arms, open between them.
  drydock: (k) => {
    k.pair([0, 0, 0.92], [2.1, 0.24, 0.2], HULL).pair([0, 0.14, 0.92], [1.8, 0.04, 0.06], TRIM);
    for (const x of [-0.95, -0.35]) k.box([x, -0.2, 0], [0.14, 0.12, 1.9], PLATE);
    for (const x of [0.75, 0.1, -0.5]) k.pair([x, 0.12, 0.66], [0.09, 0.08, 0.46], METAL).pair([x, 0.12, 0.42], [0.1, 0.1, 0.06], TRIM);
    k.box([-1.05, 0.05, 0], [0.3, 0.4, 0.6], PLATE).box([-0.88, 0.1, 0], [0.04, 0.1, 0.4], TRIM);
  },
  // A hollowed rock, lit from inside.
  den: (k) => {
    k.ball([0, 0, 0], [1.2, 0.85, 1.05], HULL, 9, 0.16).box([1, 0, 0], [0.4, 0.34, 0.6], TRIM);
    k.box([1.1, 0.24, 0], [0.34, 0.1, 0.8], METAL).box([1.1, -0.24, 0], [0.34, 0.1, 0.8], METAL);
    k.tube([-0.3, 0.95, 0.2], 0.8, 0.07, 0.03, METAL, true).tube([0.3, 0.8, -0.5], 0.5, 0.06, 0.03, METAL, true);
    // Its guns, one on each side.
    for (const z of [-1, 1]) k.ball([0, 0.3, z * 0.98], [0.3, 0.26, 0.3], METAL, 7).box([0.34, 0.36, z * 1.02], [0.62, 0.09, 0.09], PLATE).box([0.34, 0.36, z * 1.16], [0.62, 0.09, 0.09], PLATE);
    for (const at of [[-0.6, 0.55, 0.5], [0.2, 0.62, 0.62], [-0.3, 0.3, -0.84]] as const) k.box(at, [0.12, 0.12, 0.12], TRIM);
  },
  // A long hull with sleepers in rows of pods down both sides, and a light at each end.
  ark: (k) => {
    k.loft([[1.7, 0.12, 0.12, 0.08], [1.3, 0.34, 0.3, 0.26], [-1.1, 0.36, 0.32, 0.28], [-1.5, 0.2, 0.2, 0.18]], HULL);
    for (const x of [-0.85, -0.45, -0.05, 0.35, 0.75]) k.pair([x, 0, 0.55], [0.3, 0.3, 0.42], PLATE).pair([x, 0.17, 0.55], [0.2, 0.03, 0.3], TRIM);
    k.box([-0.05, 0.36, 0], [1.9, 0.08, 0.16], PILOT).ball([1.62, 0.1, 0], [0.1, 0.1, 0.1], TRIM);
    for (const z of [0.24, 0, -0.24]) k.tube([-1.68, 0, z], 0.2, 0.13, 0.1, METAL);
  },
  // Whatever could still fly, lashed together: a barge of cabins, with small boats keeping close.
  survivors: (k) => {
    k.loft([[1, 0.1, 0.1, 0.08], [0.6, 0.28, 0.2, 0.18], [-0.8, 0.3, 0.2, 0.18], [-1.05, 0.2, 0.14, 0.14]], HULL);
    for (const x of [-0.6, -0.2, 0.2]) k.box([x, 0.26, 0], [0.3, 0.18, 0.4], PLATE).box([x, 0.28, 0.21], [0.2, 0.06, 0.02], TRIM).box([x, 0.28, -0.21], [0.2, 0.06, 0.02], TRIM);
    k.ball([0.92, 0.12, 0], [0.09, 0.09, 0.09], TRIM);
    for (const [x, y, z] of [[0.5, 0.1, 0.95], [-0.5, -0.1, 1.05], [0.15, 0, -1], [-0.95, 0.12, -0.85]] as const) k.box([x, y, z], [0.5, 0.14, 0.22], PLATE).box([x + 0.27, y, z], [0.1, 0.09, 0.14], TRIM).box([x - 0.3, y, z], [0.1, 0.1, 0.14], METAL);
    k.box([0, 0.02, 0.62], [0.03, 0.03, 0.7], METAL).box([-0.4, 0.02, -0.55], [0.03, 0.03, 0.6], METAL);
  },
  // A great lamp caged in two rings, with six locks round the outer one.
  heart: (k) => {
    k.ball([0, 0, 0], [0.62, 0.62, 0.62], TRIM, 10).ring([0, 0, 0], 1.02, 0.07, PLATE, 18).ring([0, 0, 0], 1.62, 0.12, HULL, 24).ring([0, 0.12, 0], 1.62, 0.03, TRIM, 24);
    spokes(6, (a) => k.box([Math.cos(a) * 1.62, 0, Math.sin(a) * 1.62], [0.42, 0.42, 0.34], PLATE, a).box([Math.cos(a) * 1.86, 0, Math.sin(a) * 1.86], [0.05, 0.2, 0.16], TRIM, a).box([Math.cos(a) * 1.28, 0, Math.sin(a) * 1.28], [0.44, 0.07, 0.07], METAL, a));
    spokes(3, (a) => k.box([Math.cos(a) * 0.74, 0.34, Math.sin(a) * 0.74], [0.1, 0.8, 0.1], METAL, a, 0.5).box([Math.cos(a) * 0.74, -0.34, Math.sin(a) * 0.74], [0.1, 0.8, 0.1], METAL, a, -0.5));
  },
  // Eight sides and a seam of light round the middle, held shut by four clamps.
  vault: (k) => {
    k.tube([0, -0.62, 0], 0.56, 0.62, 1, HULL, true, 8).tube([0, 0.06, 0], 0.56, 1, 0.62, HULL, true, 8).tube([0, -0.06, 0], 0.12, 0.94, 0.94, TRIM, true, 8);
    spokes(4, (a) => k.box([Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02], [0.2, 0.7, 0.34], PLATE, a));
    k.ring([0, 0.64, 0], 0.42, 0.07, METAL, 8).ball([0, 0.66, 0], [0.16, 0.08, 0.16], TRIM);
  },
  // A ship lying dark, whole but for a gash and a plate adrift.
  hulk: (k) => {
    k.loft([[1.4, 0.06, 0.06, 0.05], [0.7, 0.3, 0.2, 0.16], [-0.5, 0.42, 0.28, 0.22], [-1.1, 0.3, 0.2, 0.18]], HULL).pair([-0.5, 0, 0.7], [0.8, 0.08, 0.6], PLATE);
    k.box([0.3, 0.2, 0.1], [0.4, 0.06, 0.1], METAL, 0.6).box([0.2, 0.5, 0.7], [0.36, 0.04, 0.24], PLATE, 0.8, 0.5).ball([0.55, 0.16, 0], [0.18, 0.08, 0.12], TRIM);
    k.pair([-1.18, 0, 0.16], [0.16, 0.18, 0.2], METAL);
  },
  // What the Tide carried off, tangled in splinters of itself.
  wreck: (k) => {
    k.box([0, 0, 0], [0.8, 0.55, 0.6], HULL, 0.4, 0.3).box([0, 0, 0], [0.84, 0.1, 0.64], TRIM, 0.4, 0.3).box([-0.6, -0.2, 0.5], [0.4, 0.3, 0.3], PLATE, 1, 0.5);
    spokes(7, (a) => k.box([Math.cos(a) * 0.9, Math.sin(a * 3) * 0.14, Math.sin(a) * 0.9], [0.16, 0.1, 0.8], a > 3 ? TRIM : PLATE, a + 0.35, 0.5));
  },
};

/** Where what a world makes is landed: a ring to dock at, with something in it that says which it is. */
const DEPOT: Record<WorkKind, (kit: Kit) => void> = {
  // Berths round a lit tower.
  city: (k) => {
    k.ring([0, 0, 0], 1.05, 0.1, PLATE, 20).ring([0, 0.09, 0], 1.05, 0.04, PILOT, 20).tube([0, 0.1, 0], 0.9, 0.3, 0.16, HULL, true, 8).ball([0, 0.62, 0], [0.18, 0.18, 0.18], TRIM);
    spokes(6, (a) => k.box([Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66], [0.8, 0.09, 0.12], HULL, a).box([Math.cos(a) * 1.22, 0.02, Math.sin(a) * 1.22], [0.26, 0.16, 0.24], TRIM, a));
  },
  // Three domes on a frame.
  farm: (k) => {
    k.ring([0, -0.06, 0], 0.95, 0.07, PLATE, 18);
    spokes(3, (a) => k.box([Math.cos(a) * 0.45, -0.06, Math.sin(a) * 0.45], [0.8, 0.1, 0.14], HULL, a).tube([Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72], 0.14, 0.4, 0.4, HULL, true, 10).ball([Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72], [0.34, 0.26, 0.34], TRIM, 8));
    k.box([0, 0.02, 0], [0.34, 0.2, 0.34], PILOT);
  },
  // Hoppers either side of a boom.
  mine: (k) => {
    k.box([0, 0, 0], [2, 0.18, 0.24], HULL).box([0, 0.12, 0], [1.6, 0.05, 0.1], PILOT);
    for (const x of [-0.62, 0, 0.62]) k.pair([x, -0.02, 0.5], [0.46, 0.42, 0.5], PLATE).pair([x, 0.21, 0.5], [0.34, 0.05, 0.36], METAL).pair([x, 0, 0.77], [0.2, 0.08, 0.05], TRIM);
    k.box([1.06, 0.12, 0], [0.24, 0.4, 0.5], HULL).box([1.12, 0.3, 0], [0.1, 0.08, 0.4], TRIM);
  },
  // Four round tanks.
  skimmer: (k) => {
    for (const [x, z] of [[0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]] as const) k.ball([x, 0, z], [0.44, 0.44, 0.44], HULL, 10).ring([x, 0, z], 0.46, 0.05, TRIM, 14);
    k.box([0, 0, 0], [1.3, 0.12, 0.16], PLATE).box([0, 0, 0], [0.16, 0.12, 1.3], PLATE).tube([0, 0.1, 0], 0.5, 0.18, 0.12, PILOT, true, 8);
  },
  // Two slips side by side, a gantry over each and a hull half built in one, behind them tanks and stacks, and a boom that joins it all to the spaceport.
  shipyard: (k) => {
    k.box([0.1, 0, 0], [2.1, 0.22, 0.2], HULL).box([0.1, 0.13, 0], [1.9, 0.05, 0.08], PILOT).pair([0.1, 0, 0.98], [2, 0.16, 0.12], HULL).pair([0.1, 0.1, 0.98], [1.8, 0.04, 0.05], TRIM);
    for (const x of [-0.55, 0.1, 0.75]) k.pair([x, 0.4, 0.54], [0.1, 0.09, 0.98], PLATE).pair([x, 0.2, 0.98], [0.1, 0.44, 0.09], PLATE).box([x, 0.2, 0], [0.1, 0.44, 0.09], PLATE).pair([x, 0.31, 0.54], [0.07, 0.1, 0.07], TRIM);
    k.loft([[0.95, 0.05, 0.05, 0.05], [0.5, 0.2, 0.14, 0.1], [-0.2, 0.24, 0.16, 0.12]], METAL, 0.5, 0.52);
    // Bare ribs, where the next hull is only begun.
    for (const x of [-0.2, 0.05, 0.3, 0.55]) k.box([x, -0.02, -0.52], [0.04, 0.2, 0.4], METAL);
    k.box([0.18, -0.12, -0.52], [0.95, 0.05, 0.06], METAL);
    // A crane at the far end, reaching back over the slips.
    k.box([1.12, 0.36, 0], [0.12, 0.9, 0.12], PLATE).box([0.72, 0.8, 0.2], [1, 0.08, 0.08], HULL, 0.5).box([0.34, 0.66, 0], [0.03, 0.24, 0.03], METAL).box([1.12, 0.84, 0], [0.14, 0.08, 0.14], TRIM);
    // Works, stacks and tanks.
    k.box([-0.95, 0.06, 0], [0.42, 0.42, 1.1], HULL).box([-0.95, 0.3, 0.2], [0.3, 0.14, 0.4], PLATE).box([-0.73, 0.1, 0], [0.03, 0.12, 0.9], TRIM);
    for (const [z, h] of [[-0.42, 0.62], [-0.22, 0.46], [-0.02, 0.54]] as const) k.tube([-1.02, 0.24 + h / 2, z], h, 0.075, 0.055, METAL, true, 6).box([-1.02, 0.26 + h, z], [0.07, 0.04, 0.07], TRIM);
    k.pair([-0.98, -0.02, 0.76], [0.1, 0.1, 0.4], METAL);
    for (const z of [0.86, -0.86]) k.ball([-0.98, 0.02, z], [0.24, 0.24, 0.24], PLATE, 6).ring([-0.98, 0.02, z], 0.245, 0.03, PILOT, 8);
    // The boom: two rails with struts between, and a collar where it meets the port.
    k.pair([-1.45, 0.02, 0.13], [0.72, 0.09, 0.07], HULL);
    for (const x of [-1.25, -1.45, -1.65]) k.box([x, 0.02, 0], [0.05, 0.06, 0.3], METAL, 0.5);
    k.box([-1.45, 0.09, 0], [0.6, 0.03, 0.05], TRIM).tube([-1.8, 0.02, 0], 0.14, 0.24, 0.24, PLATE, false, 8);
  },
  // Long gun barrels in a rack, with a lit coil round each, and a boom to the side of the shipyard.
  armory: (k) => {
    k.box([0, -0.2, 0.1], [1.5, 0.18, 1.1], HULL).box([-0.62, 0.1, 0.1], [0.3, 0.5, 1.1], PLATE).box([-0.45, 0.22, 0.1], [0.04, 0.1, 0.9], TRIM);
    for (const z of [-0.26, 0.1, 0.46]) k.box([0.35, 0.08, z], [1.7, 0.13, 0.13], METAL).box([0.15, 0.08, z], [0.1, 0.24, 0.24], TRIM).box([0.7, 0.08, z], [0.1, 0.2, 0.2], TRIM).box([1.24, 0.08, z], [0.12, 0.2, 0.2], PLATE);
    k.box([-0.1, -0.2, -1.1], [0.12, 0.1, 1.5], HULL).box([-0.1, -0.13, -1.1], [0.05, 0.03, 1.3], TRIM).box([-0.1, -0.08, 0.72], [0.9, 0.05, 0.08], PILOT);
  },
  // A great crucible, glowing at the top, between two presses, and a boom to the other side.
  foundry: (k) => {
    k.box([0, -0.24, -0.1], [1.6, 0.16, 1.2], HULL).tube([0, -0.16, -0.1], 0.62, 0.36, 0.56, PLATE, true, 10).tube([0, 0.44, -0.1], 0.06, 0.46, 0.46, TRIM, true, 10).ring([0, 0.46, -0.1], 0.55, 0.06, METAL, 12);
    for (const x of [-0.72, 0.72]) k.box([x, 0.14, -0.1], [0.24, 0.6, 1], HULL).box([x, 0.46, -0.1], [0.32, 0.08, 1.1], METAL).box([x, 0.1, -0.62], [0.12, 0.16, 0.05], TRIM);
    for (const x of [-0.3, 0.3]) k.tube([x, 0.2, -0.74], 0.8, 0.1, 0.07, METAL, true, 6).box([x, 0.62, -0.74], [0.1, 0.05, 0.1], TRIM);
    k.box([0.1, -0.2, 1.1], [0.12, 0.1, 1.5], HULL).box([0.1, -0.13, 1.1], [0.05, 0.03, 1.3], TRIM).box([0, -0.12, 0.44], [1.1, 0.05, 0.08], PILOT);
  },
  // An open ring with arms reaching inward, where a ship is put right, and a boom back to the shipyard's far end.
  workshop: (k) => {
    k.ring([0.15, 0, 0], 0.95, 0.13, HULL, 20).ring([0.15, 0.13, 0], 0.95, 0.04, TRIM, 20);
    spokes(5, (a) => k.box([0.15 + Math.cos(a) * 0.66, 0.1, Math.sin(a) * 0.66], [0.46, 0.08, 0.08], METAL, a).box([0.15 + Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42], [0.08, 0.14, 0.12], TRIM, a));
    k.ball([0.15 - 0.95, 0.06, 0], [0.24, 0.26, 0.32], PLATE, 8).pair([0.15, 0.02, 0.98], [0.5, 0.26, 0.2], PLATE);
    k.box([-1.25, 0, 0], [0.9, 0.1, 0.14], HULL).box([-1.25, 0.07, 0], [0.8, 0.03, 0.05], TRIM).box([-0.8, 0.3, 0], [0.12, 0.06, 0.2], PILOT);
  },
  // Three rings in a row, wide enough to fly through.
  relay: (k) => {
    for (const [x, r] of [[-0.75, 0.66], [0, 0.8], [0.75, 0.94]] as const) {
      const at = (a: number, reach: number): V3 => [x, Math.sin(a) * reach, Math.cos(a) * reach];
      for (let i = 0; i < 16; i++) {
        const [a, b] = [(i / 16) * Math.PI * 2, ((i + 1) / 16) * Math.PI * 2];
        const shift = (p: V3, by: number): V3 => [p[0] + by, p[1], p[2]];
        k.quad(shift(at(a, r + 0.1), 0.08), shift(at(b, r + 0.1), 0.08), shift(at(b, r + 0.1), -0.08), shift(at(a, r + 0.1), -0.08), HULL);
        k.quad(shift(at(a, r), 0.08), shift(at(b, r), 0.08), shift(at(b, r), -0.08), shift(at(a, r), -0.08), TRIM);
        k.quad(shift(at(a, r), 0.08), shift(at(b, r), 0.08), shift(at(b, r + 0.1), 0.08), shift(at(a, r + 0.1), 0.08), PLATE);
        k.quad(shift(at(a, r), -0.08), shift(at(b, r), -0.08), shift(at(b, r + 0.1), -0.08), shift(at(a, r + 0.1), -0.08), PLATE);
      }
    }
    k.pair([0, 0, 0.94], [1.7, 0.1, 0.1], PLATE).pair([0, 0.06, 0.96], [1.5, 0.03, 0.05], PILOT);
  },
  // A keep with a gun at each corner.
  fortress: (k) => {
    k.tube([0, -0.28, 0], 0.3, 1.15, 0.95, PLATE, true, 8).tube([0, 0, 0], 0.32, 0.95, 0.7, HULL, true, 8).ring([0, 0.02, 0], 0.98, 0.05, PILOT, 8);
    k.tube([0, 0.3, 0], 0.3, 0.44, 0.34, HULL, true, 8).ball([0, 0.68, 0], [0.16, 0.14, 0.16], TRIM);
    spokes(4, (a) => {
      const [x, z] = [Math.cos(a + 0.785), Math.sin(a + 0.785)];
      k.tube([x * 0.98, 0, z * 0.98], 0.24, 0.3, 0.24, HULL, true, 8).box([x * 1.24, 0.18, z * 1.24], [0.62, 0.11, 0.11], METAL, a + 0.785).box([x * 1.52, 0.18, z * 1.52], [0.1, 0.16, 0.16], TRIM, a + 0.785);
    });
  },
  // A wide dish on a mast, and two small ones.
  sensors: (k) => {
    k.tube([0, -0.55, 0], 0.7, 0.14, 0.1, HULL, true, 8).tube([0, -0.7, 0], 0.16, 0.5, 0.36, PLATE, true, 8).tube([0, 0.12, 0], 0.34, 0.24, 1.05, HULL, false, 18).ring([0, 0.46, 0], 1.05, 0.05, TRIM, 18).tube([0, 0.16, 0], 0.6, 0.03, 0.02, METAL, true).ball([0, 0.8, 0], [0.1, 0.1, 0.1], PILOT);
    k.pair([0, -0.45, 0.55], [0.1, 0.08, 0.7], PLATE);
    for (const z of [-0.95, 0.95]) k.tube([0, -0.42, z], 0.14, 0.08, 0.32, HULL, false, 12).ring([0, -0.28, z], 0.32, 0.03, TRIM, 12);
  },
  // A long cradle, with arms reaching in from both sides.
  drydock: (k) => {
    k.box([0, -0.34, 0], [2.4, 0.14, 0.5], HULL).box([0, -0.26, 0], [2.1, 0.03, 0.08], PILOT).box([-1.15, 0, 0], [0.24, 0.6, 1.3], PLATE).box([-1.02, 0.1, 0], [0.04, 0.12, 1], TRIM);
    for (const x of [-0.6, 0.1, 0.8]) k.pair([x, -0.12, 0.62], [0.14, 0.46, 0.12], HULL).pair([x, -0.32, 0.4], [0.14, 0.1, 0.5], HULL).pair([x, 0.12, 0.46], [0.08, 0.07, 0.34], METAL).pair([x, 0.12, 0.28], [0.1, 0.1, 0.05], TRIM);
  },
};

/** An upright ring to fly through, facing along x, from one angle to another. */
function hoop(k: Kit, x: number, r: number, thick: number, deep: number, part: Part, from: number, to: number): void {
  const steps = Math.max(2, Math.round(((to - from) / Math.PI) * 14));
  const at = (dx: number, reach: number, a: number): V3 => [x + dx, Math.sin(a) * reach, Math.cos(a) * reach];
  for (let i = 0; i < steps; i++) {
    const [a, b] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
    for (const [d0, r0, d1, r1] of [[deep, r, deep, r + thick], [deep, r + thick, -deep, r + thick], [-deep, r + thick, -deep, r], [-deep, r, deep, r]] as const) k.quad(at(d0, r0, a), at(d0, r0, b), at(d1, r1, b), at(d1, r1, a), part);
  }
  for (const a of [from, to]) k.quad(at(deep, r, a), at(deep, r + thick, a), at(-deep, r + thick, a), at(-deep, r, a), part);
}

/** One of the five arcs of a gate's ring, with a pylon where it meets the next. */
function gateArc(k: Kit, i: number): void {
  const [from, to] = [(i / 5) * Math.PI * 2 - Math.PI / 2 + 0.03, ((i + 1) / 5) * Math.PI * 2 - Math.PI / 2 - 0.03];
  hoop(k, 0, 0.92, 0.17, 0.11, HULL, from, to);
  hoop(k, 0, 0.88, 0.04, 0.05, TRIM, from + 0.04, to - 0.04);
  hoop(k, 0.12, 0.98, 0.05, 0.02, PILOT, from + 0.12, to - 0.12);
  const a = (from + to) / 2;
  k.box([0, Math.sin(a) * 1.13, Math.cos(a) * 1.13], [0.34, 0.16, 0.26], PLATE, 0, Math.PI / 2 - a - Math.PI / 2);
}

/** Great works, by how many of their five parts are up. Before the first there is a frame with lamps on it. */
const GREAT: Record<GreatKind, (kit: Kit, parts: number) => void> = {
  // A ring in five arcs.
  gate: (k, parts) => {
    k.box([0, -1.2, 0], [0.7, 0.12, 0.8], PLATE).box([0, -1.12, 0], [0.5, 0.04, 0.1], TRIM);
    for (let i = 0; i < 5; i++) {
      if (i < parts) gateArc(k, i);
      else {
        // Where an arc will go: a thin rail.
        hoop(k, 0, 1, 0.025, 0.02, METAL, (i / 5) * Math.PI * 2 - Math.PI / 2, ((i + 1) / 5) * Math.PI * 2 - Math.PI / 2);
      }
    }
  },
  // A foot, two lengths of tower, a gallery, and the lamp.
  lighthouse: (k, parts) => {
    k.tube([0, -1.15, 0], 0.12, 0.62, 0.5, PLATE, true, 8);
    if (parts < 5) for (const [x, z] of [[0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]] as const) k.box([x, -0.1, z], [0.035, 2.1, 0.035], METAL).box([x, 0.95, z], [0.07, 0.07, 0.07], TRIM);
    if (parts >= 1) {
      k.tube([0, -0.95, 0], 0.3, 0.52, 0.34, HULL, true, 8).ring([0, -1.05, 0], 0.62, 0.05, TRIM, 16);
      spokes(4, (a) => k.box([Math.cos(a) * 0.62, -1.02, Math.sin(a) * 0.62], [0.5, 0.14, 0.16], HULL, a));
    }
    if (parts >= 2) k.tube([0, -0.5, 0], 0.62, 0.34, 0.27, HULL, true, 8).ring([0, -0.2, 0], 0.29, 0.04, PILOT, 12);
    if (parts >= 3) k.tube([0, 0.12, 0], 0.62, 0.27, 0.21, HULL, true, 8).ring([0, 0.42, 0], 0.23, 0.04, PILOT, 12);
    if (parts >= 4) {
      k.tube([0, 0.5, 0], 0.12, 0.24, 0.46, PLATE, true, 10).ring([0, 0.58, 0], 0.5, 0.045, TRIM, 18);
      spokes(5, (a) => k.box([Math.cos(a) * 0.36, 0.8, Math.sin(a) * 0.36], [0.05, 0.44, 0.05], METAL, a));
    }
    if (parts >= 5) k.ball([0, 0.8, 0], [0.24, 0.24, 0.24], TRIM, 12).tube([0, 1.08, 0], 0.16, 0.42, 0.08, HULL, true, 10).tube([0, 1.28, 0], 0.26, 0.03, 0.02, METAL, true, 6);
  },
  // A foot, a turntable with two arms, a dish between them in two halves, and an eye held out in front of it.
  observatory: (k, parts) => {
    k.tube([0, -1.15, 0], 0.12, 0.8, 0.66, PLATE, true, 10);
    if (parts < 4) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.box([0.5, 0.35 + Math.sin(a) * 0.95, Math.cos(a) * 0.95], [0.06, 0.06, 0.06], TRIM).box([0.3, 0.35 + Math.sin(a) * 0.5, Math.cos(a) * 0.5], [0.03, 0.9 * Math.abs(Math.sin(a)) + 0.03, 0.9 * Math.abs(Math.cos(a)) + 0.03], METAL); }
    if (parts >= 1) {
      k.tube([0, -0.9, 0], 0.4, 0.62, 0.4, HULL, true, 10).ring([0, -1.05, 0], 0.78, 0.05, TRIM, 18);
      spokes(3, (a) => k.box([Math.cos(a) * 0.76, -1.02, Math.sin(a) * 0.76], [0.6, 0.14, 0.2], HULL, a));
    }
    if (parts >= 2) k.tube([0, -0.62, 0], 0.16, 0.56, 0.56, PLATE, true, 14).ring([0, -0.54, 0], 0.56, 0.04, PILOT, 14).pair([0, -0.12, 0.62], [0.3, 0.95, 0.12], HULL).pair([0, 0.32, 0.62], [0.2, 0.2, 0.2], TRIM);
    // The dish is a ring of panels that lean out, open along x.
    const panels = (from: number, to: number) => {
      for (let i = from; i < to; i++) {
        const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2];
        const at = (r: number, x: number, t: number): V3 => [x, 0.35 + Math.sin(t) * r, Math.cos(t) * r];
        for (const [r0, x0, r1, x1] of [[0.12, 0.02, 0.62, 0.16], [0.62, 0.16, 1.05, 0.46]] as const) {
          k.quad(at(r0, x0, a), at(r0, x0, b), at(r1, x1, b), at(r1, x1, a), PLATE);
          k.quad(at(r0, x0 - 0.05, a), at(r1, x1 - 0.05, a), at(r1, x1 - 0.05, b), at(r0, x0 - 0.05, b), HULL);
        }
        k.quad(at(1.05, 0.46, a), at(1.05, 0.46, b), at(1.1, 0.4, b), at(1.1, 0.4, a), TRIM).quad(at(1.1, 0.4, a), at(1.1, 0.4, b), at(1.05, 0.46, b), at(1.05, 0.46, a), TRIM);
      }
    };
    if (parts >= 3) panels(6, 12);
    if (parts >= 4) panels(0, 6);
    if (parts >= 5) {
      for (const a of [0.4, 2.5, 4.6]) k.box([0.66, 0.35 + Math.sin(a) * 0.36, Math.cos(a) * 0.36], [0.9, 0.035, 0.035], METAL, Math.cos(a) * 0.4, -Math.sin(a) * 0.4);
      k.ball([1.1, 0.35, 0], [0.16, 0.16, 0.16], TRIM, 10).tube([-0.2, 0.35, 0], 0.3, 0.2, 0.2, HULL, true, 8);
    }
  },
  // A keel with five arches over it.
  yard: (k, parts) => {
    k.box([0, -0.5, 0], [2.7, 0.12, 0.3], PLATE);
    for (let i = 0; i < 5; i++) {
      const x = -1.15 + i * 0.575;
      if (i >= parts) {
        for (const z of [-0.8, 0.8]) k.box([x, -0.05, z], [0.03, 0.9, 0.03], METAL).box([x, 0.42, z], [0.06, 0.06, 0.06], TRIM);
        k.box([x, -0.5, 0], [0.04, 0.03, 1.6], METAL);
        continue;
      }
      k.box([x, -0.5, 0], [0.22, 0.16, 1.76], HULL).pair([x, -0.02, 0.86], [0.2, 0.96, 0.14], HULL).box([x, 0.5, 0], [0.2, 0.14, 1.86], HULL);
      k.pair([x, 0, 0.95], [0.08, 0.7, 0.03], PILOT).box([x, 0.41, 0], [0.08, 0.04, 1.3], TRIM).pair([x, 0.22, 0.6], [0.07, 0.07, 0.4], METAL).pair([x, 0.22, 0.38], [0.1, 0.1, 0.06], TRIM);
    }
    if (parts >= 5) k.pair([0, 0.6, 0.7], [2.6, 0.08, 0.16], PLATE).pair([0, 0.65, 0.7], [2.4, 0.03, 0.06], PILOT).box([-1.42, 0, 0], [0.14, 1, 1.3], PLATE).box([-1.34, 0.1, 0], [0.03, 0.2, 1], TRIM);
  },
};

/** A hoop of square bars about the middle of something, tipped by `tilt` and then turned by `turn`. */
function tipped(k: Kit, y: number, r: number, thick: number, part: Part, tilt: number, turn: number, steps = 28): void {
  const at = (i: number, out: number, up: number): V3 => {
    const a = (i / steps) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * (r + out * thick), Math.sin(a) * (r + out * thick)];
    const [ty, tz] = [up * thick * Math.cos(tilt) - z * Math.sin(tilt), up * thick * Math.sin(tilt) + z * Math.cos(tilt)];
    return [x * Math.cos(turn) - tz * Math.sin(turn), y + ty, x * Math.sin(turn) + tz * Math.cos(turn)];
  };
  const square = [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const;
  for (let i = 0; i < steps; i++) square.forEach(([out, up], j) => {
    const [out2, up2] = square[(j + 1) % 4]!;
    k.quad(at(i, out, up), at(i + 1, out, up), at(i + 1, out2, up2), at(i, out2, up2), part);
  });
}

/** The relics: each a thing no yard could build. */
const RELIC: Record<RelicPower, (kit: Kit) => void> = {
  // A small star in a cage, hung between two spires.
  lantern: (k) => {
    k.ball([0, 0, 0], [0.46, 0.46, 0.46], TRIM, 12).ring([0, 0, 0], 1.02, 0.07, HULL, 24).ring([0, 0.1, 0], 1.02, 0.03, TRIM, 24);
    for (let i = 0; i < 4; i++) tipped(k, 0, 0.9, 0.035, PLATE, Math.PI / 2, (i / 4) * Math.PI, 24);
    for (const up of [1, -1]) k.tube([0, up * 1.02, 0], 0.26, up > 0 ? 0.34 : 0.12, up > 0 ? 0.12 : 0.34, HULL, true, 8).tube([0, up * 1.42, 0], 0.6, up > 0 ? 0.09 : 0.02, up > 0 ? 0.02 : 0.09, HULL, true, 6);
    spokes(4, (a) => k.box([Math.cos(a) * 1.24, 0, Math.sin(a) * 1.24], [0.4, 0.1, 0.1], PLATE, a).box([Math.cos(a) * 1.46, 0, Math.sin(a) * 1.46], [0.08, 0.22, 0.16], TRIM, a));
  },
  // A horned block, white-hot along the top, under a hammer that hangs from nothing much.
  anvil: (k) => {
    k.loft([[1.62, 0.04, 0.02, 0.04], [0.95, 0.3, 0.12, 0.2], [0.7, 0.46, 0.16, 0.26], [-0.9, 0.46, 0.16, 0.26]], HULL, 0.8, 0, 0).box([-0.1, 0.17, 0], [1.5, 0.05, 0.5], TRIM);
    k.box([-0.1, -0.44, 0], [0.7, 0.42, 0.56], PLATE).box([-0.1, -0.76, 0], [1.5, 0.26, 1.1], HULL).box([-0.1, -0.62, 0], [1.2, 0.03, 0.9], TRIM);
    k.box([-0.1, 0.86, 0], [0.56, 0.5, 0.76], METAL).box([-0.1, 0.6, 0], [0.5, 0.05, 0.7], TRIM).box([-0.1, 1.2, 0], [0.3, 0.24, 0.4], HULL);
    k.pair([-0.1, 0.3, 0.86], [0.2, 2, 0.14], HULL).pair([-0.1, 0.3, 0.78], [0.08, 1.7, 0.03], TRIM).box([-0.1, 1.36, 0], [0.34, 0.16, 1.9], PLATE);
    spokes(5, (a) => k.box([Math.cos(a + 0.6) * 1.2 - 0.1, -0.9 + Math.sin(a * 2) * 0.1, Math.sin(a + 0.6) * 1.1], [0.16, 0.1, 0.12], METAL, a));
  },
  // Spires in a ring, no two alike, round a seat that nobody has.
  crown: (k) => {
    k.ring([0, -0.3, 0], 1.16, 0.13, HULL, 27).ring([0, -0.12, 0], 1.16, 0.05, TRIM, 27).ring([0, -0.5, 0], 1.06, 0.07, PLATE, 27);
    const heights = [1.5, 0.8, 1.15, 0.7, 1.35, 0.9, 1.05, 0.75, 1.25];
    spokes(9, (a) => {
      const h = heights[Math.round((a / (Math.PI * 2)) * 9)]!;
      const [x, z] = [Math.cos(a) * 1.16, Math.sin(a) * 1.16];
      k.tube([x, -0.2 + h / 2, z], h, 0.13, 0.03, HULL, true, 5).ball([x, -0.14 + h, z], [0.07, 0.1, 0.07], TRIM, 6);
      const b = a + Math.PI / 9;
      k.box([Math.cos(b) * 1.18, 0.02, Math.sin(b) * 1.18], [0.06, 0.26, 0.12], TRIM, b);
    });
    k.tube([0, -0.36, 0], 0.16, 0.44, 0.36, PLATE, true, 9).box([-0.04, -0.14, 0], [0.34, 0.28, 0.34], HULL).box([-0.2, 0.16, 0], [0.08, 0.7, 0.34], HULL).box([-0.15, 0.36, 0], [0.03, 0.2, 0.12], TRIM);
    spokes(3, (a) => k.box([Math.cos(a) * 0.72, -0.4, Math.sin(a) * 0.72], [0.8, 0.07, 0.09], METAL, a));
  },
  // Three rings, one inside another and each tipped its own way, round a needle.
  compass: (k) => {
    tipped(k, 0, 1.6, 0.075, HULL, 0.32, 0, 36);
    tipped(k, 0, 1.45, 0.025, TRIM, 0.32, 0, 36);
    tipped(k, 0, 1.18, 0.065, PLATE, 1.05, 1.1, 30);
    tipped(k, 0, 1.07, 0.022, TRIM, 1.05, 1.1, 30);
    tipped(k, 0, 0.78, 0.055, HULL, 1.9, 2.4, 24);
    k.ball([0, 0, 0], [0.2, 0.2, 0.2], TRIM, 10).loft([[0.66, 0.01, 0.01, 0.01], [0.16, 0.12, 0.08, 0.08]], TRIM, 0.4).loft([[-0.16, 0.12, 0.08, 0.08], [-0.66, 0.01, 0.01, 0.01]], METAL, 0.4);
  },
  // An anchor's weight at the end of a chain, whose links thin out into nothing.
  anchor: (k) => {
    k.tube([0, -0.5, 0], 1.3, 0.2, 0.13, HULL, true, 6).box([0, -0.02, 0], [0.16, 0.14, 1.24], PLATE).pair([0, -0.02, 0.66], [0.2, 0.2, 0.12], TRIM);
    // Two arms curving up from the foot, with a fluke on each.
    for (const side of [1, -1]) {
      for (let i = 0; i < 7; i++) {
        const [a, b] = [(i / 7) * 1.25, ((i + 1) / 7) * 1.25];
        const m = (a + b) / 2;
        k.box([0, -0.2 - Math.cos(m) * 0.95, side * Math.sin(m) * 0.95], [0.24 - i * 0.015, 0.2 - i * 0.012, 0.2], HULL, 0, -side * m);
      }
      k.loft([[0.3, 0.02, 0.02, 0.02], [0, 0.17, 0.14, 0.14], [-0.3, 0.02, 0.02, 0.02]], PLATE, 0.4, side * 1.0, -0.44).box([0, -0.4, side * 1.12], [0.08, 0.2, 0.04], TRIM);
    }
    k.ball([0, -1.2, 0], [0.3, 0.24, 0.34], HULL, 8).box([0, -0.5, 0], [0.3, 0.05, 0.3], TRIM).box([0, -0.7, 0], [0.33, 0.05, 0.33], TRIM);
    let y = 0.3;
    for (let i = 0; i < 6; i++) {
      const r = 0.2 - i * 0.018;
      tipped(k, y, r, 0.045 - i * 0.005, i > 3 ? TRIM : METAL, Math.PI / 2, (i % 2) * (Math.PI / 2), 12);
      y += r * 1.55;
    }
  },
};

/** Where a raider's marks go: how high its back is, how far forward they begin, and how wide it is. */
const BACK: Record<RaiderKind, readonly [y: number, x: number, z: number]> = { raider: [0.2, 0.3, 0.5], darter: [0.17, 0.2, 0.3], sniper: [0.24, 0.05, 0.42], brute: [0.42, 0.4, 0.8], captain: [0.3, 0.35, 0.5] };

/** What a raider wears for each level above the first: a lit bar across its back, spikes from the third on, and at the fifth a crest. */
function addRank(kit: Kit, kind: RaiderKind, level: number): void {
  const [y, x, z] = BACK[kind];
  for (let i = 1; i < level; i++) kit.box([x - i * 0.24, y, 0], [0.09, 0.08, z * 1.15], TRIM);
  if (level < 3) return;
  const reach = 0.3 + 0.16 * (level - 3);
  for (const side of [1, -1]) {
    kit.loft([[0.5 + reach, 0.015, 0.015, 0.015], [0.1, 0.07, 0.07, 0.07], [-0.5, 0.05, 0.05, 0.05]], PLATE, 0.5, side * z * 1.15, 0.02);
    if (level >= 4) kit.loft([[-0.35, 0.05, 0.05, 0.05], [-0.95 - reach * 0.6, 0.012, 0.012, 0.012]], TRIM, 0.5, side * z * 0.8, y * 0.8);
  }
  if (level >= 5) kit.loft([[0.45, 0.02, 0.02, 0.02], [-0.25, 0.05, 0.42, 0.05], [-0.95, 0.02, 0.6, 0.05]], TRIM, 0.4, 0, y * 0.7);
}

// --- Geometry and paint --------------------------------------------------------

export type Craft = Fit | 'freighter' | 'raider' | `raider-${RaiderCraft}` | 'breaker' | 'battery' | 'rising' | `relic-${RelicPower}` | `warden-${WardenKind}` | `site-${SiteKind}` | `depot-${WorkKind}` | `great-${GreatKind}-${number}` | 'great-ring';

const made = new Map<string, THREE.BufferGeometry>();

/** The shape of something, made the first time it is asked for. */
export function shapeOf(craft: Craft, fins = 'none'): THREE.BufferGeometry {
  const key = `${craft}|${fins}`;
  let geometry = made.get(key);
  if (!geometry) {
    const kit = new Kit();
    if (craft in SHIPS) {
      SHIPS[craft as Fit](kit);
      addFins(kit, craft as Fit, fins);
    } else if (craft.startsWith('warden-')) WARDEN[craft.slice(7) as WardenKind](kit);
    else if (craft.startsWith('site-')) SITE[craft.slice(5) as SiteKind](kit);
    else if (craft === 'great-ring') GREAT.gate(kit, 5);
    else if (craft.startsWith('great-')) {
      const [, kind, parts] = craft.split('-');
      GREAT[kind as GreatKind](kit, Number(parts));
    } else if (craft.startsWith('raider')) {
      const { kind, level } = RAIDERS[craft.slice(7) as RaiderCraft] ?? RAIDERS.raider;
      OTHERS[(kind === 'raider' ? 'raider' : `raider-${kind}`) as keyof typeof OTHERS](kit);
      addRank(kit, kind, level);
    } else if (craft.startsWith('relic-')) RELIC[craft.slice(6) as RelicPower](kit);
    else if (craft.startsWith('depot-')) DEPOT[craft.slice(6) as WorkKind](kit);
    else OTHERS[craft as keyof typeof OTHERS](kit);
    made.set(key, (geometry = kit.done()));
  }
  return geometry;
}

const VERTEX = /* glsl */ `
  attribute float aPart;
  varying vec3 vObject;
  varying vec3 vWorld;
  flat varying float vPart;
  void main() {
    vObject = position;
    vPart = aPart;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uHull;
  uniform vec3 uTrim;
  uniform vec3 uPilot;
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  uniform float uMark;
  uniform float uLit;
  uniform float uBurn;
  uniform float uHit;
  varying vec3 vObject;
  varying vec3 vWorld;
  flat varying float vPart;

  bool marked(vec3 p) {
    float side = abs(p.z);
    if (uMark < 0.5) return false;
    if (uMark < 1.5) return side < 0.07;
    if (uMark < 2.5) return abs(side - 0.17) < 0.035;
    if (uMark < 3.5) return abs(p.x + 0.28) < 0.06 || abs(p.x + 0.52) < 0.06;
    if (uMark < 4.5) return p.x > 0.58 || side > 0.62;
    return p.x < -0.18 && mod(floor(p.x * 7.0) + floor(p.z * 7.0 + 0.5), 2.0) < 0.5;
  }

  void main() {
    vec3 toCamera = normalize(cameraPosition - vWorld);
    // Facets, from the slope of the surface itself.
    vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (dot(normal, toCamera) < 0.0) normal = -normal;
    vec3 color;
    if (vPart > 1.5 && vPart < 4.5) {
      vec3 light = vPart < 2.5 ? uTrim : uPilot;
      float power = vPart > 3.5 ? 0.35 + uBurn * 1.3 : uLit;
      color = light * power + vec3(max(0.0, power - 0.9)) * 0.5;
    } else {
      vec3 paint = vPart < 0.5 ? uHull : vPart < 1.5 ? uHull * 0.42 : vPart < 5.5 ? vec3(0.07, 0.08, 0.1) : vec3(0.02, 0.05, 0.09);
      if (vPart < 0.5 && marked(vObject)) paint = uTrim * 0.7;
      // Plating: panels that take the light a little differently.
      vec3 panel = floor(vObject * vec3(5.0, 9.0, 6.0) + 0.01);
      paint *= 0.94 + 0.12 * fract(sin(dot(panel, vec3(12.9, 78.2, 37.7))) * 43758.5);
      float sun = max(dot(normal, normalize(uSun - vWorld)), 0.0);
      float rim = pow(1.0 - max(dot(normal, toCamera), 0.0), 3.0);
      // Lit by the sun, and a little from where it is seen, so that no side of it is lost against space.
      color = paint * (0.2 + 0.42 * max(normal.y, 0.0) + 0.22 * max(dot(normal, toCamera), 0.0) + 1.25 * sun * uSunColor) + uPilot * rim * 0.3;
      if (vPart > 5.5) color += vec3(0.25, 0.4, 0.5) * pow(max(dot(reflect(-toCamera, normal), normalize(vec3(0.3, 1.0, 0.2))), 0.0), 6.0);
    }
    color = mix(color, vec3(1.0, 0.96, 0.9), uHit * 0.75);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export interface Look {
  hull: string;
  trim: string;
  /** The colour of whoever it belongs to: its running lights and engines. */
  pilot: string;
  /** Which of MARKS it wears. */
  mark?: string;
}

/** How a pilot's ship looks, in their livery. */
export function shipLook(livery: Livery = DEFAULT_LIVERY, pilot: string): Look {
  return {
    hull: (HULL_PAINTS.find((paint) => paint.id === livery.hull) ?? HULL_PAINTS[0]!).color,
    trim: (TRIM_PAINTS.find((paint) => paint.id === livery.trim) ?? TRIM_PAINTS[0]!).color,
    pilot,
    mark: livery.mark,
  };
}

/** Something that belongs to nobody: dark, with a cast of the colour that says what it is, and lit in it. */
export const darkLook = (color: string, cast = 0.13): Look => ({ hull: `#${new THREE.Color('#33323f').lerp(new THREE.Color(color), cast).getHexString()}`, trim: color, pilot: color });

export type CraftMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

export function buildCraft(craft: Craft, look: Look, fins = 'none'): CraftMesh {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.DoubleSide,
    uniforms: {
      uHull: { value: new THREE.Color() },
      uTrim: { value: new THREE.Color() },
      uPilot: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3() },
      uSunColor: { value: new THREE.Color('#ffffff') },
      uMark: { value: 0 },
      uLit: { value: 1 },
      uBurn: { value: 0 },
      uHit: { value: 0 },
    },
  });
  const mesh = new THREE.Mesh(shapeOf(craft, fins), material);
  repaint(mesh, look);
  return mesh;
}

export function repaint(mesh: CraftMesh, look: Look): void {
  const { uniforms } = mesh.material;
  uniforms.uHull!.value.set(look.hull);
  uniforms.uTrim!.value.set(look.trim);
  uniforms.uPilot!.value.set(look.pilot);
  uniforms.uMark!.value = Math.max(0, MARKS.findIndex((mark) => mark.id === look.mark));
}
