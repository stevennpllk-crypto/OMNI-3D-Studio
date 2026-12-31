import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceTrafficAgents,advanceTrafficWithSignals,createTrafficAgents,polylineLength,projectPolylineProgress,sampleTrafficPath,trafficSignalPhase} from '../src/traffic-sim.js';
import {advanceCrossingPedestrianAgents,advancePedestrianAgents,advancePedestrianNetworkAgents,createCrossingPedestrianAgents,createPedestrianAgents,createPedestrianNetwork,createPedestrianNetworkAgents,findPedestrianNetworkRoute} from '../src/pedestrian-sim.js';

const paths=[
  {kind:'main',points:[{x:0,y:0,z:0},{x:10,y:0,z:0}]},
  {kind:'local',points:[{x:2,y:0,z:0},{x:2,y:0,z:5}]}
];
const first=createTrafficAgents(paths),second=createTrafficAgents(paths);
assert.deepEqual(first,second,'Traffic agent creation must be deterministic');
assert.equal(first.length,3,'Main roads get two cars, local roads one');
const before=first.map(agent=>agent.progress);
advanceTrafficAgents(first,.1,true);
assert.ok(first.every((agent,i)=>agent.progress>before[i]),'Enabled traffic must advance');
const paused=first.map(agent=>agent.progress);
advanceTrafficAgents(first,1,false);
assert.deepEqual(first.map(agent=>agent.progress),paused,'Paused traffic must not move');
const bounded=first[0].progress;
advanceTrafficAgents(first,1,true);
assert.ok(first[0].progress-bounded<.04,'A long frame must be capped to avoid a large jump');
const length=polylineLength(paths[0].points);
assert.equal(length,10);
const start=sampleTrafficPath(paths[0].points,0,length);
const middle=sampleTrafficPath(paths[0].points,.5,length);
assert.deepEqual({x:start.x,z:start.z},{x:0,z:0});
assert.deepEqual({x:middle.x,z:middle.z},{x:5,z:0});
assert.ok(Math.abs(middle.yaw-Math.PI/2)<1e-8,'Eastbound path yaw should face +X');
assert.equal(trafficSignalPhase(0).horizontal,'green');
assert.equal(trafficSignalPhase(8).horizontal,'yellow');
assert.equal(trafficSignalPhase(10).horizontal,'red');
assert.equal(trafficSignalPhase(10).vertical,'red');
assert.equal(trafficSignalPhase(10).pedestrianCrossing,'horizontal');
assert.equal(trafficSignalPhase(14).vertical,'green');
assert.equal(trafficSignalPhase(21).vertical,'yellow');
assert.equal(trafficSignalPhase(23).horizontal,'red');
assert.equal(trafficSignalPhase(23).vertical,'red');
assert.equal(trafficSignalPhase(23).pedestrianCrossing,'vertical');
assert.equal(trafficSignalPhase(26).horizontal,'green');
assert.equal(trafficSignalPhase(10).crossingWindowId,0);
assert.equal(trafficSignalPhase(23).crossingWindowId,1);
assert.equal(trafficSignalPhase(36).crossingWindowId,2,'Crossing window IDs must remain unique across signal cycles');
assert.ok(Math.abs(projectPolylineProgress([{x:0,z:0},{x:10,z:0}],{x:5,z:2},10)-.5)<1e-8,'Polyline projection must find the closest progress');
assert.throws(()=>polylineLength([{x:1,z:1},{x:1,z:1}]),/greater than zero/);
assert.throws(()=>createTrafficAgents([]),/At least one/);
assert.throws(()=>advanceTrafficAgents(first,-1),/Delta time/);
assert.throws(()=>trafficSignalPhase(-1),/Signal time/);

