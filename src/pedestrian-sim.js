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

function pedestrianLength(points){
  let length=0;
  for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);
  return length;
}
function pedestrianPointAt(points,progress){
  const total=pedestrianLength(points);
  const target=Math.max(0,Math.min(1,progress))*total;
  let travelled=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],segment=Math.hypot(b.x-a.x,b.z-a.z);
    if(travelled+segment>=target||i===points.length-1){
      const t=segment>0?Math.max(0,Math.min(1,(target-travelled)/segment)):0;
      return {x:a.x+(b.x-a.x)*t,y:(a.y??0)+((b.y??0)-(a.y??0))*t,z:a.z+(b.z-a.z)*t};
    }
    travelled+=segment;
  }
  const last=points[points.length-1];
  return {x:last.x,y:last.y??0,z:last.z};
}
function pedestrianProjectPoint(points,target){
  const total=pedestrianLength(points);
  let travelled=0,best=null;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    const t=length>0?Math.max(0,Math.min(1,((target.x-a.x)*dx+(target.z-a.z)*dz)/(length*length))):0;
    const point={x:a.x+dx*t,y:(a.y??0)+((b.y??0)-(a.y??0))*t,z:a.z+dz*t};
    const distance=Math.hypot(point.x-target.x,point.z-target.z);
    if(!best||distance<best.distance){
      best={point,distance,progress:total>0?(travelled+length*t)/total:0,tangent:{x:length>0?dx/length:0,z:length>0?dz/length:0}};
    }
    travelled+=length;
  }
  return best;
}
function pedestrianTangentAt(points,index){
  const a=points[Math.max(0,index-1)],b=points[Math.min(points.length-1,index+1)];
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1;
  return {x:dx/length,z:dz/length};
}
function pedestrianClosestPaths(a,b){
  let best=null,travelledA=0;
  const lengthA=pedestrianLength(a.points),lengthB=pedestrianLength(b.points);
  const cumulativeA=[0];
  for(let i=1;i<a.points.length;i++)cumulativeA.push(cumulativeA[i-1]+Math.hypot(a.points[i].x-a.points[i-1].x,a.points[i].z-a.points[i-1].z));
  for(let i=0;i<a.points.length;i++){
    const projected=pedestrianProjectPoint(b.points,a.points[i]);
    const progressA=lengthA>0?cumulativeA[i]/lengthA:0;
    const tangentA=pedestrianTangentAt(a.points,i);
    const dot=Math.abs(tangentA.x*projected.tangent.x+tangentA.z*projected.tangent.z);
    if(!best||projected.distance<best.distance)best={progressA,progressB:projected.progress,pointA:a.points[i],pointB:projected.point,distance:projected.distance,dot,tangentA,tangentB:projected.tangent};
  }
  const cumulativeB=[0];
  for(let i=1;i<b.points.length;i++)cumulativeB.push(cumulativeB[i-1]+Math.hypot(b.points[i].x-b.points[i-1].x,b.points[i].z-b.points[i-1].z));
  for(let i=0;i<b.points.length;i++){
    const projected=pedestrianProjectPoint(a.points,b.points[i]);
    const progressB=lengthB>0?cumulativeB[i]/lengthB:0;
    const tangentB=pedestrianTangentAt(b.points,i);
    const dot=Math.abs(tangentB.x*projected.tangent.x+tangentB.z*projected.tangent.z);
    if(!best||projected.distance<best.distance)best={progressA:projected.progress,progressB,pointA:projected.point,pointB:b.points[i],distance:projected.distance,dot,tangentA:projected.tangent,tangentB};
  }
  return best;
}
function pedestrianSlice(points,startProgress,endProgress){
  const total=pedestrianLength(points),start=Math.max(0,Math.min(1,startProgress))*total,end=Math.max(0,Math.min(1,endProgress))*total;
  const sliced=[pedestrianPointAt(points,startProgress)];
  let travelled=0;
  for(let i=1;i<points.length-1;i++){
    travelled+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);
    if(travelled>start+1e-5&&travelled<end-1e-5)sliced.push({x:points[i].x,y:points[i].y??0,z:points[i].z});
  }
  sliced.push(pedestrianPointAt(points,endProgress));
  return sliced;
}

