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
export function projectPolylineProgress(points,target,totalLength){
  if(!Array.isArray(points)||points.length<2)throw new TypeError('A traffic path needs at least two points');
  if(!target||!Number.isFinite(target.x)||!Number.isFinite(target.z))throw new TypeError('Projection target coordinates must be finite');
  const length=Number.isFinite(totalLength)&&totalLength>0?totalLength:polylineLength(points);
  let travelled=0,bestDistance=Infinity,bestAlong=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,segment=Math.hypot(dx,dz);
    if(segment<=1e-8)continue;
    const t=Math.max(0,Math.min(1,((target.x-a.x)*dx+(target.z-a.z)*dz)/(segment*segment)));
    const x=a.x+dx*t,z=a.z+dz*t,distance=(target.x-x)**2+(target.z-z)**2;
    if(distance<bestDistance){bestDistance=distance;bestAlong=travelled+segment*t;}
    travelled+=segment;
  }
  return Math.max(0,Math.min(1,bestAlong/length));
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
      const speed=baseSpeed+((pathIndex+slot)%3)*.22;
      agents.push({
        pathIndex,
        pathLength,
        progress:count===2?(slot===0?.18:.68):.24+((pathIndex%3)*.17),
        speed,
        currentSpeed:speed,
        stoppedBySignal:false,
        stoppedByTraffic:false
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
function forwardDistance(fromProgress,toProgress,pathLength){
  let progress=(toProgress-fromProgress)%1;
  if(progress<0)progress+=1;
  return progress*pathLength;
}
export function advanceTrafficWithSignals(agents,paths,deltaSeconds,phase,options={}){
  if(!Array.isArray(agents)||!Array.isArray(paths))throw new TypeError('Traffic agents and paths must be arrays');
  if(typeof deltaSeconds!=='number'||!Number.isFinite(deltaSeconds)||deltaSeconds<0)throw new RangeError('Delta time must be a non-negative finite number');
  if(deltaSeconds===0||agents.length===0)return agents;
  const delta=Math.min(deltaSeconds,.1);
  const acceleration=options.acceleration??2.4;
  const deceleration=options.deceleration??4.8;
  const followingGap=options.followingGap??3.8;
  const stopBuffer=options.stopBuffer??.2;
  for(const [name,value] of Object.entries({acceleration,deceleration,followingGap,stopBuffer})){
    if(typeof value!=='number'||!Number.isFinite(value)||value<0)throw new RangeError(name+' must be a non-negative finite number');
  }
  const snapshot=agents.map(agent=>({
    progress:agent.progress,
    pathIndex:agent.pathIndex,
    speed:agent.speed,
    currentSpeed:Number.isFinite(agent.currentSpeed)?Math.max(0,agent.currentSpeed):agent.speed
  }));
  const updates=[];
  for(let i=0;i<snapshot.length;i++){
    const current=snapshot[i],agent=agents[i],path=paths[current.pathIndex];
    if(!path||!Number.isFinite(path.length)||path.length<=0)throw new RangeError('Traffic agent references an invalid path');
    if(!Number.isFinite(current.progress)||!Number.isFinite(current.speed)||current.speed<0||!Number.isFinite(current.currentSpeed))throw new RangeError('Invalid traffic agent state');
    let targetSpeed=current.speed,nearestLeadGap=Infinity;
    for(let j=0;j<snapshot.length;j++){
      if(i===j||snapshot[j].pathIndex!==current.pathIndex)continue;
      const gap=forwardDistance(current.progress,snapshot[j].progress,path.length);
      if(gap>1e-4&&gap<nearestLeadGap)nearestLeadGap=gap;
    }
    if(Number.isFinite(nearestLeadGap)){
      const available=Math.max(0,nearestLeadGap-followingGap);
      targetSpeed=Math.min(targetSpeed,Math.sqrt(2*deceleration*available));
    }
    const signalControlled=Number.isFinite(path.stopProgress)&&typeof path.signalAxis==='string';
    const signalBlocked=signalControlled&&phase?.[path.signalAxis]!=='green';
    const stopDistance=signalControlled?forwardDistance(current.progress,path.stopProgress,path.length):Infinity;
    if(signalBlocked){
      const available=Math.max(0,stopDistance-stopBuffer);
      targetSpeed=Math.min(targetSpeed,Math.sqrt(2*deceleration*available));
    }
    const rate=targetSpeed<current.currentSpeed?deceleration:acceleration;
    const speedChange=Math.max(-rate*delta,Math.min(rate*delta,targetSpeed-current.currentSpeed));
    let nextSpeed=Math.max(0,current.currentSpeed+speedChange);
    let travel=nextSpeed*delta;
    let stoppedBySignal=false,stoppedByTraffic=false;
    if(signalBlocked&&stopDistance<=travel+stopBuffer){
      travel=Math.max(0,stopDistance-stopBuffer);
      nextSpeed=0;
      stoppedBySignal=true;
    }
    if(nearestLeadGap<=travel+followingGap){
      travel=Math.min(travel,Math.max(0,nearestLeadGap-followingGap));
      nextSpeed=0;
      stoppedByTraffic=true;
    }
    updates.push({
      progress:(current.progress+travel/path.length)%1,
      currentSpeed:nextSpeed,
      stoppedBySignal,
      stoppedByTraffic
    });
  }
  updates.forEach((update,index)=>Object.assign(agents[index],update));
  return agents;
}
export function sampleTrafficPath(points,progress,totalLength){
  const length=Number.isFinite(totalLength)&&totalLength>0?totalLength:polylineLength(points);
  if(typeof progress!=='number'||!Number.isFinite(progress))throw new TypeError('Traffic progress must be finite');
  const normalizedProgress=progress===1?1:((progress%1)+1)%1;
  const target=normalizedProgress*length;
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
  const cycleNumber=Math.floor(elapsedSeconds/26);
  const time=elapsedSeconds%26;
  if(time<7)return {horizontal:'green',vertical:'red',pedestrianCrossing:null,cycleTime:time};
  if(time<9)return {horizontal:'yellow',vertical:'red',pedestrianCrossing:null,cycleTime:time};
  if(time<13)return {horizontal:'red',vertical:'red',pedestrianCrossing:'horizontal',crossingWindowId:cycleNumber*2,cycleTime:time};
  if(time<20)return {horizontal:'red',vertical:'green',pedestrianCrossing:null,cycleTime:time};
  if(time<22)return {horizontal:'red',vertical:'yellow',pedestrianCrossing:null,cycleTime:time};
  return {horizontal:'red',vertical:'red',pedestrianCrossing:'vertical',crossingWindowId:cycleNumber*2+1,cycleTime:time};
}