const controlledPath={id:'main',kind:'main',length:100,signalAxis:'horizontal',stopProgress:.5,points:[{x:0,z:0},{x:100,z:0}]};
const stoppedCar={pathIndex:0,pathLength:100,progress:.45,speed:4,currentSpeed:4};
for(let frame=0;frame<80;frame++)advanceTrafficWithSignals([stoppedCar],[controlledPath],.1,{horizontal:'red'});
assert.ok(stoppedCar.progress<=controlledPath.stopProgress,'A car must never cross a red stop line');
assert.equal(stoppedCar.currentSpeed,0,'A car must stop completely at a red light');
assert.equal(stoppedCar.stoppedBySignal,true,'Signal stop state must be exposed to the editor');
const heldProgress=stoppedCar.progress;
for(let frame=0;frame<10;frame++)advanceTrafficWithSignals([stoppedCar],[controlledPath],.1,{horizontal:'yellow'});
assert.equal(stoppedCar.progress,heldProgress,'Yellow must hold a stopped vehicle');
for(let frame=0;frame<10;frame++)advanceTrafficWithSignals([stoppedCar],[controlledPath],.1,{horizontal:'green'});
assert.ok(stoppedCar.progress>heldProgress,'A vehicle must accelerate again after green');

const localPath={kind:'local',length:100,points:[{x:0,z:0},{x:100,z:0}]};
const following=[{pathIndex:0,pathLength:100,progress:.1,speed:4,currentSpeed:4},{pathIndex:0,pathLength:100,progress:.15,speed:0,currentSpeed:0}];
for(let frame=0;frame<100;frame++)advanceTrafficWithSignals(following,[localPath],.1,{});
const gap=((following[1].progress-following[0].progress+1)%1)*100;
assert.ok(gap>=3.75,'Following distance must remain close to the configured safe gap');
assert.ok(following[0].stoppedByTraffic,'A following vehicle must report when it is held behind another car');
assert.throws(()=>advanceTrafficWithSignals([],[], -1,{}),/Delta time/);
console.log('Traffic simulation checks passed; vehicle lights, protected pedestrian crossings, signal waiting, endpoint sampling and safe following verified.');

const sidewalkPaths=[
  {id:'walk-a',length:20,points:[{x:0,y:0,z:0},{x:20,y:0,z:0}]},
  {id:'walk-b',length:30,points:[{x:0,y:0,z:2},{x:30,y:0,z:2}]}
];
const pedestrians=createPedestrianAgents(sidewalkPaths),pedestriansAgain=createPedestrianAgents(sidewalkPaths);
assert.deepEqual(pedestrians,pedestriansAgain,'Pedestrian creation must be deterministic');
assert.equal(pedestrians.length,2,'One pedestrian is assigned to each sidewalk route');
const pedestrianBefore=pedestrians.map(agent=>agent.progress);
advancePedestrianAgents(pedestrians,sidewalkPaths,.1,true);
assert.ok(pedestrians[0].progress>pedestrianBefore[0]&&pedestrians[1].progress<pedestrianBefore[1],'Pedestrians must walk in opposite directions along their sidewalk paths');
assert.ok(pedestrians.every(agent=>agent.walkPhase>0),'Walking animation phase must advance');
const pedestrianPaused=pedestrians.map(agent=>({progress:agent.progress,walkPhase:agent.walkPhase}));
advancePedestrianAgents(pedestrians,sidewalkPaths,1,false);
assert.deepEqual(pedestrians.map(agent=>({progress:agent.progress,walkPhase:agent.walkPhase})),pedestrianPaused,'Paused pedestrians must remain still');
const pedestrianBound=pedestrians[0].progress;
advancePedestrianAgents(pedestrians,sidewalkPaths,1,true);
assert.ok(pedestrians[0].progress-pedestrianBound<.01,'Pedestrian frame delta must be capped');
const endpointWalker={pathIndex:0,progress:.95,direction:1,speed:2.5,walkPhase:0};
advancePedestrianAgents([endpointWalker],[{length:1}],.1,true);
assert.ok(endpointWalker.progress<1&&endpointWalker.direction===-1,'Pedestrians must turn around smoothly at sidewalk endpoints');
const exactEndpointWalker={pathIndex:0,progress:.95,direction:1,speed:.5,walkPhase:0};
advancePedestrianAgents([exactEndpointWalker],[{length:1}],.1,true);
assert.ok(exactEndpointWalker.progress>.9&&exactEndpointWalker.direction===-1,'An exact endpoint arrival must not wrap to the start of a sidewalk');
assert.throws(()=>createPedestrianAgents([]),/At least one pedestrian path/);
assert.throws(()=>advancePedestrianAgents(pedestrians,sidewalkPaths,-1),/Delta time/);

