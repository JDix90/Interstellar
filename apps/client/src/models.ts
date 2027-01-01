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
  // What is in the middle of a breaker: a light, held in ribs that close round it like the fingers of a hand. The rest of it is in swarm.ts.
  breaker: (k: Kit) => {
    k.ball([0, 0, 0], [0.36, 0.3, 0.32], ENGINE, 10, 0.12);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.2;
      const long = i % 2 ? 1.06 : 0.86;
      const [cos, sin] = [Math.cos(a), Math.sin(a) * 0.8];
      // Along the rib: how far along it is, how far out, and how wide and deep it is there.
      const spine = ([[-0.72, 0.1, 0.09, 0.07], [-0.46, 0.5, 0.12, 0.1], [0.02, 0.66, 0.1, 0.1], [0.5 * long, 0.5, 0.06, 0.07], [0.98 * long, 0.12, 0.01, 0.01]] as const).map(([x, out, wide, deep]) => {
        const at = (r: number, side: number): V3 => [x, sin * r + cos * side, cos * r - sin * side];
        return [at(out + deep, 0), at(out, wide), at(out - deep, 0), at(out, -wide)] as const;
      });
      for (let n = 1; n < spine.length; n++) {
        const [p, q] = [spine[n - 1]!, spine[n]!];
        // Its inner edges are lit by what it holds.
        k.quad(p[0], q[0], q[1], p[1], HULL).quad(p[0], q[0], q[3], p[3], PLATE).quad(p[2], q[2], q[1], p[1], n === 2 || n === 3 ? TRIM : PLATE).quad(p[2], q[2], q[3], p[3], HULL);
      }
    }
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
  // What the Tide carried off: taken apart, sorted by size and laid out in rows, each piece with a light on it.
  wreck: (k) => {
    // Lengths of hull, then plates, then engine bells, then whatever is left.
    const rows: [count: number, deep: number, high: number, lay: (x: number, z: number) => void][] = [
      [3, 0.52, 0.26, (x, z) => k.tube([x, 0, z], 0.24, 0.3, 0.26, HULL, true, 6)],
      [4, 0.34, 0.06, (x, z) => k.box([x, 0.03, z], [0.42, 0.05, 0.3], PLATE)],
      [6, 0.22, 0.18, (x, z) => k.tube([x, 0, z], 0.16, 0.11, 0.05, METAL, true, 8)],
      [9, 0.1, 0.1, (x, z) => k.box([x, 0.05, z], [0.1, 0.09, 0.09], HULL)],
    ];
    let z = -0.95;
    for (const [count, deep, high, lay] of rows) {
      z += deep / 2;
      for (let i = 0; i < count; i++) {
        const x = ((i - (count - 1) / 2) * 2.6) / count;
        lay(x, z);
        k.box([x, high + 0.05, z], [0.05, 0.05, 0.05], TRIM);
      }
      z += deep / 2 + 0.26;
    }
  },
  // A ship with nobody at the helm: whole, dark but for one lamp in its cabin, and a door left open.
  adrift: (k) => {
    k.loft([[1.2, 0.08, 0.08, 0.06], [0.8, 0.26, 0.22, 0.16], [-0.5, 0.32, 0.26, 0.2], [-0.95, 0.22, 0.18, 0.14]], HULL, 0.62);
    k.loft([[0.98, 0.12, 0.05, 0], [0.76, 0.19, 0.1, 0], [0.5, 0.15, 0.03, 0]], GLASS, 0.6, 0, 0.16).ball([0.62, 0.32, 0], [0.09, 0.08, 0.09], TRIM);
    k.box([-0.2, 0.02, 0.33], [0.34, 0.26, 0.03], METAL).box([0.04, 0.02, 0.5], [0.06, 0.26, 0.34], PLATE, 0.5);
    k.pair([-0.6, 0, 0.44], [0.7, 0.18, 0.2], PLATE).pair([-0.98, 0, 0.44], [0.1, 0.14, 0.15], METAL).box([-0.5, 0.3, 0], [0.5, 0.1, 0.12], PLATE);
    // What was let out of it, on a line.
    k.box([-0.2, 0.02, 0.92], [0.02, 0.02, 1.1], METAL).box([-0.2, 0.02, 1.5], [0.14, 0.2, 0.12], TRIM);
  },
  // What the two crews are arguing over: half a hauler, its hold open and full.
  claim: (k) => {
    k.loft([[1.3, 0.34, 0.3, 0.26], [0.2, 0.38, 0.32, 0.28], [-0.7, 0.34, 0.28, 0.26], [-0.95, 0.2, 0.12, 0.2]], HULL, 0.5, 0.05, -0.06);
    for (const x of [0.95, 0.45, -0.05]) k.box([x, 0.3, 0], [0.34, 0.06, 0.44], METAL).box([x, 0.36, 0.05], [0.26, 0.14, 0.3], TRIM, 0.1);
    k.box([-1.25, 0.12, 0.3], [0.34, 0.05, 0.26], PLATE, 0.7, 0.5).box([-1.35, -0.1, -0.35], [0.22, 0.2, 0.2], TRIM, 0.4, 0.3).box([-1.05, 0, 0], [0.4, 0.04, 0.04], METAL, 0.4);
  },
  // A crew's own ship: a squat tug with a grab held out ahead of it.
  crew: (k) => {
    k.loft([[0.7, 0.2, 0.16, 0.12], [0.35, 0.4, 0.3, 0.2], [-0.5, 0.42, 0.3, 0.22], [-0.85, 0.3, 0.2, 0.16]], HULL, 0.64);
    k.loft([[0.62, 0.15, 0.06, 0], [0.38, 0.26, 0.14, 0], [0.12, 0.2, 0.04, 0]], GLASS, 0.6, 0, 0.2).box([-0.3, 0.34, 0], [0.5, 0.1, 0.5], PLATE).box([-0.3, 0.41, 0], [0.4, 0.03, 0.12], TRIM);
    k.pair([0.95, 0, 0.34], [0.7, 0.1, 0.1], METAL, -0.1).pair([1.34, 0, 0.26], [0.16, 0.14, 0.2], TRIM, -0.5).pair([-0.2, 0, 0.56], [0.8, 0.2, 0.2], PLATE);
    for (const z of [0.3, -0.3]) k.tube([-0.92, 0, z], 0.16, 0.16, 0.13, METAL);
  },
  // A frame round nothing at all, far too large for a door, and what it opens on is not the space behind it.
  door: (k) => {
    for (const side of [-1, 1]) {
      k.box([0, 0, side * 1.05], [0.3, 2.3, 0.26], HULL).box([0, 0, side * 0.9], [0.12, 2, 0.05], TRIM);
      for (const y of [-0.75, 0, 0.75]) k.box([0, y, side * 1.24], [0.42, 0.2, 0.16], PLATE);
    }
    k.box([0, 1.15, 0], [0.34, 0.3, 2.5], HULL).box([0, -1.15, 0], [0.34, 0.3, 2.5], HULL).box([0, 0.97, 0], [0.12, 0.05, 1.8], TRIM).box([0, -0.97, 0], [0.12, 0.05, 1.8], TRIM);
    k.box([0, 1.36, 0], [0.2, 0.14, 1.4], PLATE).box([0, 0, 0], [0.02, 1.9, 1.78], GLASS);
  },
  // A great ear: a dish turned to nothing in particular, on a mast of cabins.
  post: (k) => {
    k.tube([0, -0.5, 0], 1.3, 0.16, 0.12, PLATE, true, 6);
    for (const y of [-0.95, -0.55]) k.tube([0, y, 0], 0.26, 0.4, 0.4, HULL, true, 8).tube([0, y, 0], 0.07, 0.42, 0.42, TRIM, true, 8);
    // The dish, by its ribs and rings.
    for (const [r, x] of [[0.45, 0.1], [0.85, 0.26], [1.25, 0.52]] as const) {
      const at = (i: number, out = 0): V3 => [x + 0.12 + out, 0.5 + Math.cos((i / 14) * Math.PI * 2) * r, Math.sin((i / 14) * Math.PI * 2) * r];
      for (let i = 0; i < 14; i++) k.quad(at(i), at(i + 1), at(i + 1, 0.06), at(i, 0.06), r > 1 ? TRIM : PLATE);
    }
    for (let i = 0; i < 7; i++) {
      const [c, s] = [Math.cos((i / 7) * Math.PI * 2), Math.sin((i / 7) * Math.PI * 2)];
      const [c2, s2] = [Math.cos(((i + 1) / 7) * Math.PI * 2), Math.sin(((i + 1) / 7) * Math.PI * 2)];
      k.quad([0.04, 0.5, 0], [0.38, 0.5 + c * 0.85, s * 0.85], [0.64, 0.5 + c * 1.25, s * 1.25], [0.5, 0.5 + (c + c2) * 0.42, (s + s2) * 0.42], HULL);
    }
    k.box([0.62, 0.5, 0], [1.1, 0.04, 0.04], METAL).ball([1.18, 0.5, 0], [0.1, 0.1, 0.1], TRIM);
  },
  // Three boats tied up together under strings of lamps.
  market: (k) => {
    for (const [z, x] of [[0, 0.1], [0.85, -0.2], [-0.85, -0.1]] as const) {
      k.loft([[x + 1, 0.08, 0.06, 0.08], [x + 0.6, 0.26, 0.12, 0.16], [x - 0.8, 0.28, 0.12, 0.18], [x - 1, 0.2, 0.1, 0.14]], HULL, 0.6, z);
      k.box([x - 0.05, 0.02, z], [1.2, 0.12, 0.5], PLATE);
      for (const at of [-0.45, 0, 0.45]) k.box([x + at, 0.24, z], [0.3, 0.05, 0.56], at === 0 ? PILOT : METAL, 0, 0.12).box([x + at, 0.12, z + 0.2], [0.2, 0.1, 0.12], TRIM);
    }
    for (const x of [-0.7, 0.55]) k.box([x, 0.45, 0], [0.05, 0.9, 0.05], METAL);
    for (let i = 0; i < 9; i++) k.box([-0.7 + (i / 8) * 1.25, 0.86 - Math.sin((i / 8) * Math.PI) * 0.18, 0], [0.07, 0.07, 0.07], TRIM);
    for (const x of [-0.7, 0.55]) for (let i = 1; i < 5; i++) k.pair([x, 0.86 - i * 0.13, i * 0.2], [0.06, 0.06, 0.06], TRIM);
    k.box([-0.3, 0, 0.43], [0.1, 0.05, 0.6], METAL).box([-0.3, 0, -0.43], [0.1, 0.05, 0.6], METAL);
  },
};

