import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceTrafficAgents,advanceTrafficWithSignals,createTrafficAgents,polylineLength,projectPolylineProgress,sampleTrafficPath,trafficSignalPhase} from '../src/traffic-sim.js';
import {advancePedestrianAgents,createPedestrianAgents} from '../src/pedestrian-sim.js';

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
assert.equal(trafficSignalPhase(10).vertical,'green');
assert.equal(trafficSignalPhase(17).vertical,'yellow');
assert.equal(trafficSignalPhase(18).horizontal,'green');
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
console.log('Traffic simulation checks passed; deterministic motion, red/yellow stopping, green release, safe following, path projection and signal phases verified.');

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

const editor=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../mcp/server.js',import.meta.url),'utf8');
assert.ok(editor.includes("id=\"traffic-toggle\""),'Traffic toggle must be available in the editor');
assert.ok(editor.includes('function createTrafficVehicle('),'Traffic vehicle model is not wired');
assert.ok(editor.includes('registerSceneTrafficSystems();'),'Saved traffic systems must be restored with projects');
assert.ok(editor.includes('trafficClock.getDelta()'),'Traffic updates must use frame delta time');
assert.ok(editor.includes('omniTraffic:{version:1,enabled:trafficEnabled,paths:trafficPaths,agents,signalElapsed:0,pedestrianPaths,pedestrianAgents}'),'Traffic and pedestrian state must be saved with the city');
assert.ok(editor.includes('advanceTrafficWithSignals('),'Signal-aware traffic movement must be active');
assert.ok(editor.includes('projectPolylineProgress('),'Signal stop-line positions must be projected onto roads');
assert.ok(editor.includes('traffic_stop_line'),'Visible stop-line markings must be generated');
assert.ok(editor.includes('function createPedestrian('),'Pedestrian model is missing');
assert.ok(editor.includes('createSidewalkPedestrianPaths('),'Pedestrians must follow generated sidewalk paths');
assert.ok(editor.includes('advancePedestrianAgents('),'Pedestrian walking must be updated each frame');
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
assert.ok(editor.includes("' مشاة'"),'Pedestrian count must be shown in traffic status');
assert.ok(editor.includes("case 'set_traffic_enabled'"),'Traffic enable MCP route is missing');
assert.ok(server.includes("'traffic_status'")&&server.includes("'set_traffic_enabled'"),'Traffic MCP tools are missing');
console.log('Traffic editor, project persistence and MCP integration checks passed.');