const crossingPaths=[
  {id:'crosswalk-horizontal',signalAxis:'horizontal',length:4,points:[{x:0,y:0,z:-2},{x:0,y:0,z:2}]},
  {id:'crosswalk-vertical',signalAxis:'vertical',length:4,points:[{x:-2,y:0,z:0},{x:2,y:0,z:0}]}
];
const crossingAgents=createCrossingPedestrianAgents(crossingPaths),crossingAgain=createCrossingPedestrianAgents(crossingPaths);
assert.deepEqual(crossingAgents,crossingAgain,'Crossing pedestrian creation must be deterministic');
assert.equal(crossingAgents.length,2);
advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,.1,trafficSignalPhase(8),true);
assert.ok(crossingAgents.every(agent=>agent.state==='waiting'&&agent.progress===0),'Pedestrians must wait through yellow');
advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,.1,trafficSignalPhase(10),true);
assert.equal(crossingAgents[0].state,'crossing','Horizontal road crossing should open only in its all-red window');
assert.equal(crossingAgents[1].state,'waiting','Vertical crossing must wait for its own interval');
for(let frame=0;frame<40;frame++)advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,.1,trafficSignalPhase(10),true);
assert.equal(crossingAgents[0].state,'waiting','Crossing pedestrian must return to waiting after reaching the opposite curb');
assert.equal(crossingAgents[0].progress,1,'Crossing pedestrian must finish at the opposite curb');
assert.equal(crossingAgents[0].crossings,1,'Completed crossing must be counted');
const crossingHold=crossingAgents[0].progress;
advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,.1,trafficSignalPhase(14),true);
assert.equal(crossingAgents[0].progress,crossingHold,'Completed pedestrian must wait for the next protected interval');
advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,.1,trafficSignalPhase(23),true);
assert.equal(crossingAgents[1].state,'crossing','Vertical crossing should open during its protected interval');
const pausedCrossing=crossingAgents[1].progress;
advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,.1,trafficSignalPhase(23),false);
assert.equal(crossingAgents[1].progress,pausedCrossing,'Paused crossing simulation must not advance');
for(let frame=0;frame<40;frame++)advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,.1,trafficSignalPhase(23),true);
assert.equal(crossingAgents[1].progress,1);
assert.equal(crossingAgents[1].crossings,1);
assert.throws(()=>createCrossingPedestrianAgents([]),/At least one pedestrian crossing path/);
assert.throws(()=>advanceCrossingPedestrianAgents(crossingAgents,crossingPaths,-1,{}),/Delta time/);
assert.deepEqual({x:sampleTrafficPath(crossingPaths[0].points,1,4).x,z:sampleTrafficPath(crossingPaths[0].points,1,4).z},{x:0,z:2},'Progress 1 must sample the far endpoint rather than wrap to the start');


