import * as THREE from 'three';
import { FIELD_SCALE, type Dust, type GreatWreck } from '@galaxy/shared';
import { describe, expect, it } from 'vitest';
import { WRECKS, buildCraft, darkLook } from '../src/models.ts';
import { PlacesScene } from '../src/placesScene.ts';

const wreck: GreatWreck = { kind: 'wreck', x: 100, y: 20, heading: 0.7, r: 15 };
const dust: Dust = { kind: 'dust', x: -120, y: 10, r: 26, puffs: [{ x: -120, y: 10, r: 17 }, { x: -108, y: 14, r: 12 }] };
const main = new THREE.Vector3(30, 0, 5);

describe('places to fight in, on screen', () => {
  it('draws one thing for each of them, where the rules have it, and only builds them once', () => {
    const scene = new PlacesScene();
    scene.show([wreck, dust]);
    expect(scene.group.children.map(({ position }) => [position.x, position.z])).toEqual([[100 * FIELD_SCALE, 20 * FIELD_SCALE], [-120 * FIELD_SCALE, 10 * FIELD_SCALE]]);
    const [first] = scene.group.children;
    scene.show([wreck, dust]);
    expect(scene.group.children[0]).toBe(first);
    scene.update(main, '#ffe0b0', 0.4, 900, 3, 0.016);
    scene.show([dust]);
    expect(scene.group.children.length).toBe(1);
    scene.clear();
    expect(scene.group.children.length).toBe(0);
  });

  it('lays a great wreck along the line that stops shots, and no shorter', () => {
    const scene = new PlacesScene();
    scene.show([wreck]);
    const [group] = scene.group.children;
    group!.updateMatrixWorld(true);
    const bow = new THREE.Vector3(1, 0, 0).applyMatrix4((group!.children[0] as THREE.Mesh).matrixWorld);
    expect(bow.x).toBeCloseTo((100 + Math.cos(0.7) * 15) * FIELD_SCALE, 3);
    expect(bow.z).toBeCloseTo((20 + Math.sin(0.7) * 15) * FIELD_SCALE, 3);
    for (let n = 0; n < WRECKS; n++) {
      const { geometry } = buildCraft(`wreck-${n}`, darkLook('#555555'));
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(max.x, `wreck ${n}`).toBeGreaterThan(0.97);
      expect(max.x).toBeLessThan(1.2);
      expect(min.x).toBeLessThan(-0.97);
      expect(min.x).toBeGreaterThan(-1.2);
    }
  });

  it('draws what a battle left as the ships that were lost, no longer than the rules have it', () => {
    const scene = new PlacesScene();
    scene.show([wreck], [{ lost: 9, raiders: true }]);
    const [group] = scene.group.children;
    expect(group!.children.length).toBe(9);
    for (const ship of group!.children) expect(Math.abs(ship.position.x)).toBeLessThanOrEqual(15 * FIELD_SCALE);
    scene.show([wreck], [{ lost: 60, raiders: false }]);
    expect(scene.group.children[0]!.children.length).toBeLessThanOrEqual(14);
  });

  it('has ships rise over a wreck, and nowhere else', () => {
    const scene = new PlacesScene();
    scene.show([wreck, dust]);
    const at = (x: number, y: number) => scene.rise(x * FIELD_SCALE, y * FIELD_SCALE);
    expect(at(100, 20)).toBeGreaterThan(1.5);
    expect(at(100 + Math.cos(0.7) * 12, 20 + Math.sin(0.7) * 12)).toBeGreaterThan(1.5);
    expect(at(100 - Math.sin(0.7) * 14, 20 + Math.cos(0.7) * 14)).toBe(0);
    expect(at(-120, 10)).toBe(0);
  });

  it('draws less in a cloud on a small device, and the same edge', () => {
    const edges = [false, true].map((few) => {
      const scene = new PlacesScene(few);
      scene.show([dust]);
      const [sheet, veils, specks] = scene.group.children[0]!.children as [THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, THREE.Mesh<THREE.InstancedBufferGeometry>, THREE.Points];
      return { edge: sheet.material.uniforms.uPuffs!.value, veils: veils.geometry.instanceCount, specks: specks.geometry.getAttribute('position').count };
    });
    expect(edges[1]!.edge).toEqual(edges[0]!.edge);
    expect(edges[1]!.veils).toBeLessThan(edges[0]!.veils);
    expect(edges[1]!.specks).toBeLessThan(edges[0]!.specks);
  });
});