// Turns sidewalk and protected-crosswalk polylines into a small serializable route graph.
// Parallel sidewalks are deliberately not connected: only near-perpendicular street junctions join.
export function createPedestrianNetwork(sidewalkPaths,crossingPaths=[],options={}){
  if(!Array.isArray(sidewalkPaths)||!Array.isArray(crossingPaths))throw new TypeError('Pedestrian network paths must be arrays');
  if(sidewalkPaths.length===0)throw new TypeError('At least one sidewalk path is required');
  const connectionDistance=options.connectionDistance??2.8;
  const crossingSnapDistance=options.crossingSnapDistance??.9;
  const destinationSnapDistance=options.destinationSnapDistance??2.4;
  const destinationPoints=options.destinationPoints??[];
  if(!Number.isFinite(connectionDistance)||connectionDistance<.5||connectionDistance>5)throw new RangeError('Pedestrian connection distance must be between 0.5 and 5');
  if(!Number.isFinite(crossingSnapDistance)||crossingSnapDistance<.1||crossingSnapDistance>2)throw new RangeError('Crosswalk snap distance must be between 0.1 and 2');
  if(!Number.isFinite(destinationSnapDistance)||destinationSnapDistance<.25||destinationSnapDistance>5)throw new RangeError('Destination snap distance must be between 0.25 and 5');
  if(!Array.isArray(destinationPoints))throw new TypeError('Pedestrian destination points must be an array');
  const paths=[
    ...sidewalkPaths.map(path=>({...path,kind:'sidewalk'})),
    ...crossingPaths.map(path=>({...path,kind:'crossing'}))
  ];
  for(const path of paths)if(!path||!Array.isArray(path.points)||path.points.length<2||pedestrianLength(path.points)<=.01)throw new RangeError('Every pedestrian network path must contain a valid polyline');
  for(const path of paths)path.length=pedestrianLength(path.points);
  const nodes=[],marks=paths.map(()=>[]),connectors=[];
  const addNode=(pathIndex,progress)=>{
    const point=pedestrianPointAt(paths[pathIndex].points,progress);
    const shared=nodes.find(node=>Math.hypot(node.x-point.x,node.z-point.z)<.025);
    if(shared){marks[pathIndex].push({progress,nodeId:shared.id});return shared.id;}
    const id='walk-node-'+nodes.length;
    nodes.push({id,x:point.x,y:point.y,z:point.z});
    marks[pathIndex].push({progress,nodeId:id});
    return id;
  };
  paths.forEach((path,index)=>{addNode(index,0);addNode(index,1);});
  const addMark=(pathIndex,progress)=>{
    const existing=marks[pathIndex].find(mark=>Math.abs(mark.progress-progress)<.012);
    return existing?.nodeId||addNode(pathIndex,progress);
  };
  const connect=(aIndex,aProgress,bIndex,bProgress)=>{
    const fromNode=addMark(aIndex,aProgress),toNode=addMark(bIndex,bProgress);
    if(fromNode!==toNode)connectors.push({fromNode,toNode});
  };

  for(let a=0;a<sidewalkPaths.length;a++)for(let b=a+1;b<sidewalkPaths.length;b++){
    const first=paths[a],second=paths[b];
    if(first.roadId&&second.roadId&&first.roadId===second.roadId)continue;
    const nearest=pedestrianClosestPaths(first,second);
    if(nearest.distance>connectionDistance||nearest.dot>.72)continue;
    if(first.roadKind==='local'&&second.roadKind==='local')continue;
    const localIsFirst=first.roadKind==='local'&&second.roadKind==='main';
    const localIsSecond=second.roadKind==='local'&&first.roadKind==='main';
    if(localIsFirst||localIsSecond){
      const localTangent=localIsFirst?nearest.tangentA:nearest.tangentB;
      const mainTangent=localIsFirst?nearest.tangentB:nearest.tangentA;
      const mainPath=localIsFirst?second:first;
      const mainNormal={x:-mainTangent.z,z:mainTangent.x};
      const towardMainSide=Math.sign(localTangent.x*mainNormal.x+localTangent.z*mainNormal.z);
      if(!towardMainSide||mainPath.side!==towardMainSide)continue;
    }
    connect(a,nearest.progressA,b,nearest.progressB);
  }

  for(let crossingIndex=sidewalkPaths.length;crossingIndex<paths.length;crossingIndex++){
    const crossing=paths[crossingIndex];
    for(const endpointProgress of [0,1]){
      const endpoint=pedestrianPointAt(crossing.points,endpointProgress);
      let nearest=null;
      for(let sidewalkIndex=0;sidewalkIndex<sidewalkPaths.length;sidewalkIndex++){
        const sidewalk=paths[sidewalkIndex];
        if(crossing.roadId&&sidewalk.roadId&&crossing.roadId!==sidewalk.roadId)continue;
        const projected=pedestrianProjectPoint(sidewalk.points,endpoint);
        if(!nearest||projected.distance<nearest.distance)nearest={sidewalkIndex,...projected};
      }
      if(nearest&&nearest.distance<=crossingSnapDistance)connect(crossingIndex,endpointProgress,nearest.sidewalkIndex,nearest.progress);
    }
  }

  const destinations=[];
  for(const destination of destinationPoints){
    if(!destination||typeof destination.id!=='string'||!destination.id.trim()||
      !['shop','restaurant','home','bus_stop','park'].includes(destination.type)||
      !Number.isFinite(destination.x)||!Number.isFinite(destination.z))throw new RangeError('Pedestrian destinations require an id, supported type and finite coordinates');
    if(destinations.some(item=>item.id===destination.id))throw new RangeError('Pedestrian destination IDs must be unique');
    let nearest=null;
    for(let pathIndex=0;pathIndex<sidewalkPaths.length;pathIndex++){
      const projected=pedestrianProjectPoint(sidewalkPaths[pathIndex].points,destination);
      if(!nearest||projected.distance<nearest.distance)nearest={pathIndex,...projected};
    }
    if(!nearest||nearest.distance>destinationSnapDistance)continue;
    const nodeId=addMark(nearest.pathIndex,nearest.progress);
    const visitSeconds=destination.visitSeconds??(destination.type==='restaurant'?5.5:destination.type==='shop'?3.8:destination.type==='bus_stop'?2.2:2.8);
    if(!Number.isFinite(visitSeconds)||visitSeconds<.5||visitSeconds>45)throw new RangeError('Destination visit duration must be between 0.5 and 45 seconds');
    destinations.push({id:destination.id,type:destination.type,label:String(destination.label||destination.type).slice(0,48),
      nodeId,x:nearest.point.x,y:nearest.point.y,z:nearest.point.z,visitSeconds,sourceId:destination.sourceId||null});
  }

  const edges=[];
  for(let pathIndex=0;pathIndex<paths.length;pathIndex++){
    const source=paths[pathIndex],ordered=marks[pathIndex].slice().sort((a,b)=>a.progress-b.progress);
    for(let i=1;i<ordered.length;i++){
      const from=ordered[i-1],to=ordered[i];
      if(to.progress-from.progress<.002)continue;
      const points=pedestrianSlice(source.points,from.progress,to.progress),length=pedestrianLength(points);
      if(length<=.015)continue;
      edges.push({id:'walk-edge-'+edges.length,kind:source.kind,roadId:source.roadId||null,signalAxis:source.signalAxis||null,
        sourcePathId:source.id||('path-'+pathIndex),points,length,fromNode:from.nodeId,toNode:to.nodeId});
    }
  }
  for(const connector of connectors){
    const from=nodes.find(node=>node.id===connector.fromNode),to=nodes.find(node=>node.id===connector.toNode);
    if(!from||!to)continue;
    const length=Math.hypot(to.x-from.x,to.z-from.z);
    if(length<=.035)continue;
    edges.push({id:'walk-edge-'+edges.length,kind:'connector',roadId:null,signalAxis:null,
      points:[{x:from.x,y:from.y,z:from.z},{x:to.x,y:to.y,z:to.z}],length,
      fromNode:from.id,toNode:to.id});
  }
  const adjacency=Object.fromEntries(nodes.map(node=>[node.id,[]]));
  edges.forEach((edge,index)=>{
    adjacency[edge.fromNode]?.push(index);
    adjacency[edge.toNode]?.push(index);
  });
  return {version:2,nodes,edges,adjacency,destinations,sourcePathCount:paths.length,sidewalkCount:sidewalkPaths.length,crosswalkCount:crossingPaths.length};
}

