import assert from 'node:assert/strict';
import { createOrganicCityLayout,createOrganicFacadeProfile,organicBuildingTypeForIndex } from '../src/procedural-city.js';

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

const expectedTypes=['shop','home','home','restaurant','home','home'];
assert.deepEqual(Array.from({length:12},(_,index)=>organicBuildingTypeForIndex(index)),[...expectedTypes,...expectedTypes],'Building use must remain deterministic and repeat every six lots');
assert.throws(()=>organicBuildingTypeForIndex(-1),/Building index/);
assert.throws(()=>organicBuildingTypeForIndex(1.5),/Building index/);
const shopFacade=createOrganicFacadeProfile('shop',0,3.2,2.8);
const restaurantFacade=createOrganicFacadeProfile('restaurant',3,3.8,3.1);
const homeFacade=createOrganicFacadeProfile('home',1,3.4,2.9);
assert.equal(shopFacade.accessory,'display');
assert.equal(restaurantFacade.accessory,'menu-board');
assert.equal(homeFacade.accessory,'planters');
assert.ok(shopFacade.signWidth>0&&shopFacade.awningWidth>0,'Shops need a visible sign and canopy');
assert.ok(restaurantFacade.signWidth>0&&restaurantFacade.awningWidth>0,'Restaurants need a visible sign and canopy');
assert.equal(homeFacade.signWidth,0,'Homes must not receive commercial signage');
assert.equal(homeFacade.awningWidth,0,'Homes must not receive a commercial canopy');
for(const profile of [shopFacade,restaurantFacade,homeFacade]){
  assert.ok(Number.isFinite(profile.frontOffset)&&profile.frontOffset>0,'Facade offsets must be finite and in front of the building');
  assert.ok(profile.signWidth<=2.3&&profile.awningWidth<=2.55,'Facade dimensions must stay inside the mobile-safe geometry budget');
}
assert.notEqual(createOrganicFacadeProfile('shop',0).awningColor,createOrganicFacadeProfile('shop',6).awningColor,'Repeated shop types should vary deterministically');
assert.throws(()=>createOrganicFacadeProfile('office',0),/Building facade type/);
assert.throws(()=>createOrganicFacadeProfile('shop',-1),/Building facade index/);
console.log('Organic facade checks passed; building use, storefront variants and facade bounds verified.');
console.log('Organic city layout checks passed; deterministic roads, lot placement and input bounds verified.');
