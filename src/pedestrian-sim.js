// Lightweight deterministic sidewalk walking for mobile scenes.
export function createPedestrianAgents(paths,options={}){
  if(!Array.isArray(paths)||paths.length===0)throw new TypeError('At least one pedestrian path is required');
  const baseSpeed=options.baseSpeed??1.15;
  if(typeof baseSpeed!=='number'||!Number.isFinite(baseSpeed)||baseSpeed<.4||baseSpeed>2.5)throw new RangeError('Pedestrian speed must be between 0.4 and 2.5');
  return paths.map((path,pathIndex)=>{
    if(!path||!Number.isFinite(path.length)||path.length<=0)throw new RangeError('Pedestrian path length must be greater than zero');
    return {
      pathIndex,
      progress:(.12+pathIndex*.23)%1,
      direction:pathIndex%2===0?1:-1,
      speed:baseSpeed+(pathIndex%2)*.12,
      walkPhase:(pathIndex*1.71)%(Math.PI*2)
    };
  });
}
export function advancePedestrianAgents(agents,paths,deltaSeconds,enabled=true){
  if(!Array.isArray(agents)||!Array.isArray(paths))throw new TypeError('Pedestrian agents and paths must be arrays');
  if(typeof deltaSeconds!=='number'||!Number.isFinite(deltaSeconds)||deltaSeconds<0)throw new RangeError('Delta time must be a non-negative finite number');
  if(!enabled||deltaSeconds===0)return agents;
  const delta=Math.min(deltaSeconds,.1);
  for(const agent of agents){
    const path=paths[agent.pathIndex];
    if(!path||!Number.isFinite(path.length)||path.length<=0)throw new RangeError('Pedestrian agent references an invalid path');
    if(!Number.isFinite(agent.progress)||agent.progress<0||agent.progress>1||!Number.isFinite(agent.speed)||agent.speed<0||![-1,1].includes(agent.direction)||!Number.isFinite(agent.walkPhase))throw new RangeError('Invalid pedestrian agent state');
    let next=agent.progress+agent.direction*agent.speed*delta/path.length;
    if(next>=1){next=Math.max(0,2-next);if(next>=1)next=1-1e-6;agent.direction=-1;}
    else if(next<=0){next=-next;agent.direction=1;}
    agent.progress=Math.max(0,Math.min(1,next));
    agent.walkPhase=(agent.walkPhase+agent.speed*delta*5)%(Math.PI*2);
  }
  return agents;
}

export function createCrossingPedestrianAgents(paths,options={}){
  if(!Array.isArray(paths)||paths.length===0)throw new TypeError('At least one pedestrian crossing path is required');
  const baseSpeed=options.baseSpeed??1.45;
  if(typeof baseSpeed!=='number'||!Number.isFinite(baseSpeed)||baseSpeed<.5||baseSpeed>2.5)throw new RangeError('Crossing speed must be between 0.5 and 2.5');
  return paths.map((path,pathIndex)=>{
    if(!path||!Number.isFinite(path.length)||path.length<=0||!['horizontal','vertical'].includes(path.signalAxis))throw new RangeError('Pedestrian crossing path must have a valid length and signal axis');
    return {pathIndex,progress:0,direction:1,speed:baseSpeed,state:'waiting',walkPhase:(pathIndex*1.37)%(Math.PI*2),crossings:0,lastCrossingWindowId:null};
  });
}
export function advanceCrossingPedestrianAgents(agents,paths,deltaSeconds,phase,enabled=true){
  if(!Array.isArray(agents)||!Array.isArray(paths))throw new TypeError('Crossing agents and paths must be arrays');
  if(typeof deltaSeconds!=='number'||!Number.isFinite(deltaSeconds)||deltaSeconds<0)throw new RangeError('Delta time must be a non-negative finite number');
  if(!enabled||deltaSeconds===0)return agents;
  const delta=Math.min(deltaSeconds,.1);
  for(const agent of agents){
    const path=paths[agent.pathIndex];
    if(!path||!Number.isFinite(path.length)||path.length<=0||!['horizontal','vertical'].includes(path.signalAxis))throw new RangeError('Crossing agent references an invalid path');
    if(!Number.isFinite(agent.progress)||agent.progress<0||agent.progress>1||![-1,1].includes(agent.direction)||!Number.isFinite(agent.speed)||agent.speed<0||!Number.isFinite(agent.walkPhase)||!['waiting','crossing'].includes(agent.state))throw new RangeError('Invalid crossing pedestrian state');
    if(agent.state==='waiting'&&phase?.pedestrianCrossing===path.signalAxis&&
      Number.isInteger(phase.crossingWindowId)&&agent.lastCrossingWindowId!==phase.crossingWindowId){
      agent.state='crossing';
      agent.lastCrossingWindowId=phase.crossingWindowId;
    }
    if(agent.state!=='crossing')continue;
    const next=agent.progress+agent.direction*agent.speed*delta/path.length;
    agent.walkPhase=(agent.walkPhase+agent.speed*delta*5)%(Math.PI*2);
    if(next>=1){
      agent.progress=1;agent.direction=-1;agent.state='waiting';agent.crossings=(agent.crossings||0)+1;
    }else if(next<=0){
      agent.progress=0;agent.direction=1;agent.state='waiting';agent.crossings=(agent.crossings||0)+1;
    }else{
      agent.progress=next;
    }
  }
  return agents;
}
