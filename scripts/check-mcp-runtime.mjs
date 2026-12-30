import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';

const child=spawn(process.execPath,['mcp/server.js'],{stdio:['pipe','pipe','pipe']});
const lines=createInterface({input:child.stdout});
const pending=new Map();
let stderr='';
child.stderr.setEncoding('utf8');
child.stderr.on('data',chunk=>{stderr+=chunk;});
lines.on('line',line=>{
  let message;try{message=JSON.parse(line);}catch{return;}
  if(message.id!==undefined&&pending.has(message.id)){
    const task=pending.get(message.id);pending.delete(message.id);clearTimeout(task.timer);
    if(message.error)task.reject(new Error(message.error.message||'MCP request failed'));
    else task.resolve(message.result);
  }
});
let nextId=0;
const newline=String.fromCharCode(10);
function request(method,params={}){
  const id=++nextId;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Timed out waiting for MCP '+method+'. '+stderr));},8000);
    pending.set(id,{resolve,reject,timer});
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+newline);
  });
}
function notify(method,params={}){child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params})+newline);}
try{
  const initialized=await request('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'omni-mcp-runtime-check',version:'1.0.0'}});
  assert.equal(initialized.serverInfo?.name,'omni-3d-studio','Unexpected MCP server identity');
  notify('notifications/initialized');
  const listed=await request('tools/list');
  const names=new Set((listed.tools||[]).map(tool=>tool.name));
  const expected=['studio_status','add_primitive','add_library_asset','create_procedural_city','create_organic_city','traffic_status','pedestrian_network_status','set_traffic_enabled','set_lighting_mode','create_terrain','create_building','create_forest','select_object','transform_selected','save_project','export_glb','duplicate_selected','rename_selected','set_material_color','set_material_preset','set_material_properties','delete_selected'];
  for(const name of expected)assert.ok(names.has(name),'MCP server did not register '+name);
  console.log('MCP runtime handshake passed; '+names.size+' tools registered.');
}catch(error){console.error(error);process.exitCode=1;}
finally{
  for(const task of pending.values())clearTimeout(task.timer);pending.clear();
  child.kill('SIGTERM');
  await new Promise(resolve=>{
    if(child.exitCode!==null||child.signalCode!==null)return resolve();
    child.once('exit',resolve);
    const force=setTimeout(()=>{child.kill('SIGKILL');resolve();},1500);force.unref();
  });
}
