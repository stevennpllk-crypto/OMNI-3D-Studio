#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const HOST='127.0.0.1';
const PORT=8765;
const pending=new Map();
let browser=null;
const wss=new WebSocketServer({host:HOST,port:PORT,maxPayload:1024*1024,verifyClient:({origin},done)=>{
  let localOrigin=false;try{const parsed=new URL(origin);localOrigin=['http:','https:'].includes(parsed.protocol)&&['localhost','127.0.0.1'].includes(parsed.hostname);}catch{}
  const allowed=!origin||origin==='null'||localOrigin||origin==='capacitor://localhost';
  done(allowed,allowed?undefined:403,'Origin not allowed');
}});
wss.on('connection',socket=>{
  if(browser&&browser.readyState===WebSocket.OPEN)browser.close(1000,'Replaced by newer Studio tab');
  browser=socket;
  socket.on('message',raw=>{
    let message;try{message=JSON.parse(raw.toString());}catch{return;}
    if(message.type!=='result'||!pending.has(message.id))return;
    const task=pending.get(message.id);pending.delete(message.id);clearTimeout(task.timer);
    if(message.ok)task.resolve(message.result);
    else task.reject(new Error(message.error||'OMNI Studio command failed'));
  });
  socket.on('close',()=>{if(browser===socket)browser=null;});
});
wss.on('error',error=>{process.stderr.write('OMNI MCP bridge error: '+error.message+'\\n');});

function callStudio(action,args={}){
  if(!browser||browser.readyState!==WebSocket.OPEN)throw new Error('OMNI Studio is not connected. Open the Studio in a local browser at http://localhost:5173 and keep the tab active.');
  return new Promise((resolve,reject)=>{
    const id=randomUUID();
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Studio did not respond within 20 seconds'));},20000);
    pending.set(id,{resolve,reject,timer});
    browser.send(JSON.stringify({type:'command',id,action,args}),error=>{
      if(error){clearTimeout(timer);pending.delete(id);reject(error);}
    });
  });
}

const server=new McpServer({name:'omni-3d-studio',version:'1.0.0'});
const empty={};
server.registerTool('studio_status',{description:'Read the active OMNI 3D Studio scene, object names, positions and selection state.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('status'),null,2)}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('add_primitive',{description:'Add a box, sphere or cylinder to the active 3D scene.',inputSchema:{type:z.enum(['box','sphere','cylinder']).default('box')}},async({type})=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('add_primitive',{type}))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('add_library_asset',{description:'Insert one bundled CC0 city asset into the active scene.',inputSchema:{key:z.enum(['house','car','tree','road','light','crosswalk','shop','restaurant','bench','bin','traffic','bus'])}},async({key})=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('add_asset',{key}))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('create_procedural_city',{description:'Generate the existing procedural city with streets, buildings and trees.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('create_city'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('create_organic_city',{description:'Generate a deterministic organic street network with editable buildings. Seed 0-2147483647, road density 1-3 and 6-18 buildings.',inputSchema:{seed:z.number().int().min(0).max(2147483647).default(42),density:z.number().int().min(1).max(3).default(2),buildingCount:z.number().int().min(6).max(18).default(12)}},async(args)=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('create_organic_city',args),null,2)}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});

server.registerTool('set_lighting_mode',{description:'Switch the Studio environment between lightweight day and night lighting, including emissive building windows and street lamps.',inputSchema:{mode:z.enum(['day','night'])}},async({mode})=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('set_lighting_mode',{mode}),null,2)}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});

server.registerTool('traffic_status',{description:'Inspect traffic simulation state, active organic cities, moving cars, walking pedestrians and traffic signals.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('traffic_status'),null,2)}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('pedestrian_network_status',{description:'Inspect the connected pedestrian network, available shops/restaurants/homes/bus stops, current visitors, completed visits, route arrivals and crowd slowdowns.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('pedestrian_network_status'),null,2)}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('set_traffic_enabled',{description:'Enable or pause all organic city traffic and pedestrian movement without deleting vehicles, pedestrians or traffic signals.',inputSchema:{enabled:z.boolean()}},async({enabled})=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('set_traffic_enabled',{enabled}),null,2)}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});

server.registerTool('create_terrain',{description:'Create the existing editable procedural terrain in the active scene.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('create_terrain'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('create_building',{description:'Generate a detailed procedural building.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('create_building'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('create_forest',{description:'Generate the existing low-poly forest in the active scene.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('create_forest'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('select_object',{description:'Select a scene object by exact name or zero-based top-level index.',inputSchema:{name:z.string().optional(),index:z.number().int().nonnegative().optional()}},async(args)=>{
  if(!args.name&&args.index===undefined)return {isError:true,content:[{type:'text',text:'Provide name or index'}]};
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('select_object',args))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
const vector=z.object({x:z.number().optional(),y:z.number().optional(),z:z.number().optional()}).strict();
server.registerTool('transform_selected',{description:'Set position, rotation (radians), and/or scale for the selected object.',inputSchema:{position:vector.optional(),rotation:vector.optional(),scale:vector.optional()}},async(args)=>{
  if(!args.position&&!args.rotation&&!args.scale)return {isError:true,content:[{type:'text',text:'Provide position, rotation or scale'}]};
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('transform_selected',args))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('save_project',{description:'Save the current scene as a native OMNI project JSON download.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('save_project'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('export_glb',{description:'Export the current scene as a binary GLB download.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('export_glb'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});

server.registerTool('duplicate_selected',{description:'Duplicate the selected scene object, including its mesh geometry and materials, and select the copy.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('duplicate_selected'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('rename_selected',{description:'Rename the currently selected scene object. Names are unique and limited to 64 characters.',inputSchema:{name:z.string().min(1).max(64)}},async(args)=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('rename_selected',args))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('set_material_color',{description:'Set the color of all color-capable materials on the selected object using a six-digit hexadecimal color.',inputSchema:{color:z.string().regex(/^#?(?:[0-9a-fA-F]{6})$/)}},async(args)=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('set_material_color',args))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});


server.registerTool('set_material_preset',{description:'Apply a lightweight procedural material preset to every mesh of the selected object.',inputSchema:{preset:z.enum(['wood','concrete','metal','glass','grass','asphalt'])}},async({preset})=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('set_material_preset',{preset}))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});
server.registerTool('set_material_properties',{description:'Set selected-object material roughness and/or metalness. Each value must be between 0 and 1.',inputSchema:{roughness:z.number().min(0).max(1).optional(),metalness:z.number().min(0).max(1).optional()}},async(args)=>{
  if(args.roughness===undefined&&args.metalness===undefined)return {isError:true,content:[{type:'text',text:'Provide roughness or metalness'}]};
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('set_material_properties',args))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});

server.registerTool('delete_selected',{description:'Delete the currently selected object and dispose its GPU resources.',inputSchema:empty},async()=>{
  try{return {content:[{type:'text',text:JSON.stringify(await callStudio('delete_selected'))}]};}
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
});

process.stderr.write('OMNI 3D Studio MCP bridge listening on ws://'+HOST+':'+PORT+'\\n');
const transport=new StdioServerTransport();
await server.connect(transport);