/** What is left of a den that was blown up. */
const RUIN = (k: Kit) => {
  k.box([0, 0, 0], [0.8, 0.55, 0.6], HULL, 0.4, 0.3).box([0, 0, 0], [0.84, 0.1, 0.64], TRIM, 0.4, 0.3).box([-0.6, -0.2, 0.5], [0.4, 0.3, 0.3], PLATE, 1, 0.5);
  spokes(7, (a) => k.box([Math.cos(a) * 0.9, Math.sin(a * 3) * 0.14, Math.sin(a) * 0.9], [0.16, 0.1, 0.8], a > 3 ? TRIM : PLATE, a + 0.35, 0.5));
};

/** How many kinds of great wreck there are to see. */
export const WRECKS = 3;
/**
 * A great old ship, long dead: a bow broken off and turned aside, a middle of
 * bare ribs, and a stern whose engines are cold. It is 2 long like anything
 * else, but drawn many times the size of a ship. `n` is which of them it is.
 */
function wreckHull(k: Kit, n: number): void {
  const at = (i: number) => odd(i, n + 1);
  const turned = (n % 2 ? -1 : 1) * 0.05;
  // The bow, with what is left of a bridge.
  k.loft([[1, 0.025, 0.03, 0.05], [0.84, 0.085, 0.08, 0.08], [0.58, 0.14, 0.13, 0.12], [0.42, 0.15, 0.1, 0.14], [0.36, 0.11, 0.04, 0.12]], HULL, 0.55, turned, 0.02);
  k.box([0.62, 0.17, turned], [0.16, 0.08, 0.12], PLATE).box([0.59, 0.235, turned], [0.08, 0.06, 0.16], PLATE, 0, 0.1).tube([0.56, 0.32, turned], 0.15, 0.006, 0.003, METAL, true, 4);
  k.pair([0.66, 0.02, 0.14 + Math.abs(turned)], [0.24, 0.035, 0.04], PLATE).box([0.47, 0.13, turned], [0.06, 0.03, 0.2], METAL);
  // Ribs that plates have come away from, some of them broken short.
  const ribs = 7;
  for (let i = 0; i < ribs; i++) {
    const x = 0.33 - i * 0.082;
    const [w, h, lean] = [0.155 + at(i) * 0.012, 0.13, (at(i + 20) - 0.5) * 0.05];
    const around: V3[] = [[x, h, w * 0.5], [x + lean, 0, w], [x, -h, w * 0.5], [x, -h, -w * 0.5], [x + lean, 0, -w], [x, h, -w * 0.5]];
    const open = Math.floor(at(i + 40) * 9);
    for (let j = 0; j < 6; j++) if (j !== open) strut(k, around[j]!, around[(j + 1) % 6]!, 0.0095, METAL, 4);
    if (at(i + 60) > 0.45) k.box([x - 0.04, (at(i + 70) - 0.5) * 0.14, (at(i + 80) > 0.5 ? 1 : -1) * w * 0.93], [0.09, 0.1, 0.012], HULL, 0, at(i + 90) - 0.5);
  }
  strut(k, [0.44, -0.125, 0], [-0.3, -0.125, 0], 0.018, PLATE);
  strut(k, [0.4, 0.12, 0.05], [0.02 + at(3) * 0.1, 0.128, 0.05], 0.011, METAL, 4);
  strut(k, [-0.3, 0.12, -0.05], [-0.1 - at(4) * 0.08, 0.126, -0.05], 0.011, METAL, 4);
  // The stern, and its engines.
  k.loft([[-0.25, 0.12, 0.1, 0.13], [-0.34, 0.165, 0.15, 0.14], [-0.68, 0.18, 0.16, 0.15], [-0.86, 0.14, 0.13, 0.12]], HULL, 0.6, 0, -0.01);
  k.box([-0.55, 0.175, 0], [0.3, 0.05, 0.14], PLATE).pair([-0.6, 0, 0.19], [0.34, 0.12, 0.05], PLATE).box([-0.44, 0.19, 0.05], [0.05, 0.1, 0.03], METAL, 0, 0.3);
  for (const [y, z] of [[0.05, 0.085], [0.05, -0.085], [-0.07, 0]] as const) k.tube([-0.93, y, z], 0.14, 0.066, 0.05, PLATE, false, 9).tube([-1, y, z], 0.03, 0.05, 0.05, METAL, false, 9);
  // One fin still on it, and one that is not.
  k.plate([[-0.5, 0.18], [-0.82, 0.18], [-0.9, 0.42], [-0.76, 0.42]], -0.02, 0.018, PLATE, 0.14);
  k.box([-0.3 - at(7) * 0.3, -0.05 + at(8) * 0.1, -0.34], [0.28, 0.018, 0.16], PLATE, at(9) * 2, 0.5);
  // What has come off it, and never gone far.
  for (let i = 0; i < 16; i++) {
    const [x, out, a] = [at(i + 100) * 1.5 - 0.7, 0.2 + at(i + 120) * 0.2, at(i + 140) * Math.PI * 2];
    const size = 0.012 + at(i + 160) * 0.036;
    k.box([x, Math.sin(a) * out * 0.6, Math.cos(a) * out], [size * 2, size * 0.5, size], i % 3 ? PLATE : METAL, at(i + 180) * 6, at(i + 200) * 6);
  }
}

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

