import * as THREE from 'three';
import { type GroundKind, type Work } from '@galaxy/shared';

// What stands on a world that has been built on, in the system view: towers,
// fields under glass, rigs, and platforms above the clouds. More of them the
// higher the level, dark where something is out of action, and a bare frame
// where the first level is still going up.

const box = new THREE.BoxGeometry(1, 1, 1);
const paints = new Map<string, THREE.MeshBasicMaterial>();
const paint = (color: string): THREE.MeshBasicMaterial => {
  let material = paints.get(color);
  if (!material) paints.set(color, (material = new THREE.MeshBasicMaterial({ color })));
  return material;
};

const DARK = '#3a2a2c';
const EMBER = '#8c3a34';
const UP = new THREE.Vector3(0, 1, 0);

type Piece = (size: [number, number, number], at: [number, number, number], color: string, lit?: boolean) => void;

/** One of each kind, on the ground at its middle, with up as the way out from the world. Sizes are in radii of it. */
const BUILD: Record<GroundKind, (piece: Piece) => void> = {
  city: (piece) => {
    for (const [x, z, h] of [[0, 0, 0.24], [0.09, 0.05, 0.15], [-0.08, 0.06, 0.17], [0.03, -0.09, 0.13], [-0.07, -0.07, 0.1], [0.13, -0.06, 0.08]] as const) {
      piece([0.055, h, 0.055], [x, h / 2, z], '#aebbd0');
      piece([0.06, 0.02, 0.06], [x, h, z], '#ffe0a0', true);
    }
  },
  farm: (piece) => {
    for (const x of [-0.12, 0, 0.12]) for (const z of [-0.12, 0, 0.12]) piece([0.095, 0.02, 0.095], [x, 0.012, z], (x + z) % 0.24 === 0 ? '#d6e07a' : '#86d06f', true);
  },
  mine: (piece) => {
    piece([0.28, 0.04, 0.2], [0, 0.02, 0], '#4d4743');
    piece([0.04, 0.24, 0.04], [-0.06, 0.12, 0], '#7d746b');
    piece([0.16, 0.03, 0.03], [0, 0.23, 0], '#7d746b');
    piece([0.05, 0.05, 0.05], [0.07, 0.2, 0], '#ffa53d', true);
    piece([0.1, 0.05, 0.08], [0.08, 0.06, 0.05], '#ffa53d', true);
  },
  // Its middle floats above the clouds, and what it drinks through hangs down into them.
  skimmer: (piece) => {
    piece([0.24, 0.03, 0.12], [0, 0.16, 0], '#c3cede');
    piece([0.1, 0.05, 0.16], [0, 0.18, 0], '#7f8ea6');
    piece([0.02, 0.18, 0.02], [0, 0.07, 0], '#7fd4f0', true);
    for (const x of [-0.13, 0.13]) piece([0.03, 0.03, 0.14], [x, 0.17, 0], '#7fd4f0', true);
  },
};

function stand(work: Work, scale: number): THREE.Group {
  const group = new THREE.Group();
  const going = work.level === 0;
  BUILD[work.kind as GroundKind]((size, at, color, lit = false) => {
    const mesh = new THREE.Mesh(box, paint(work.hurt ? (lit ? EMBER : DARK) : going ? (lit ? '#7ff0dc' : '#566378') : color));
    mesh.scale.set(...size).multiplyScalar(scale);
    mesh.position.set(...at).multiplyScalar(scale);
    group.add(mesh);
  });
  return group;
}

/** Everything built on one world, to go on a ball of radius 1 that turns. It is spread all the way round, so that some always shows. */
export function furniture(works: readonly Work[], seed: number): THREE.Group {
  const group = new THREE.Group();
  works.forEach((work, k) => {
    const count = Math.max(1, work.level) * 3;
    for (let i = 0; i < count; i++) {
      const around = ((i + k / works.length) / count) * Math.PI * 2 + (seed % 7);
      const up = 0.35 + 0.42 * (((i * 5 + k * 3) % 4) / 3);
      const spot = stand(work, 1.15);
      const out = new THREE.Vector3(Math.cos(around) * Math.cos(up), Math.sin(up), Math.sin(around) * Math.cos(up));
      spot.position.copy(out).multiplyScalar(0.99);
      spot.quaternion.setFromUnitVectors(UP, out);
      group.add(spot);
    }
  });
  return group;
}

/** A mine in an asteroid belt, standing by itself. */
export function beltMine(work: Work): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < Math.max(1, work.level); i++) {
    const rig = stand(work, 5);
    rig.position.set((i - (work.level - 1) / 2) * 1.9, 0, (i % 2) * 0.9);
    group.add(rig);
  }
  return group;
}
