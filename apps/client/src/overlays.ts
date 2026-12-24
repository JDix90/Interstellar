import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { gridToWorld, type GalaxyData } from '@galaxy/shared';

/** Samples drawn along each lane segment between two waypoints. */
const SEGMENT_STEPS = 10;

// Draw order within the scene: lanes sit over the dust and under the system
// markers (order 3); the plotted route goes on top of everything.
const LANE_ORDER = 2;
const ROUTE_ORDER = 4;

/** One hop of a route, as indexes into the systems array. */
export interface RouteHop {
  from: number;
  to: number;
  laneId: string | null;
}

export interface Overlays {
  regions: THREE.Group;
  lanes: THREE.Group;
  route: THREE.Group;
  /** Draws a route along the lanes it uses, or clears it with null. */
  setRoute(hops: RouteHop[] | null): void;
  /** The line a hop is drawn along: the lane's curve, or straight across open space. */
  hopPoints(hop: RouteHop): THREE.Vector3[];
}

/** A line with a width in screen pixels (plain WebGL lines are always 1px). */
function fatLine(points: THREE.Vector3[], color: string, width: number, opacity: number, order: number): Line2 {
  const geometry = new LineGeometry();
  geometry.setPositions(points.flatMap((p) => [p.x, p.y, p.z]));
  const material = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false });
  const line = new Line2(geometry, material);
  line.frustumCulled = false;
  line.renderOrder = order;
  return line;
}

function buildRegions(data: GalaxyData): THREE.Group {
  const group = new THREE.Group();
  let inner: THREE.Vector2[] = [];
  for (const region of data.regions) {
    const outer = region.outline.map(([gx, gy]) => {
      const { x, z } = gridToWorld(gx, gy);
      return new THREE.Vector2(x, z);
    });

    // Fill the band between this outline and the previous one.
    const faces = THREE.ShapeUtils.triangulateShape(outer.slice(), inner.length ? [inner.slice()] : []);
    const ring = [...outer, ...inner];
    const fill = new THREE.BufferGeometry();
    fill.setAttribute('position', new THREE.Float32BufferAttribute(ring.flatMap((p) => [p.x, -0.4, p.y]), 3));
    fill.setIndex(faces.flat());
    const mesh = new THREE.Mesh(
      fill,
      new THREE.MeshBasicMaterial({ color: region.color, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide }),
    );

    const edge = new THREE.BufferGeometry();
    edge.setAttribute('position', new THREE.Float32BufferAttribute(outer.flatMap((p) => [p.x, -0.4, p.y]), 3));
    const border = new THREE.LineLoop(
      edge,
      new THREE.LineBasicMaterial({ color: region.color, transparent: true, opacity: 0.38, depthWrite: false }),
    );

    group.add(mesh, border);
    inner = outer;
  }
  return group;
}

export function buildOverlays(data: GalaxyData, positions: readonly THREE.Vector3[]): Overlays {
  const indexById = new Map(data.systems.map((s, i) => [s.id, i]));
  const regions = buildRegions(data);
  const lanes = new THREE.Group();
  const route = new THREE.Group();
  /** Curve samples for each major-lane segment, keyed `${laneId}|${fromIndex}|${toIndex}`. */
  const segments = new Map<string, THREE.Vector3[]>();
  const minorVertices: number[] = [];

  for (const lane of data.lanes) {
    const stops = lane.via.map((id) => indexById.get(id)!);
    if (lane.kind === 'minor') {
      for (let i = 0; i + 1 < stops.length; i++) {
        const a = positions[stops[i]!]!;
        const b = positions[stops[i + 1]!]!;
        minorVertices.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
      continue;
    }

    const closed = stops.length > 3 && stops[0] === stops[stops.length - 1];
    const through = (closed ? stops.slice(0, -1) : stops).map((i) => positions[i]!);
    const curve = new THREE.CatmullRomCurve3(through, closed, 'centripetal');
    const count = stops.length - 1;
    const whole: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      const samples: THREE.Vector3[] = [];
      for (let k = 0; k <= SEGMENT_STEPS; k++) samples.push(curve.getPoint((i + k / SEGMENT_STEPS) / count));
      segments.set(`${lane.id}|${stops[i]}|${stops[i + 1]}`, samples);
      whole.push(...(i === 0 ? samples : samples.slice(1)));
    }
    lanes.add(fatLine(whole, lane.color, 2.2, 0.7, LANE_ORDER));
  }

  if (minorVertices.length) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(minorVertices, 3));
    const material = new THREE.LineBasicMaterial({ color: '#9fb3d8', transparent: true, opacity: 0.3, depthWrite: false });
    const minor = new THREE.LineSegments(geometry, material);
    minor.renderOrder = LANE_ORDER;
    lanes.add(minor);
  }

  const hopPoints = (hop: RouteHop): THREE.Vector3[] => {
    if (hop.laneId) {
      const forward = segments.get(`${hop.laneId}|${hop.from}|${hop.to}`);
      if (forward) return forward;
      const backward = segments.get(`${hop.laneId}|${hop.to}|${hop.from}`);
      if (backward) return backward.slice().reverse();
    }
    return [positions[hop.from]!, positions[hop.to]!];
  };

  return {
    regions,
    lanes,
    route,
    hopPoints,
    setRoute(hops) {
      for (const child of [...route.children] as Line2[]) {
        child.geometry.dispose();
        child.material.dispose();
        route.remove(child);
      }
      if (!hops || hops.length === 0) return;
      const points: THREE.Vector3[] = [];
      hops.forEach((hop, i) => points.push(...(i === 0 ? hopPoints(hop) : hopPoints(hop).slice(1))));
      route.add(fatLine(points, '#7ff0dc', 9, 0.28, ROUTE_ORDER), fatLine(points, '#ffffff', 3, 0.95, ROUTE_ORDER));
    },
  };
}