/** A bar between two points, so thick. */
function strut(k: Kit, a: V3, b: V3, thick: number, part: Part, sides = 5): void {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(dx, dy, dz) || 1;
  const along: V3 = [dx / length, dy / length, dz / length];
  // Any two directions across it will do.
  const flat = Math.hypot(along[0], along[2]);
  const u: V3 = flat < 0.01 ? [1, 0, 0] : [-along[2] / flat, 0, along[0] / flat];
  const w: V3 = [along[1] * u[2] - along[2] * u[1], along[2] * u[0] - along[0] * u[2], along[0] * u[1] - along[1] * u[0]];
  const at = (end: V3, i: number): V3 => {
    const [c, s] = [Math.cos((i / sides) * Math.PI * 2) * thick, Math.sin((i / sides) * Math.PI * 2) * thick];
    return [end[0] + u[0] * c + w[0] * s, end[1] + u[1] * c + w[1] * s, end[2] + u[2] * c + w[2] * s];
  };
  for (let i = 0; i < sides; i++) k.quad(at(a, i), at(b, i), at(b, i + 1), at(a, i + 1), part);
}

/** Always the same number from 0 to 1 for the same place in a row, for things of which no two are alike. */
const odd = (i: number, salt = 0): number => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * The relics: each a thing no yard could build, and so large that ships fly
 * through it. The first shape of each is what stands still, and the others are
 * parts that move by themselves: see RELIC_MOVES in fieldScene.ts. Ships fly
 * level with y = 0. What is written on them is at the marks in the shared rules.
 */
