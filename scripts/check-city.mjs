import assert from 'node:assert/strict';
import { createOrganicCityLayout } from '../src/procedural-city.js';

const options={seed:20261230,density:2,buildingCount:14};
const first=createOrganicCityLayout(options);
const second=createOrganicCityLayout(options);
assert.deepEqual(first,second,'Same seed and settings must produce an identical city layout');
assert.equal(first.seed,options.seed);
assert.equal(first.buildingLots.length,options.buildingCount);
assert.equal(first.roads.filter(road=>road.kind==='main').length,2);
assert.equal(first.roads.filter(road=>road.kind==='local').length,2+options.density*2);
for(const road of first.roads){
  assert.ok(road.points.length>=4,'Road needs enough curve points');
  assert.ok(road.width>0&&road.width<=3,'Road width is outside the mobile-safe profile');
  for(const point of road.points)assert.ok(Number.isFinite(point.x)&&Number.isFinite(point.z),'Road contains invalid coordinates');
}
for(const lot of first.buildingLots){
  assert.ok(Number.isFinite(lot.x)&&Number.isFinite(lot.z)&&Number.isFinite(lot.rotation),'Building lot contains invalid transforms');
  assert.ok(first.roads.some(road=>road.id===lot.street),'Building lot must reference a generated street');
}
assert.notDeepEqual(first,createOrganicCityLayout({...options,seed:20261231}),'Changing the seed should change the layout');
assert.equal(createOrganicCityLayout({...options,density:1}).roads.length,6);
assert.equal(createOrganicCityLayout({...options,density:3}).roads.length,10);
assert.throws(()=>createOrganicCityLayout({...options,density:4}),/Road density/);
assert.throws(()=>createOrganicCityLayout({...options,buildingCount:30}),/Building count/);
assert.throws(()=>createOrganicCityLayout({...options,seed:-1}),/Seed/);
console.log('Organic city layout checks passed; deterministic roads, lot placement and input bounds verified.');