function pedestrianNetworkDistances(network,startNode){
  if(!network||!Array.isArray(network.edges)||!network.adjacency||!Object.prototype.hasOwnProperty.call(network.adjacency,startNode))return null;
  const distances=new Map([[startNode,0]]),previous=new Map(),visited=new Set();
  while(true){
    let current=null,best=Infinity;
    for(const [node,distance] of distances)if(!visited.has(node)&&distance<best){current=node;best=distance;}
    if(current===null)break;
    if(best===Infinity)break;
    visited.add(current);
    for(const edgeIndex of network.adjacency[current]||[]){
      const edge=network.edges[edgeIndex];
      if(!edge||!Number.isFinite(edge.length)||edge.length<=0)continue;
      const next=edge.fromNode===current?edge.toNode:edge.fromNode;
      if(!next||visited.has(next))continue;
      const weight=edge.length*(edge.kind==='crossing'?1.08:1);
      const candidate=best+weight;
      if(candidate<(distances.get(next)??Infinity)){
        distances.set(next,candidate);
        previous.set(next,{node:current,edgeIndex});
      }
    }
  }
  return {distances,previous};
}

export function findPedestrianNetworkRoute(network,startNode,targetNode){
  if(typeof startNode!=='string'||typeof targetNode!=='string'||!network?.adjacency)throw new TypeError('A pedestrian network route requires valid node IDs');
  if(!Object.prototype.hasOwnProperty.call(network.adjacency,startNode)||!Object.prototype.hasOwnProperty.call(network.adjacency,targetNode))return null;
  if(startNode===targetNode)return {nodes:[startNode],edges:[],distance:0};
  const result=pedestrianNetworkDistances(network,startNode);
  if(!result?.distances.has(targetNode))return null;
  const nodes=[targetNode],edges=[];
  let cursor=targetNode;
  while(cursor!==startNode){
    const step=result.previous.get(cursor);
    if(!step)return null;
    edges.push(step.edgeIndex);cursor=step.node;nodes.push(cursor);
    if(nodes.length>network.nodes.length+1)return null;
  }
  nodes.reverse();edges.reverse();
  return {nodes,edges,distance:result.distances.get(targetNode)};
}