const RELIC: Record<RelicPower, readonly ((kit: Kit) => void)[]> = {
  // A star in a cage that is open on one side, hung between two spires.
  lantern: [
    (k) => {
      k.ball([0, 0, 0], [0.4, 0.4, 0.4], TRIM, 22);
      // The bars of the cage. There are none on the side that it shines out of.
      for (let i = 2; i <= 16; i++) {
        const yaw = Math.PI + (i / 18) * Math.PI * 2;
        const bar = (n: number): V3 => {
          const up = ((n / 14) * 0.92 + 0.04) * Math.PI;
          return [Math.cos(yaw) * Math.sin(up) * 1.02, Math.cos(up) * 1.12, Math.sin(yaw) * Math.sin(up) * 1.02];
        };
        for (let n = 0; n < 14; n++) strut(k, bar(n), bar(n + 1), i % 4 === 2 ? 0.034 : 0.018, i % 4 === 2 ? HULL : PLATE, 4);
        if (i % 4 === 2) for (const n of [4, 10]) k.ball(bar(n), [0.05, 0.05, 0.05], TRIM, 6);
      }
      // Two rings round it, with room for ships between them.
      for (const up of [0.17, -0.17]) k.ring([0, up, 0], 1.16, 0.055, HULL, 60).ring([0, up * 1.35, 0], 1.16, 0.016, TRIM, 60);
      spokes(20, (a) => {
        if (Math.cos(a) < -0.9) return;
        k.box([Math.cos(a) * 1.16, 0, Math.sin(a) * 1.16], [0.035, 0.36, 0.05], PLATE, a);
      });
      // Where those who looked after it lived.
      for (let i = 0; i < 26; i++) {
        const a = -2.5 + i * 0.2;
        const h = 0.05 + odd(i) * 0.16;
        k.box([Math.cos(a) * 1.23, 0.17 + h / 2, Math.sin(a) * 1.23], [0.05 + odd(i, 1) * 0.05, h, 0.06], i % 3 ? HULL : PLATE, a);
        if (i % 4 === 0) k.box([Math.cos(a) * 1.27, 0.17 + h * 0.7, Math.sin(a) * 1.27], [0.02, 0.02, 0.03], TRIM, a);
      }
      for (const up of [1, -1]) {
        k.tube([0, up * 1.16, 0], 0.12, 0.3, 0.3, HULL, true, 12).ring([0, up * 1.1, 0], 0.34, 0.03, TRIM, 24);
        for (let n = 0; n < 5; n++) k.tube([0, up * (1.28 + n * 0.17), 0], 0.15, 0.17 - n * 0.032, 0.17 - n * 0.032, n % 2 ? PLATE : HULL, true, 8);
        strut(k, [0, up * 2.05, 0], [0, up * 2.5, 0], 0.012, METAL);
        k.ball([0, up * 2.5, 0], [0.03, 0.03, 0.03], TRIM, 6);
        spokes(4, (a) => strut(k, [Math.cos(a + 0.4) * 0.3, up * 1.2, Math.sin(a + 0.4) * 0.3], [Math.cos(a + 0.4) * 0.05, up * 1.85, Math.sin(a + 0.4) * 0.05], 0.015, METAL, 4));
      }
      // The frame that has the rule cut into it.
      k.box([1.3, 0, 0], [0.05, 0.5, 0.42], HULL).box([1.268, 0.1, 0], [0.012, 0.03, 0.32], TRIM).box([1.268, 0.02, 0], [0.012, 0.03, 0.26], TRIM).box([1.268, -0.1, 0.05], [0.012, 0.015, 0.1], METAL);
    },
    // Two shutters that go round the light for ever.
    (k) => {
      for (const from of [0, Math.PI]) {
        for (const up of [0.2, 0, -0.2]) k.ring([0, up, 0], 0.62, 0.05, PLATE, 10, from, from + 0.8);
        for (let i = 0; i <= 4; i++) k.box([Math.cos(from + i * 0.2) * 0.62, 0, Math.sin(from + i * 0.2) * 0.62], [0.02, 0.56, 0.05], METAL, from + i * 0.2);
      }
      k.ring([0, -0.3, 0], 0.62, 0.015, HULL, 40).ring([0, 0.3, 0], 0.62, 0.015, HULL, 40);
    },
  ],
  // A slip as long as a city is wide, under a hammer between two towers.
  anvil: [
    (k) => {
      k.loft([[1.7, 0.1, 0.02, 0.1], [1.2, 0.42, 0.06, 0.24], [-1.2, 0.5, 0.06, 0.3], [-1.55, 0.3, 0.04, 0.2]], HULL, 0.8, 0, -0.5);
      k.box([-0.05, -0.435, 0], [2.3, 0.016, 0.16], TRIM).box([-0.1, -0.86, 0], [1.9, 0.2, 0.62], PLATE).box([-0.1, -1.02, 0], [1.3, 0.12, 0.9], HULL);
      for (let i = 0; i < 9; i++) k.box([-0.9 + i * 0.22, -0.8, 0], [0.05, 0.3, 0.72], i % 2 ? HULL : METAL);
      // The cradle: ribs worn to the shape of one kind of hull.
      for (let i = 0; i < 13; i++) {
        const x = -1.15 + i * 0.19;
        const wide = 0.42 + 0.12 * Math.sin((i / 12) * Math.PI);
        for (const side of [1, -1]) {
          const rib = (n: number): V3 => [x, -0.46 + 0.42 * (n / 5) ** 1.6, side * (0.2 + wide * Math.sin((n / 5) * 1.35))];
          for (let n = 0; n < 5; n++) strut(k, rib(n), rib(n + 1), 0.028 - n * 0.003, i % 3 ? PLATE : HULL, 4);
          if (i % 3 === 0) k.box(rib(5), [0.03, 0.03, 0.03], TRIM);
        }
      }
      // The two towers, and what the hammer hangs from.
      for (const side of [1, -1]) {
        for (const x of [-0.24, 0.24]) strut(k, [x, -0.9, side * 0.95], [x * 0.55, 1.75, side * 0.84], 0.06, HULL, 6);
        for (let n = 0; n < 9; n++) {
          const [y, w] = [-0.7 + n * 0.28, 0.24 - n * 0.013];
          const z = side * (0.94 - n * 0.012);
          strut(k, [-w, y, z], [w, y + 0.28, z], 0.018, METAL, 4);
          strut(k, [w, y, z], [-w, y + 0.28, z], 0.018, METAL, 4);
          k.box([0, y, z], [w * 2.1, 0.03, 0.07], PLATE);
          if (n % 3 === 1) k.box([0, y + 0.04, z + side * 0.05], [0.05, 0.02, 0.02], TRIM);
        }
        k.box([0, 1.78, side * 0.84], [0.5, 0.16, 0.26], HULL).box([0, -0.98, side * 0.96], [0.74, 0.2, 0.34], HULL);
        // Arms that once held what was being mended.
        for (const x of [-0.75, 0.75]) {
          k.box([x, -0.42, side * 0.86], [0.16, 0.3, 0.16], PLATE);
          strut(k, [x, -0.28, side * 0.86], [x + side * 0.12, 0.42, side * 0.98], 0.03, HULL, 5);
          strut(k, [x + side * 0.12, 0.42, side * 0.98], [x + 0.3 * side, 0.3, side * 0.6], 0.022, PLATE, 5);
          k.box([x + 0.3 * side, 0.27, side * 0.6], [0.06, 0.05, 0.06], TRIM);
        }
      }
      k.box([0, 1.88, 0], [0.34, 0.12, 1.9], PLATE).box([0, 1.96, 0], [0.12, 0.06, 1.5], METAL);
      for (let i = 0; i < 7; i++) k.box([0, 1.98 + odd(i, 3) * 0.1, -0.6 + i * 0.2], [0.1 + odd(i) * 0.12, 0.1 + odd(i, 3) * 0.2, 0.1], i % 2 ? HULL : PLATE);
      for (const z of [0.2, -0.2]) strut(k, [0, 0.6, z], [0, 1.86, z], 0.022, METAL);
      // The slate, still lit.
      strut(k, [-0.75, -0.3, 0.86], [-0.75, 0.06, 0.8], 0.02, METAL, 4);
      k.box([-0.75, 0.12, 0.8], [0.24, 0.16, 0.02], METAL).box([-0.75, 0.12, 0.785], [0.2, 0.12, 0.012], TRIM);
    },
    // The hammer.
    (k) => {
      k.box([0, 0.3, 0], [0.46, 0.34, 0.6], METAL).box([0, 0.12, 0], [0.42, 0.05, 0.56], TRIM).box([0, 0.52, 0], [0.34, 0.12, 0.5], HULL).box([0, 0.64, 0], [0.2, 0.14, 0.52], PLATE);
      for (const side of [1, -1]) k.box([0, 0.3, side * 0.32], [0.3, 0.2, 0.04], HULL).box([0, 0.3, side * 0.35], [0.2, 0.03, 0.012], TRIM);
    },
  ],
  // Spires in a ring, no two alike, round a seat that nobody has.
  crown: [
    (k) => {
      k.ring([0, -0.34, 0], 1.16, 0.12, HULL, 54).ring([0, -0.24, 0], 1.16, 0.03, TRIM, 54).ring([0, -0.5, 0], 1.08, 0.08, PLATE, 54).ring([0, -0.62, 0], 0.98, 0.05, METAL, 54);
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2;
        const [c, n] = [Math.cos(a), Math.sin(a)];
        // The first is the oldest, and its gold has come away from the bottom of it.
        const h = i === 0 ? 1.95 : 0.65 + odd(i, 5) * 0.95;
        const at = (y: number, r = 1.16): V3 => [c * r, y, n * r];
        const lean = i === 0 ? 0 : (odd(i, 7) - 0.4) * 0.22;
        const steps = 4 + (i % 3);
        for (let q = 0; q < steps; q++) {
          const [lo, hi] = [-0.28 + (q / steps) * h, -0.28 + ((q + 1) / steps) * h];
          strut(k, at(lo, 1.16 + lean * (q / steps)), at(hi, 1.16 + lean * ((q + 1) / steps)), (0.12 - q * 0.02) * (i === 0 ? 1.25 : 0.7 + odd(i) * 0.5), i === 0 && q < 2 ? METAL : (q + i) % 2 ? PLATE : HULL, 4 + (i % 4));
          if (i % 2 === q % 2) k.box(at(lo, 1.16 + lean * (q / steps)), [0.2 - q * 0.03, 0.025, 0.2 - q * 0.03], TRIM, -a);
        }
        const top = at(-0.28 + h + 0.05, 1.16 + lean);
        if (i % 4 === 1) for (const w of [-0.07, 0.07]) strut(k, top, [top[0] - n * w, top[1] + 0.22, top[2] + c * w], 0.016, HULL, 4);
        if (i % 4 === 3) k.ring([top[0], top[1] + 0.06, top[2]], 0.08, 0.016, TRIM, 12);
        else k.ball(top, [0.045, 0.07, 0.045], TRIM, 6);
        // Halls at the foot of each, and between them.
        for (let b = 0; b < 3; b++) {
          const beside = a + 0.12 + b * 0.09;
          const tall = 0.08 + odd(i * 3 + b, 9) * 0.2;
          k.box([Math.cos(beside) * 1.2, -0.26 + tall / 2, Math.sin(beside) * 1.2], [0.08, tall, 0.07], b % 2 ? PLATE : HULL, -beside);
          if (b === 1) k.box([Math.cos(beside) * 1.25, -0.26 + tall * 0.6, Math.sin(beside) * 1.25], [0.015, 0.02, 0.04], TRIM, -beside);
        }
      }
      // The seat, on a stem, joined to the ring by five walks. It faces outwards.
      k.tube([0, -0.5, 0], 0.12, 0.46, 0.4, PLATE, true, 15).tube([0, -0.41, 0], 0.06, 0.34, 0.32, HULL, true, 15).ring([0, -0.43, 0], 0.4, 0.014, TRIM, 40).tube([0, -0.9, 0], 0.7, 0.05, 0.16, METAL, true, 8);
      spokes(5, (a) => {
        strut(k, [Math.cos(a + 0.6) * 0.38, -0.46, Math.sin(a + 0.6) * 0.38], [Math.cos(a + 0.6) * 1.08, -0.4, Math.sin(a + 0.6) * 1.08], 0.025, METAL, 4);
        strut(k, [0, -1.2, 0], [Math.cos(a + 0.6) * 0.98, -0.6, Math.sin(a + 0.6) * 0.98], 0.016, METAL, 4);
      });
      k.box([0, -0.27, 0], [0.24, 0.22, 0.26], HULL).box([-0.11, 0.06, 0], [0.05, 0.56, 0.26], HULL).box([-0.08, 0.2, 0], [0.012, 0.14, 0.12], TRIM);
      for (const side of [1, -1]) k.box([0.02, -0.12, side * 0.15], [0.22, 0.06, 0.05], PLATE);
      for (let i = 0; i < 6; i++) k.box([-0.05 + i * 0.03, -0.085, 0.15], [0.014, 0.012, 0.03], i === 5 ? TRIM : METAL);
    },
    // A band of lights over it, that goes the other way.
    (k) => {
      spokes(40, (a) => k.box([Math.cos(a) * 0.62, 0.62 + 0.04 * Math.sin(a * 5), Math.sin(a) * 0.62], [0.03, 0.02, 0.012], TRIM, -a));
      k.ring([0, 0.62, 0], 0.66, 0.008, METAL, 48);
    },
  ],
  // Three rings, one inside another, each turning on an axis of its own, round a needle.
  compass: [
    (k) => {
      // What the outer ring turns between, where its names begin.
      for (const side of [1, -1]) {
        k.tube([side * 1.72, 0, 0], 0.16, 0.13, 0.13, HULL, false, 10).tube([side * 1.84, 0, 0], 0.1, 0.09, 0.05, PLATE, false, 8).box([side * 1.72, 0.17, 0], [0.12, 0.1, 0.1], HULL).box([side * 1.72, 0.23, 0], [0.05, 0.02, 0.04], TRIM);
        for (const up of [1, -1]) strut(k, [side * 1.8, up * 0.08, 0], [side * 1.95, up * 0.42, 0], 0.014, METAL, 4);
      }
      k.ball([0, 0, 0], [0.13, 0.13, 0.13], TRIM, 14).ring([0, 0, 0], 0.2, 0.018, HULL, 24);
    },
    // The outer ring, with a lamp by each name. One of them is not quite out.
    (k) => {
      k.ring([0, 0, 0], 1.62, 0.05, HULL, 96).ring([0, 0.045, 0], 1.585, 0.01, TRIM, 96).ring([0, -0.045, 0], 1.655, 0.01, PLATE, 96);
      for (let i = 0; i < 90; i++) {
        const a = ((i + 0.5) / 90) * Math.PI * 2;
        k.box([Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7], [0.035, 0.02 + odd(i) * 0.03, 0.05], i === 84 ? TRIM : METAL, -a);
      }
      spokes(8, (a) => k.box([Math.cos(a + 0.39) * 1.62, 0, Math.sin(a + 0.39) * 1.62], [0.14, 0.13, 0.2], PLATE, -a - 0.39));
    },
    (k) => {
      k.ring([0, 0, 0], 1.2, 0.045, PLATE, 72).ring([0, 0, 0], 1.14, 0.012, TRIM, 72);
      spokes(24, (a) => k.box([Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], [0.05, 0.115, 0.02], HULL, -a));
      for (const side of [1, -1]) k.tube([0, 0, side * 1.25], 0.12, 0.1, 0.1, HULL, true, 10).box([0, 0.08, side * 1.25], [0.04, 0.02, 0.04], TRIM);
    },
    // The inner ring, cut with courses that all end at the same point.
    (k) => {
      k.ring([0, 0, 0], 0.78, 0.04, HULL, 56);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        k.box([Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72], [0.05 + odd(i) * 0.05, 0.012, 0.012], TRIM, -a);
      }
      spokes(4, (a) => k.box([Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78], [0.1, 0.11, 0.12], PLATE, -a));
    },
    // The needle.
    (k) => {
      k.loft([[0.66, 0.006, 0.006, 0.006], [0.1, 0.055, 0.03, 0.03]], TRIM, 0.4).loft([[-0.1, 0.055, 0.03, 0.03], [-0.6, 0.006, 0.006, 0.006]], METAL, 0.4);
    },
  ],
  // An anchor's weight, at the end of a chain that goes off into the dark.
  anchor: [
    (k) => {
      for (let n = 0; n < 8; n++) k.tube([0, 0.42 - n * 0.24, 0], 0.22, 0.115 + n * 0.009, 0.124 + n * 0.009, n % 2 ? PLATE : HULL, true, 10);
      for (const y of [0.3, -0.18, -0.66, -1.1]) k.ring([0, y, 0], 0.17, 0.014, TRIM, 20);
      // The bar across the top of it.
      k.loft([[0.1, 0.1, 0.08, 0.08], [-0.1, 0.1, 0.08, 0.08]], HULL, 0.6, 0, 0.44);
      for (const side of [1, -1]) {
        for (let n = 0; n < 6; n++) k.box([0, 0.44, side * (0.14 + n * 0.13)], [0.13 - n * 0.008, 0.12 - n * 0.008, 0.115], n % 2 ? PLATE : HULL);
        k.ball([0, 0.44, side * 0.94], [0.1, 0.1, 0.1], HULL, 10).ring([0, 0.44, side * 0.94], 0.12, 0.012, TRIM, 16);
        // Two arms curving up from the foot, with a fluke on each.
        const arm = (t: number): V3 => [0, -0.32 - Math.cos(t * 1.32) * 1.12, side * Math.sin(t * 1.32) * 1.12];
        for (let n = 0; n < 12; n++) strut(k, arm(n / 12), arm((n + 1) / 12), 0.15 - n * 0.006, n % 3 === 1 ? PLATE : HULL, 7);
        for (let n = 1; n < 12; n += 2) k.box([0.13 - n * 0.004, arm(n / 12)[1], arm(n / 12)[2]], [0.03, 0.03, 0.05], TRIM);
        k.loft([[0.34, 0.02, 0.02, 0.02], [0.1, 0.12, 0.3, 0.2], [-0.1, 0.12, 0.3, 0.2], [-0.34, 0.02, 0.02, 0.02]], PLATE, 0.4, side * 1.1, -0.5);
        strut(k, [0, -0.3, side * 1.12], [0, -0.02, side * 1.24], 0.05, HULL, 5);
        k.ball([0, 0, side * 1.25], [0.04, 0.05, 0.04], TRIM, 6);
      }
      k.ball([0, -1.44, 0], [0.24, 0.2, 0.32], HULL, 14);
      // The plate, and the lever under it.
      k.box([0.02, 0.44, 0.52], [0.2, 0.26, 0.26], HULL).box([0.128, 0.48, 0.52], [0.012, 0.1, 0.2], TRIM).box([0.15, 0.36, 0.52], [0.09, 0.025, 0.05], METAL);
      // Somebody's scaffolding, half way up it.
      for (let n = 0; n < 5; n++) {
        const y = -0.62 + n * 0.17;
        k.box([0.02, y, -0.27], [0.24, 0.012, 0.22], METAL);
        for (const x of [-0.09, 0.13]) strut(k, [x, y, -0.37], [x, y + 0.17, -0.37], 0.008, METAL, 4);
        strut(k, [n % 2 ? -0.09 : 0.13, y, -0.37], [n % 2 ? 0.13 : -0.09, y + 0.17, -0.37], 0.006, METAL, 4);
      }
    },
    // The chain. Each link is newer than the one before.
    (k) => {
      let [x, y, z] = [0, 0.62, 0];
      for (let i = 0; i < 26; i++) {
        const r = 0.17;
        const roll = (i % 2) * (Math.PI / 2);
        const bend = (n: number): V3 => {
          const a = (n / 12) * Math.PI * 2;
          const [along, out] = [Math.sin(a) * r * 1.25, Math.cos(a) * r * 0.72];
          return [x + along * 0.42 + out * Math.sin(roll) * 0.9, y + along * 0.9 - out * Math.sin(roll) * 0.42, z + out * Math.cos(roll) + along * 0.1];
        };
        for (let n = 0; n < 12; n++) strut(k, bend(n), bend(n + 1), 0.036, i % 7 === 5 ? TRIM : i < 9 ? METAL : HULL, 4);
        x += r * 1.95 * 0.42; y += r * 1.95 * 0.9; z += r * 0.2;
      }
    },
  ],
};
/** How many shapes each relic is made of, with the one that stands still. */
export const relicShapes = (power: RelicPower): number => RELIC[power].length;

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