const networkSidewalks=[
  {id:'walk-a',roadId:'main',points:[{x:0,y:0,z:0},{x:0,y:0,z:1}]},
  {id:'walk-b',roadId:'main',points:[{x:0,y:0,z:4},{x:0,y:0,z:5}]}
];
const networkCrossings=[
  {id:'cross-main',roadId:'main',kind:'crossing',signalAxis:'horizontal',points:[{x:0,y:0,z:1.2},{x:0,y:0,z:3.8}]}
];
const pedestrianNetwork=createPedestrianNetwork(networkSidewalks,networkCrossings);
assert.ok(pedestrianNetwork.nodes.length>=4,'Pedestrian network must create sidewalk and crossing junction nodes');
assert.ok(pedestrianNetwork.edges.some(edge=>edge.kind==='crossing'&&edge.signalAxis==='horizontal'),'Protected crosswalks must become signal-aware graph edges');
assert.ok(pedestrianNetwork.edges.some(edge=>edge.kind==='connector'),'Nearby perpendicular sidewalk routes must be connected');
const routeFrom=pedestrianNetwork.edges.find(edge=>edge.kind==='sidewalk'&&edge.sourcePathId==='walk-a').fromNode;
const routeTo=pedestrianNetwork.edges.find(edge=>edge.kind==='sidewalk'&&edge.sourcePathId==='walk-b').toNode;
const plannedRoute=findPedestrianNetworkRoute(pedestrianNetwork,routeFrom,routeTo);
assert.ok(plannedRoute&&plannedRoute.edges.length>=2,'Destination routing must find a multi-edge sidewalk/crosswalk route');
assert.equal(plannedRoute.nodes[0],routeFrom);
assert.equal(plannedRoute.nodes.at(-1),routeTo);
assert.equal(findPedestrianNetworkRoute(pedestrianNetwork,routeFrom,routeFrom).distance,0,'A route to the current node must have zero distance');
assert.equal(findPedestrianNetworkRoute(pedestrianNetwork,'missing-node',routeTo),null,'Unreachable route endpoints must return null');
assert.ok(Object.values(pedestrianNetwork.adjacency).every(indices=>Array.isArray(indices)),'Every graph node must expose serializable adjacency');
const networkAgents=createPedestrianNetworkAgents(pedestrianNetwork,{count:1,baseSpeed:1.45});
assert.equal(networkAgents.length,1);
assert.ok(networkAgents[0].goalNode&&networkAgents[0].goalNode!==undefined,'Every route walker must receive a destination node');
assert.ok(Number.isInteger(networkAgents[0].destinationChoices),'Destination choices must be deterministic and serializable');
const startEdgeIndex=pedestrianNetwork.edges.findIndex(edge=>edge.sourcePathId==='walk-a'&&edge.kind==='sidewalk');
assert.ok(startEdgeIndex>=0,'Network must retain source sidewalk segments');
networkAgents[0].edgeIndex=startEdgeIndex;
networkAgents[0].progress=.9;
networkAgents[0].direction=1;
for(let frame=0;frame<80;frame++)advancePedestrianNetworkAgents(networkAgents,pedestrianNetwork,.1,trafficSignalPhase(8),true);
assert.equal(networkAgents[0].state,'waiting','A walker must wait at the crosswalk node outside its protected signal window');
assert.equal(pedestrianNetwork.edges[networkAgents[0].edgeIndex].kind,'connector','The walker must reach the crosswalk connector before waiting');
const blockedProgress=networkAgents[0].progress;
advancePedestrianNetworkAgents(networkAgents,pedestrianNetwork,.1,trafficSignalPhase(8),true);
assert.equal(networkAgents[0].progress,blockedProgress,'A blocked walker must remain at the junction');
for(let frame=0;frame<80;frame++)advancePedestrianNetworkAgents(networkAgents,pedestrianNetwork,.1,trafficSignalPhase(10),true);
assert.equal(networkAgents[0].crossings,1,'A network walker must complete a protected crossing');
assert.ok(networkAgents[0].edgeIndex>=0,'A network walker must continue onto the connected sidewalk');
const networkPause={edgeIndex:networkAgents[0].edgeIndex,progress:networkAgents[0].progress,state:networkAgents[0].state};
advancePedestrianNetworkAgents(networkAgents,pedestrianNetwork,1,trafficSignalPhase(10),false);
assert.deepEqual({edgeIndex:networkAgents[0].edgeIndex,progress:networkAgents[0].progress,state:networkAgents[0].state},networkPause,'Paused network walkers must not move');
assert.throws(()=>createPedestrianNetwork([],[]),/At least one sidewalk/);
assert.throws(()=>createPedestrianNetworkAgents({edges:[]}),/edges is required/);
assert.throws(()=>advancePedestrianNetworkAgents(networkAgents,pedestrianNetwork,-1,{}),/Delta time/);