function choosePedestrianDestination(network,startNode,agent){
  const result=pedestrianNetworkDistances(network,startNode);
  if(!result)return null;
  const destinations=Array.isArray(network.destinations)?network.destinations:[];
  if(destinations.length){
    let candidates=destinations
      .filter(destination=>destination.nodeId!==startNode&&destination.id!==agent.previousDestinationId&&result.distances.has(destination.nodeId))
      .map(destination=>({destination,distance:result.distances.get(destination.nodeId)}))
      .sort((a,b)=>{
        const preferenceA=a.destination.type===agent.preferenceType?0:1;
        const preferenceB=b.destination.type===agent.preferenceType?0:1;
        return preferenceA-preferenceB||a.distance-b.distance||a.destination.id.localeCompare(b.destination.id);
      });
    if(!candidates.length)candidates=destinations
      .filter(destination=>destination.nodeId!==startNode&&result.distances.has(destination.nodeId))
      .map(destination=>({destination,distance:result.distances.get(destination.nodeId)}))
      .sort((a,b)=>a.distance-b.distance||a.destination.id.localeCompare(b.destination.id));
    if(candidates.length){
      const pool=candidates.slice(0,Math.min(4,candidates.length));
      const chosen=pool[agent.destinationChoices%pool.length];
      agent.destinationChoices++;
      return {nodeId:chosen.destination.nodeId,id:chosen.destination.id,type:chosen.destination.type,visitSeconds:chosen.destination.visitSeconds};
    }
  }
  const candidates=[...result.distances.entries()]
    .filter(([node,distance])=>node!==startNode&&distance>=3.2&&node!==agent.previousGoalNode)
    .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  const fallback=candidates.length?candidates:[...result.distances.entries()].filter(([node])=>node!==startNode)
    .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  if(!fallback.length)return null;
  const pool=fallback.slice(0,Math.min(4,fallback.length));
  const chosen=pool[agent.destinationChoices%pool.length];
  agent.destinationChoices++;
  return {nodeId:chosen[0],id:null,type:'roaming',visitSeconds:0};
}
function assignPedestrianDestination(agent,network,startNode){
  const destination=choosePedestrianDestination(network,startNode,agent);
  if(!destination){agent.goalNode=null;agent.destinationId=null;agent.destinationType='roaming';agent.visitDuration=0;return false;}
  agent.goalNode=destination.nodeId;agent.destinationId=destination.id;
  agent.destinationType=destination.type;agent.visitDuration=destination.visitSeconds;
  return true;
}
function pedestrianNextNode(edge,nodeId){
  return edge.fromNode===nodeId?edge.toNode:edge.fromNode;
}
function pedestrianEdgeSignalOpen(edge,phase,agent){
  return edge.kind!=='crossing'||(phase?.pedestrianCrossing===edge.signalAxis&&
    Number.isInteger(phase.crossingWindowId)&&agent.lastCrossingWindowId!==phase.crossingWindowId);
}
function pedestrianEdgeCrowdPenalty(agent,agents,edgeIndex,edge){
  let penalty=0;
  for(const other of agents){
    if(other===agent||other.edgeIndex!==edgeIndex||other.state!=='walking')continue;
    penalty+=1.15;
  }
  return penalty;
}
function choosePedestrianNetworkEdge(agent,network,nodeId,phase,agents){
  if(!agent.goalNode)assignPedestrianDestination(agent,network,nodeId);
  const connected=network.adjacency?.[nodeId]||[];
  const candidates=[];
  for(const edgeIndex of connected){
    if(edgeIndex===agent.edgeIndex)continue;
    const edge=network.edges[edgeIndex];
    if(!edge||!pedestrianEdgeSignalOpen(edge,phase,agent))continue;
    const nextNode=pedestrianNextNode(edge,nodeId);
    const route=agent.goalNode?findPedestrianNetworkRoute(network,nextNode,agent.goalNode):null;
    if(agent.goalNode&&!route)continue;
    const distance=(route?.distance??0)+edge.length*(edge.kind==='crossing'?1.08:1);
    const congestion=pedestrianEdgeCrowdPenalty(agent,agents,edgeIndex,edge);
    candidates.push({edgeIndex,score:distance+congestion,nextNode});
  }
  if(!candidates.length)return null;
  candidates.sort((a,b)=>a.score-b.score||a.edgeIndex-b.edgeIndex);
  const bestScore=candidates[0].score;
  const nearBest=candidates.filter(item=>item.score<=bestScore+.12);
  const chosen=nearBest[agent.routeChoices%nearBest.length];
  agent.routeChoices++;
  return chosen.edgeIndex;
}
function pedestrianCrowdSpeedFactor(agent,agents,network){
  const edge=network.edges[agent.edgeIndex];
  if(!edge||!Number.isFinite(edge.length)||edge.length<=0)return 1;
  let factor=1;
  for(const other of agents){
    if(other===agent||other.state!=='walking'||other.edgeIndex!==agent.edgeIndex)continue;
    const separation=Math.abs(agent.progress-other.progress)*edge.length;
    if(agent.direction===other.direction){
      const gap=(other.progress-agent.progress)*edge.length*agent.direction;
      if(gap>0&&gap<1.15)factor=Math.min(factor,Math.max(.08,(gap-.2)/.95));
    }else if(separation<1.05){
      factor=Math.min(factor,Math.max(.12,separation/1.05));
    }
  }
  return factor;
}

