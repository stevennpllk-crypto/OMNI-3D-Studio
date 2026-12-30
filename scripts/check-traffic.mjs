import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceTrafficAgents,createTrafficAgents,polylineLength,sampleTrafficPath,trafficSignalPhase} from '../src/traffic-sim.js';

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
assert.throws(()=>polylineLength([{x:1,z:1},{x:1,z:1}]),/greater than zero/);
assert.throws(()=>createTrafficAgents([]),/At least one/);
assert.throws(()=>advanceTrafficAgents(first,-1),/Delta time/);
assert.throws(()=>trafficSignalPhase(-1),/Signal time/);
console.log('Traffic simulation checks passed; deterministic movement, pause, sampling and signal phases verified.');

const editor=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../mcp/server.js',import.meta.url),'utf8');
assert.ok(editor.includes("id=\"traffic-toggle\""),'Traffic toggle must be available in the editor');
assert.ok(editor.includes('function createTrafficVehicle('),'Traffic vehicle model is not wired');
assert.ok(editor.includes('registerSceneTrafficSystems();'),'Saved traffic systems must be restored with projects');
assert.ok(editor.includes('trafficClock.getDelta()'),'Traffic updates must use frame delta time');
assert.ok(editor.includes('omniTraffic:{version:1,enabled:trafficEnabled,paths:trafficPaths,agents,signalElapsed:0}'),'Traffic state must be saved with the city');
assert.ok(editor.includes("case 'set_traffic_enabled'"),'Traffic enable MCP route is missing');
assert.ok(server.includes("'traffic_status'")&&server.includes("'set_traffic_enabled'"),'Traffic MCP tools are missing');
console.log('Traffic editor, project persistence and MCP integration checks passed.');