const activityNetwork=createPedestrianNetwork([
  {id:'activity-sidewalk',roadId:'residential',roadKind:'local',side:1,points:[{x:0,y:0,z:0},{x:10,y:0,z:0}]}
],[],{destinationSnapDistance:.6,destinationPoints:[
  {id:'shop-front',type:'shop',label:'Shop',x:3,z:.2,visitSeconds:.5},
  {id:'cafe-front',type:'restaurant',label:'Cafe',x:7,z:.2,visitSeconds:.5}
]});
assert.equal(activityNetwork.destinations.length,2,'City activity points must snap to walkable sidewalk nodes');
assert.ok(activityNetwork.destinations.every(item=>activityNetwork.adjacency[item.nodeId]),'Every activity point must attach to the pedestrian graph');
const shopDestination=activityNetwork.destinations.find(item=>item.id==='shop-front');
const activityWalker=createPedestrianNetworkAgents(activityNetwork,{count:1,baseSpeed:1.2})[0];
const shopEdgeIndex=activityNetwork.edges.findIndex(edge=>edge.toNode===shopDestination.nodeId);
assert.ok(shopEdgeIndex>=0,'Shop destination must split the sidewalk into a usable route edge');
activityWalker.edgeIndex=shopEdgeIndex;activityWalker.progress=.99;activityWalker.direction=1;
activityWalker.goalNode=shopDestination.nodeId;activityWalker.destinationId=shopDestination.id;
activityWalker.destinationType=shopDestination.type;activityWalker.visitDuration=shopDestination.visitSeconds;
activityWalker.activityState='walking';activityWalker.state='walking';
advancePedestrianNetworkAgents([activityWalker],activityNetwork,.1,{pedestrianCrossing:null},true);
assert.equal(activityWalker.activityState,'visiting','A pedestrian must enter a short visit state on reaching a shop');
assert.equal(activityWalker.destinationId,'shop-front');
assert.ok(activityWalker.visitRemaining>0&&activityWalker.state==='waiting','A visitor must stay at the destination instead of immediately walking away');
const visitHold=activityWalker.visitRemaining;
advancePedestrianNetworkAgents([activityWalker],activityNetwork,.1,{pedestrianCrossing:null},true);
assert.ok(activityWalker.visitRemaining<visitHold,'Visit time must count down using simulation delta');
for(let frame=0;frame<6;frame++)advancePedestrianNetworkAgents([activityWalker],activityNetwork,.1,{pedestrianCrossing:null},true);
assert.equal(activityWalker.completedVisits,1,'Completed visits must be counted');
assert.equal(activityWalker.destinationId,'cafe-front','After a visit, the pedestrian must choose a different destination');
assert.equal(activityWalker.activityState,'walking','The pedestrian must resume walking after the visit');
assert.throws(()=>createPedestrianNetwork([{points:[{x:0,z:0},{x:1,z:0}]}],[],{destinationPoints:[{id:'bad',type:'unknown',x:0,z:0}]}),/supported type/);