export function createPedestrianNetworkAgents(network,options={}){
  if(!network||!Array.isArray(network.edges)||!network.edges.length)throw new TypeError('A pedestrian network with edges is required');
  const count=options.count??4,baseSpeed=options.baseSpeed??1.12;
  if(!Number.isInteger(count)||count<1||count>8)throw new RangeError('Pedestrian network agent count must be between 1 and 8');
  if(typeof baseSpeed!=='number'||!Number.isFinite(baseSpeed)||baseSpeed<.4||baseSpeed>2.5)throw new RangeError('Pedestrian network speed must be between 0.4 and 2.5');
  const starts=network.edges.map((edge,index)=>({edge,index})).filter(item=>item.edge.kind==='sidewalk'&&item.edge.length>.35);
  if(!starts.length)throw new RangeError('Pedestrian network has no usable sidewalk edges');
  return Array.from({length:count},(_,index)=>{
    const start=starts[index%starts.length],direction=index%2===0?1:-1;
    const preferences=['shop','restaurant','bus_stop','home','park'];
    const agent={edgeIndex:start.index,progress:.18+((index*.17)% .58),direction,speed:baseSpeed+(index%3)*.08,
      walkPhase:(index*1.31)%(Math.PI*2),state:'walking',activityState:'walking',nodeId:null,previousEdgeIndex:null,
      routeChoices:0,destinationChoices:0,destinationChanges:0,completedVisits:0,visitRemaining:0,visitDuration:0,
      crowdSlowFrames:0,crossings:0,lastCrossingWindowId:null,goalNode:null,previousGoalNode:null,
      destinationId:null,destinationType:'roaming',previousDestinationId:null,preferenceType:preferences[index%preferences.length]};
    const startNode=direction>0?start.edge.toNode:start.edge.fromNode;
    assignPedestrianDestination(agent,network,startNode);
    return agent;
  });
}

