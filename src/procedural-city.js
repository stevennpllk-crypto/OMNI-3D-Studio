// Deterministic, low-cost organic street and building-lot layout.
function createRandom(seed){
  let state=seed>>>0;
  return ()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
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