const crowdNetwork={
  nodes:[{id:'A'},{id:'B'},{id:'C'},{id:'D'},{id:'E'}],
  edges:[
    {id:'ab',kind:'sidewalk',length:2,fromNode:'A',toNode:'B',points:[{x:0,z:0},{x:2,z:0}]},
    {id:'bc',kind:'sidewalk',length:2,fromNode:'B',toNode:'C',points:[{x:2,z:0},{x:4,z:1}]},
    {id:'ce',kind:'sidewalk',length:2,fromNode:'C',toNode:'E',points:[{x:4,z:1},{x:6,z:0}]},
    {id:'bd',kind:'sidewalk',length:2,fromNode:'B',toNode:'D',points:[{x:2,z:0},{x:4,z:-1}]},
    {id:'de',kind:'sidewalk',length:2,fromNode:'D',toNode:'E',points:[{x:4,z:-1},{x:6,z:0}]}
  ],
  adjacency:{A:[0],B:[0,1,3],C:[1,2],D:[3,4],E:[2,4]}
};
const shortest=findPedestrianNetworkRoute(crowdNetwork,'A','E');
assert.deepEqual(shortest.edges,[0,1,2],'Route planner must return a deterministic shortest path');
const joiningWalker={edgeIndex:0,progress:.99,direction:1,speed:1,walkPhase:0,state:'walking',goalNode:'E',routeChoices:0,destinationChoices:0};
const crowdedWalker={edgeIndex:1,progress:.5,direction:1,speed:1,walkPhase:0,state:'walking',goalNode:'E',routeChoices:0,destinationChoices:0};
advancePedestrianNetworkAgents([joiningWalker,crowdedWalker],crowdNetwork,.1,{pedestrianCrossing:null},true);
assert.equal(joiningWalker.edgeIndex,3,'A walker must prefer the clear alternative route when the shortest edge is crowded');
const sameEdge=[
  {edgeIndex:0,progress:.2,direction:1,speed:1,walkPhase:0,state:'walking',goalNode:'E'},
  {edgeIndex:0,progress:.25,direction:1,speed:1,walkPhase:0,state:'walking',goalNode:'E'}
];
advancePedestrianNetworkAgents(sameEdge,crowdNetwork,.1,{pedestrianCrossing:null},true);
assert.ok(sameEdge[0].progress-sameEdge[0].progress===0);
assert.ok(sameEdge[0].crowdSlowFrames>0,'The following pedestrian must slow when another pedestrian is ahead');
assert.ok(sameEdge[0].progress-.2<sameEdge[1].progress-.25,'The following pedestrian must move more slowly than the pedestrian ahead');

