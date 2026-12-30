import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const assets = [
  'house.glb',
  'car.glb',
  'tree-ipe.glb',
  'road-straight.glb',
  'street-light.glb',
  'crosswalk.glb',
  'shop-corner.glb',
  'restaurant.glb',
  'bench.glb',
  'trash-bin.glb',
  'traffic-light.glb',
  'bus.glb',
];

const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
let totalBytes = 0;

for (const file of assets) {
  const bytes = await readFile(new URL(`../public/assets/cc0-city/${file}`, import.meta.url));
  assert(bytes.length >= 20, `${file}: file is unexpectedly small`);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF', `${file}: invalid GLB magic`);
  assert.equal(bytes.readUInt32LE(4), 2, `${file}: unsupported GLB version`);
  assert.equal(bytes.readUInt32LE(8), bytes.length, `${file}: GLB header length mismatch`);
  assert(source.includes(`file:'${file}'`), `${file}: missing editor library mapping`);
  totalBytes += bytes.length;
}

assert(totalBytes < 2 * 1024 * 1024, 'CC0 asset bundle exceeds the 2 MB mobile budget');
console.log(`Validated ${assets.length} GLB assets (${(totalBytes / 1024).toFixed(1)} KiB) and editor mappings.`);