export type Craft = `wreck-${number}` | Fit | 'freighter' | 'raider' | `raider-${RaiderCraft}` | 'breaker' | 'battery' | 'rising' | `relic-${RelicPower}` | `relic-${RelicPower}-${number}` | `warden-${WardenKind}` | `site-${SiteKind}` | 'site-ruin' | `depot-${WorkKind}` | `great-${GreatKind}-${number}` | 'great-ring';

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
    } else if (craft.startsWith('wreck-')) wreckHull(kit, Number(craft.slice(6)));
    else if (craft.startsWith('warden-')) WARDEN[craft.slice(7) as WardenKind](kit);
    else if (craft === 'site-ruin') RUIN(kit);
    else if (craft.startsWith('site-')) SITE[craft.slice(5) as SiteKind](kit);
    else if (craft === 'great-ring') GREAT.gate(kit, 5);
    else if (craft.startsWith('great-')) {
      const [, kind, parts] = craft.split('-');
      GREAT[kind as GreatKind](kit, Number(parts));
    } else if (craft.startsWith('raider')) {
      const { kind, level } = RAIDERS[craft.slice(7) as RaiderCraft] ?? RAIDERS.raider;
      OTHERS[(kind === 'raider' ? 'raider' : `raider-${kind}`) as keyof typeof OTHERS](kit);
      addRank(kit, kind, level);
    } else if (craft.startsWith('relic-')) {
      const [, power, part] = craft.split('-') as [string, RelicPower, string?];
      RELIC[power][Number(part ?? 0)]!(kit);
    }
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
  uniform float uFine;
  uniform float uTime;
  uniform float uGone;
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
    // Being taken apart, it goes panel by panel, and the next to go come loose first.
    float loose = 0.0;
    if (uGone > 0.0) {
      vec3 bit = floor(vObject * vec3(6.0, 7.0, 6.5) + 0.37);
      float turn = fract(sin(dot(bit, vec3(41.3, 17.9, 63.7))) * 24634.6);
      if (turn < uGone) discard;
      loose = 1.0 - smoothstep(0.0, 0.14, turn - uGone);
    }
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
      vec3 panel = floor(vObject * vec3(5.0, 9.0, 6.0) * uFine + 0.01);
      paint *= 0.94 + 0.12 * fract(sin(dot(panel, vec3(12.9, 78.2, 37.7))) * 43758.5);
      float sun = max(dot(normal, normalize(uSun - vWorld)), 0.0);
      float rim = pow(1.0 - max(dot(normal, toCamera), 0.0), 3.0);
      // Lit by the sun, and a little from where it is seen, so that no side of it is lost against space.
      color = paint * (0.2 + 0.42 * max(normal.y, 0.0) + 0.22 * max(dot(normal, toCamera), 0.0) + 1.25 * sun * uSunColor) + uPilot * rim * 0.3;
      // Something so large has windows. Most are dark, and now and then one goes out, or comes on.
      if (uFine > 1.5 && vPart < 1.5) {
        vec3 cell = floor(vObject * 58.0);
        float lamp = fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))) * 43758.5);
        vec3 inside = abs(fract(vObject * 58.0) - 0.5);
        float gate = step(max(max(inside.x, inside.y), inside.z), 0.44);
        // From far off they are smaller than the screen can show, and would only flicker.
        float near = 1.0 - smoothstep(0.25, 0.7, length(fwidth(vObject)) * 58.0);
        color += uTrim * near * gate * step(0.978, lamp) * (0.35 + 0.3 * step(0.0, sin(uTime * (0.05 + lamp * 0.2) + lamp * 900.0))) * min(1.0, uLit);
      }
      if (vPart > 5.5) color += vec3(0.25, 0.4, 0.5) * pow(max(dot(reflect(-toCamera, normal), normalize(vec3(0.3, 1.0, 0.2))), 0.0), 6.0);
    }
    color = mix(color, vec3(1.0, 0.96, 0.9), uHit * 0.75);
    if (uGone > 0.0) color = color * (1.0 - 0.75 * uGone) + vec3(0.21, 0.67, 1.0) * loose * 0.8;
    // The far end of anything as long as this is lost in the dark.
    if (uFine > 1.5) color *= 1.0 - smoothstep(2.6, 8.0, length(vObject)) * 0.97;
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
      uFine: { value: craft.startsWith('relic-') ? 5 : craft.startsWith('wreck-') ? 3 : 1 },
      uTime: { value: 0 },
      uGone: { value: 0 },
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