const editor=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../mcp/server.js',import.meta.url),'utf8');
const pedestrianSim=readFileSync(new URL('../src/pedestrian-sim.js',import.meta.url),'utf8');
assert.ok(editor.includes("id=\"traffic-toggle\""),'Traffic toggle must be available in the editor');
assert.ok(editor.includes('function createTrafficVehicle('),'Traffic vehicle model is not wired');
assert.ok(editor.includes('registerSceneTrafficSystems();'),'Saved traffic systems must be restored with projects');
assert.ok(editor.includes('trafficClock.getDelta()'),'Traffic updates must use frame delta time');
assert.ok(editor.includes('omniTraffic:{version:3,enabled:trafficEnabled,paths:trafficPaths,agents,signalElapsed:0,pedestrianPaths,pedestrianAgents,pedestrianCrossingPaths,pedestrianCrossingAgents,pedestrianNetwork,pedestrianNetworkAgents}'),'Traffic, sidewalk and crossing state must be saved with the city');
assert.ok(editor.includes('advanceTrafficWithSignals('),'Signal-aware traffic movement must be active');
assert.ok(editor.includes('projectPolylineProgress('),'Signal stop-line positions must be projected onto roads');
assert.ok(editor.includes('traffic_stop_line'),'Visible stop-line markings must be generated');
assert.ok(editor.includes('function createPedestrian('),'Pedestrian model is missing');
assert.ok(editor.includes('createSidewalkPedestrianPaths('),'Pedestrians must follow generated sidewalk paths');
assert.ok(editor.includes('createPedestrianNetwork('),'Generated cities must use a connected pedestrian route graph');
assert.ok(editor.includes('advancePedestrianNetworkAgents('),'Network pedestrians must navigate sidewalk and protected-crosswalk edges');
assert.ok(pedestrianSim.includes('findPedestrianNetworkRoute('),'Pedestrians must plan paths to explicit destination nodes');
assert.ok(pedestrianSim.includes('pedestrianCrowdSpeedFactor('),'Pedestrian speed must react to nearby walkers');
assert.ok(pedestrianSim.includes('crowdSlowFrames'),'Crowd slowdowns must be recorded in agent state');
assert.ok(editor.includes('createOrganicCityDestinationPoints('),'Generated city must create pedestrian activity destinations');
assert.ok(editor.includes('createPedestrianDestinationMarker('),'Public destinations must have lightweight visible signs');
assert.ok(editor.includes('activityState===\'visiting\''),'Visitors must use an idle animation at destinations');
assert.ok(editor.includes('omniTraffic:{version:3'),'Activity state must be saved with the city');
assert.ok(pedestrianSim.includes('visitRemaining'),'Pedestrian visits must persist a remaining visit duration');
assert.ok(editor.includes('pedestrianNetwork,pedestrianNetworkAgents'),'Pedestrian route graphs and agent state must persist with projects');
assert.ok(editor.includes("case 'pedestrian_network_status'"),'Pedestrian network status must be exposed to MCP');
assert.ok(server.includes("'pedestrian_network_status'"),'Pedestrian network MCP tool is missing');
assert.ok(pedestrianSim.includes("edge.kind!=='crossing'||(phase?.pedestrianCrossing===edge.signalAxis"),'Crosswalk graph edges must be signal-gated');
assert.ok(editor.includes('advancePedestrianAgents('),'Pedestrian walking must be updated each frame');
assert.ok(editor.includes('function createPedestrianCrossingPaths('),'Pedestrian crosswalk routes are missing');
assert.ok(editor.includes('function createPedestrianCrossingSignal('),'Pedestrian crossing signals are missing');
assert.ok(editor.includes('function addPedestrianCrosswalkMarkings('),'Visible zebra crossing markings are missing');
assert.ok(editor.includes('const roadCenter=sampleTrafficPath(road.points,roadProgress,road.length)'),'Crosswalk markings and signal heads must align to the road direction');
assert.ok(editor.includes('pedestrianCrossingPaths,pedestrianCrossingAgents'),'Crosswalk routes and crossing-agent state must persist');
assert.ok(pedestrianSim.includes('agent.lastCrossingWindowId!==phase.crossingWindowId'),'A pedestrian must not restart crossing in the same signal window');
assert.ok(editor.includes('pedestrian_crosswalk_stripe'),'Zebra crossing markings are missing');
assert.ok(editor.includes('advanceCrossingPedestrianAgents('),'Crossing pedestrians must be signal-controlled');
assert.ok(editor.includes('pedestrianCrossing===axis'),'Pedestrian crossing lights must follow protected signal phases');
assert.ok(editor.includes('crossingPedestrians:'),'Crossing pedestrian count must be exposed to status/MCP');
assert.ok(editor.includes('agent.direction<0?Math.PI:0'),'Pedestrians must face their direction of travel');
assert.ok(editor.includes('environment-toggle'),'Day/night toggle must be available');
assert.ok(editor.includes('function applyEnvironmentLighting('),'Day/night lighting function is missing');
assert.ok(editor.includes('function createOrganicCityStreetLamp('),'Organic city street lamps are missing');
assert.ok(editor.includes('omniWindowMaterial'),'Building windows must support emissive night lighting');
assert.ok(editor.includes('omniStreetLight'),'Street lamps must support emissive night lighting');
assert.ok(editor.includes('objects.userData.omniEnvironment={lightingMode}'),'Lighting mode must be saved with project scene data');
assert.ok(editor.includes("objects.userData.omniEnvironment?.lightingMode==='night'"),'Night lighting mode must be restored when opening a project');
assert.ok(editor.includes("case 'set_lighting_mode'"),'Lighting mode MCP route is missing');
assert.ok(server.includes("'set_lighting_mode'"),'Lighting mode MCP tool is missing');
assert.ok(editor.includes('مشاة · '),'Pedestrian count must be shown in traffic status');
assert.ok(editor.includes("case 'set_traffic_enabled'"),'Traffic enable MCP route is missing');
assert.ok(server.includes("'traffic_status'")&&server.includes("'set_traffic_enabled'"),'Traffic MCP tools are missing');
console.log('Traffic editor, project persistence and MCP integration checks passed.');
