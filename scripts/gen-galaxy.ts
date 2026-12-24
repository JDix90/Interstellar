// Writes the static map data the client loads. Usage: npm run gen -- [seed]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateGalaxy, validateGalaxy } from '../packages/shared/src/index.ts';

const seed = Number(process.argv[2] ?? 20261223);
if (!Number.isInteger(seed)) {
  console.error('Seed must be an integer.');
  process.exit(1);
}

const galaxy = validateGalaxy(generateGalaxy(seed));
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../apps/client/public/galaxy.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(galaxy));
console.log(`Wrote ${galaxy.systems.length} systems (seed ${seed}) to ${out}`);
