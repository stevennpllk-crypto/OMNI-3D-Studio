// Deterministic, low-cost organic street and building-lot layout.
function createRandom(seed){
  let state=seed>>>0;
  return ()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}

const ORGANIC_FACADE_PALETTES={
  shop:[
    {signColor:0x244d66,awningColor:0x5f91a7,accentColor:0xe7c781},
    {signColor:0x704a31,awningColor:0xb67a4e,accentColor:0xf0d8ad},
    {signColor:0x365845,awningColor:0x73916d,accentColor:0xe9d7a6}
  ],
  restaurant:[
    {signColor:0x4b3029,awningColor:0x9b5948,accentColor:0xf0d5ad},
    {signColor:0x384d43,awningColor:0x6f8771,accentColor:0xe6c993},
    {signColor:0x4d3a5b,awningColor:0x8b718f,accentColor:0xf1d8b9}
  ],
  home:[
    {signColor:0x6b777f,awningColor:0x8c999b,accentColor:0xd9c9a8},
    {signColor:0x665d51,awningColor:0x928575,accentColor:0xe0d0b7},
    {signColor:0x4d675e,awningColor:0x789188,accentColor:0xd9d8bd}
  ]
};

export function organicBuildingTypeForIndex(index){
  if(!Number.isInteger(index)||index<0)throw new RangeError('Building index must be a non-negative integer');
  return index%6===0?'shop':index%6===3?'restaurant':'home';
}

export function createOrganicFacadeProfile(type,index=0,width=3.4,depth=2.9){
  const palettes=ORGANIC_FACADE_PALETTES[type];
  if(!palettes)throw new RangeError('Building facade type must be shop, restaurant or home');
  if(!Number.isInteger(index)||index<0)throw new RangeError('Building facade index must be a non-negative integer');
  const variantIndex=Math.floor(index/3)%palettes.length;
  const palette=palettes[variantIndex];
  const safeWidth=Number.isFinite(width)?Math.max(2.2,Math.min(5.5,width)):3.4;
  const safeDepth=Number.isFinite(depth)?Math.max(2.2,Math.min(5.5,depth)):2.9;
  const storefront=type!=='home';
  return {
    type,variantIndex,
    signColor:palette.signColor,
    awningColor:palette.awningColor,
    accentColor:palette.accentColor,
    signWidth:storefront?Math.min(safeWidth*.68,2.3):0,
    awningWidth:storefront?Math.min(safeWidth*.76,2.55):0,
    awningDepth:storefront?Math.min(safeDepth*.25,.72):0,
    frontOffset:safeDepth/2+.12,
    accessory:type==='restaurant'?'menu-board':type==='shop'?'display':'planters'
  };
}

function samplePolyline(points,t){
  const scaled=Math.max(0,Math.min(.999999,t))*(points.length-1);
  const index=Math.floor(scaled),mix=scaled-index;
  const a=points[index],b=points[index+1]||points[index];
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1;
  return {point:{x:a.x+dx*mix,z:a.z+dz*mix},tangent:{x:dx/length,z:dz/length}};
}
export function createOrganicCityLayout(options={}){
  const seed=Number.isInteger(options.seed)?options.seed:42;
  const density=Number.isInteger(options.density)?options.density:2;
  const buildingCount=Number.isInteger(options.buildingCount)?options.buildingCount:12;
  if(seed<0||seed>2147483647)throw new RangeError('Seed must be between 0 and 2147483647');
  if(density<1||density>3)throw new RangeError('Road density must be between 1 and 3');
  if(buildingCount<6||buildingCount>18)throw new RangeError('Building count must be between 6 and 18');
  const random=createRandom(seed),phase=random()*Math.PI*2;
  const roads=[];
  const eastWest=[];
  for(let i=0;i<=8;i++){
    const x=-18+i*4.5;
    const z=-.8+x*.11+Math.sin(x*.21+phase)*.9+Math.sin(x*.49+phase*.7)*.22;
    eastWest.push({x,z});
  }
  roads.push({id:'arterial-east-west',kind:'main',width:2.8,points:eastWest});
  const northSouth=[];
  for(let i=0;i<=8;i++){
    const z=-18+i*4.5;
    const x=-2.6+z*.085+Math.sin(z*.19+phase*1.3)*.85+Math.sin(z*.41+phase)*.2;
    northSouth.push({x,z});
  }
  roads.push({id:'arterial-north-south',kind:'main',width:2.65,points:northSouth});

  const branchCount=2+density*2;
  const branches=[];
  for(let i=0;i<branchCount;i++){
    const anchorX=-13+(26*(i+.5)/branchCount);
    const anchorZ=-.8+anchorX*.11+Math.sin(anchorX*.21+phase)*.9+Math.sin(anchorX*.49+phase*.7)*.22;
    const direction=i%2===0?-1:1;
    const drift=(random()-.5)*2.4;
    const points=[
      {x:anchorX,z:anchorZ},
      {x:anchorX+drift*.28,z:anchorZ+direction*3.1},
      {x:anchorX+drift*.72+Math.sin(phase+i)*.55,z:anchorZ+direction*6.8},
      {x:anchorX+drift,z:anchorZ+direction*10.8}
    ];
    const branch={id:'local-street-'+(i+1),kind:'local',width:1.8,points};
    roads.push(branch);branches.push(branch);
  }

  const buildingLots=[];
  const stationCount=Math.ceil(buildingCount/branches.length);
  for(let i=0;i<buildingCount;i++){
    const branchIndex=i%branches.length;
    const station=Math.floor(i/branches.length);
    const t=.2+((station+.5)/stationCount)*.6+(random()-.5)*.025;
    const sample=samplePolyline(branches[branchIndex].points,t);
    const side=station%2===0?1:-1;
    const normal={x:-sample.tangent.z,z:sample.tangent.x};
    const offset=branches[branchIndex].width/2+3.05+random()*.45;
    const x=sample.point.x+normal.x*side*offset;
    const z=sample.point.z+normal.z*side*offset;
    const facingX=-normal.x*side,facingZ=-normal.z*side;
    buildingLots.push({x,z,rotation:Math.atan2(facingX,facingZ),street:branches[branchIndex].id});
  }

  const treeLots=[];
  for(let i=0;i<branches.length;i+=2){
    const end=branches[i].points[branches[i].points.length-1];
    treeLots.push({x:end.x+(random()-.5)*1.6,z:end.z+(random()-.5)*1.6});
  }
  return {seed,density,roads,buildingLots,treeLots};
}