export function advancePedestrianNetworkAgents(agents,network,deltaSeconds,phase,enabled=true){
  if(!Array.isArray(agents)||!network||!Array.isArray(network.edges)||!network.adjacency)throw new TypeError('Pedestrian agents and a valid network are required');
  if(typeof deltaSeconds!=='number'||!Number.isFinite(deltaSeconds)||deltaSeconds<0)throw new RangeError('Delta time must be a non-negative finite number');
  if(!enabled||deltaSeconds===0)return agents;
  const delta=Math.min(deltaSeconds,.1);
  const crowdFactors=agents.map(agent=>pedestrianCrowdSpeedFactor(agent,agents,network));
  for(let agentIndex=0;agentIndex<agents.length;agentIndex++){
    const agent=agents[agentIndex];
    if(!Number.isInteger(agent.edgeIndex)||!network.edges[agent.edgeIndex]||![-1,1].includes(agent.direction)||
      !Number.isFinite(agent.progress)||agent.progress<0||agent.progress>1||!Number.isFinite(agent.speed)||agent.speed<0||
      !Number.isFinite(agent.walkPhase)||!['walking','waiting'].includes(agent.state))throw new RangeError('Invalid pedestrian network agent state');
    if(!Number.isInteger(agent.routeChoices))agent.routeChoices=0;
    if(!Number.isInteger(agent.destinationChoices))agent.destinationChoices=0;
    if(!Number.isInteger(agent.destinationChanges))agent.destinationChanges=0;
    if(!Number.isInteger(agent.crowdSlowFrames))agent.crowdSlowFrames=0;
    if(agent.lastCrossingWindowId===undefined)agent.lastCrossingWindowId=null;
    let edge=network.edges[agent.edgeIndex];
    if(agent.state==='waiting'&&agent.activityState==='visiting'){
      agent.visitRemaining=Math.max(0,(agent.visitRemaining||0)-delta);
      agent.walkPhase=(agent.walkPhase+delta*.18)%(Math.PI*2);
      if(agent.visitRemaining>0)continue;
      agent.completedVisits=(agent.completedVisits||0)+1;
      agent.previousDestinationId=agent.destinationId;
      agent.previousGoalNode=agent.goalNode;
      assignPedestrianDestination(agent,network,agent.nodeId);
      agent.activityState='walking';
      agent.state='walking';
    }
    if(agent.state==='waiting'){
      const nextIndex=choosePedestrianNetworkEdge(agent,network,agent.nodeId,phase,agents);
      if(nextIndex===null){agent.walkPhase=(agent.walkPhase+delta*.7)%(Math.PI*2);continue;}
      agent.previousEdgeIndex=agent.edgeIndex;
      agent.edgeIndex=nextIndex;edge=network.edges[nextIndex];
      agent.direction=edge.fromNode===agent.nodeId?1:-1;
      agent.progress=agent.direction>0?0:1;
      agent.state='walking';
      if(edge.kind==='crossing')agent.lastCrossingWindowId=phase?.crossingWindowId??null;
    }
    const crowdFactor=crowdFactors[agentIndex]??1;
    if(crowdFactor<.99)agent.crowdSlowFrames++;
    const speed=agent.speed*crowdFactor;
    const next=agent.progress+agent.direction*speed*delta/edge.length;
    agent.walkPhase=(agent.walkPhase+speed*delta*5)%(Math.PI*2);
    if(next>0&&next<1){agent.progress=next;continue;}
    const reachedProgress=next>=1?1:0;
    const reachedNode=reachedProgress===1?edge.toNode:edge.fromNode;
    agent.progress=reachedProgress;
    if(edge.kind==='crossing')agent.crossings=(agent.crossings||0)+1;
    if(reachedNode===agent.goalNode){
      agent.destinationChanges++;
      if(agent.destinationId){
        agent.state='waiting';agent.activityState='visiting';agent.nodeId=reachedNode;
        agent.visitRemaining=agent.visitDuration||2.8;
        continue;
      }
      agent.previousGoalNode=agent.goalNode;
      assignPedestrianDestination(agent,network,reachedNode);
    }
    const nextIndex=choosePedestrianNetworkEdge(agent,network,reachedNode,phase,agents);
    if(nextIndex===null){
      const options=network.adjacency?.[reachedNode]||[];
      if(options.length<=1){
        agent.direction*=-1;
        agent.nodeId=null;
        agent.goalNode=agent.direction>0?edge.toNode:edge.fromNode;
      }else{
        agent.state='waiting';agent.nodeId=reachedNode;
      }
      continue;
    }
    agent.previousEdgeIndex=agent.edgeIndex;
    agent.edgeIndex=nextIndex;edge=network.edges[nextIndex];
    agent.direction=edge.fromNode===reachedNode?1:-1;
    agent.progress=agent.direction>0?0:1;
    agent.nodeId=null;
    if(edge.kind==='crossing')agent.lastCrossingWindowId=phase?.crossingWindowId??null;
  }
  return agents;
}
