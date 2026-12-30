// Small, deterministic traffic simulation helpers for low-end mobile GPUs.
export function polylineLength(points){
  if(!Array.isArray(points)||points.length<2)throw new TypeError('A traffic path needs at least two points');
  let length=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(!a||!b||!Number.isFinite(a.x)||!Number.isFinite(a.z)||!Number.isFinite(b.x)||!Number.isFinite(b.z))throw new TypeError('Traffic path coordinates must be finite');
    length+=Math.hypot(b.x-a.x,b.z-a.z);
  }
  if(!Number.isFinite(length)||length<=1e-6)throw new RangeError('Traffic path length must be greater than zero');
  return length;
}
export function createTrafficAgents(paths,options={}){
  if(!Array.isArray(paths)||paths.length===0)throw new TypeError('At least one traffic path is required');
  const baseSpeed=options.baseSpeed??3.2;
  if(typeof baseSpeed!=='number'||!Number.isFinite(baseSpeed)||baseSpeed<.5||baseSpeed>8)throw new RangeError('Traffic speed must be between 0.5 and 8');
  const agents=[];
  paths.forEach((path,pathIndex)=>{
    const pathLength=Number.isFinite(path.length)&&path.length>0?path.length:polylineLength(path.points);
    const count=path.kind==='main'?2:1;
    for(let slot=0;slot<count;slot++){
      agents.push({
        pathIndex,
        pathLength,
        progress:count===2?(slot===0?.18:.68):.24+((pathIndex%3)*.17),
        speed:baseSpeed+((pathIndex+slot)%3)*.22
      });
    }
  });
  return agents;
}
export function advanceTrafficAgents(agents,deltaSeconds,enabled=true){
  if(!Array.isArray(agents))throw new TypeError('Traffic agents must be an array');
  if(typeof deltaSeconds!=='number'||!Number.isFinite(deltaSeconds)||deltaSeconds<0)throw new RangeError('Delta time must be a non-negative finite number');
  if(!enabled||deltaSeconds===0)return agents;
  const delta=Math.min(deltaSeconds,.1);
  for(const agent of agents){
    if(!Number.isFinite(agent.speed)||agent.speed<0||!Number.isFinite(agent.pathLength)||agent.pathLength<=0)throw new RangeError('Invalid traffic agent speed or path length');
    agent.progress=(agent.progress+agent.speed*delta/agent.pathLength)%1;
  }
  return agents;
}
export function sampleTrafficPath(points,progress,totalLength){
  const length=Number.isFinite(totalLength)&&totalLength>0?totalLength:polylineLength(points);
  if(typeof progress!=='number'||!Number.isFinite(progress))throw new TypeError('Traffic progress must be finite');
  const target=((progress%1)+1)%1*length;
  let travelled=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    const dx=b.x-a.x,dz=b.z-a.z,segment=Math.hypot(dx,dz);
    if(segment<=1e-8)continue;
    if(travelled+segment>=target||i===points.length-1){
      const t=Math.max(0,Math.min(1,(target-travelled)/segment));
      return {
        x:a.x+dx*t,
        y:(a.y??0)+((b.y??0)-(a.y??0))*t,
        z:a.z+dz*t,
        yaw:Math.atan2(dx,dz),
        tangent:{x:dx/segment,z:dz/segment}
      };
    }
    travelled+=segment;
  }
  const first=points[0];
  return {x:first.x,y:first.y??0,z:first.z,yaw:0,tangent:{x:0,z:1}};
}
export function trafficSignalPhase(elapsedSeconds){
  if(typeof elapsedSeconds!=='number'||!Number.isFinite(elapsedSeconds)||elapsedSeconds<0)throw new RangeError('Signal time must be a non-negative finite number');
  const time=elapsedSeconds%18;
  if(time<7)return {horizontal:'green',vertical:'red',cycleTime:time};
  if(time<9)return {horizontal:'yellow',vertical:'red',cycleTime:time};
  if(time<16)return {horizontal:'red',vertical:'green',cycleTime:time};
  return {horizontal:'red',vertical:'yellow',cycleTime:time};
}
