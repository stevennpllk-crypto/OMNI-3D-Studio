import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const token='omni-test-token-'+('x'.repeat(48));
const child=spawn(process.execPath,['mcp/remote-server.js'],{
  env:{...process.env,OMNI_MCP_TOKEN:token,OMNI_MCP_HOST:'127.0.0.1',OMNI_MCP_PORT:'0',OMNI_MCP_ALLOWED_HOSTS:'127.0.0.1,localhost',OMNI_MCP_ALLOWED_ORIGINS:'https://chatgpt.com'},
  stdio:['ignore','ignore','pipe']
});
let stderr='';
child.stderr.setEncoding('utf8');
const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Remote MCP server did not start. '+stderr)),8000);
  child.stderr.on('data',chunk=>{
    stderr+=chunk;
    const match=stderr.match(/OMNI_MCP_READY (\{[^\n]+\})/);
    if(match){clearTimeout(timer);resolve(JSON.parse(match[1]));}
  });
  child.once('exit',code=>{clearTimeout(timer);reject(new Error('Remote MCP server exited early ('+code+'). '+stderr));});
});
try{
  const address=await ready;
  const base='http://127.0.0.1:'+address.port;
  const health=await fetch(base+'/health');
  assert.equal(health.status,200,'Health endpoint should respond');
  assert.equal((await health.json()).transport,'streamable-http');

  const noAuth=await fetch(base+'/mcp',{method:'POST',headers:{'content-type':'application/json','accept':'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'test',version:'1'}}})});
  assert.equal(noAuth.status,401,'MCP endpoint must reject missing bearer tokens');

  const wrongOrigin=await fetch(base+'/mcp',{method:'POST',headers:{authorization:'Bearer '+token,origin:'https://evil.example','content-type':'application/json','accept':'application/json, text/event-stream'},body:'{}'});
  assert.equal(wrongOrigin.status,403,'MCP endpoint must reject unlisted origins');

  const headers={authorization:'Bearer '+token,'content-type':'application/json','accept':'application/json, text/event-stream'};
  const initialize=await fetch(base+'/mcp',{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'omni-remote-check',version:'1.0.0'}}})});
  assert.equal(initialize.status,200,'Authorized initialize should succeed');
  const initText=await initialize.text();
  const initPayload=initText.startsWith('data:')?JSON.parse(initText.split('\n').find(line=>line.startsWith('data:')).slice(5).trim()):JSON.parse(initText);
  assert.equal(initPayload.result?.serverInfo?.name,'omni-3d-studio','Remote endpoint must expose the existing OMNI server identity');

  const listed=await fetch(base+'/mcp',{method:'POST',headers:{...headers,'mcp-protocol-version':'2025-03-26'},body:JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/list',params:{}})});
  assert.equal(listed.status,200,'Authorized tools/list should succeed');
  const listText=await listed.text();
  const listPayload=listText.startsWith('data:')?JSON.parse(listText.split('\n').find(line=>line.startsWith('data:')).slice(5).trim()):JSON.parse(listText);
  const names=new Set((listPayload.result?.tools||[]).map(tool=>tool.name));
  for(const name of ['studio_status','create_organic_city','pedestrian_network_status','export_glb','delete_selected'])assert.ok(names.has(name),'Remote endpoint must register '+name);

  console.log('Remote MCP checks passed; bearer auth, origin allowlist, Streamable HTTP handshake and '+names.size+' tools verified.');
}catch(error){
  console.error(error);
  process.exitCode=1;
}finally{
  child.kill('SIGTERM');
  await new Promise(resolve=>{
    if(child.exitCode!==null||child.signalCode!==null)return resolve();
    child.once('exit',resolve);
    const timer=setTimeout(()=>{child.kill('SIGKILL');resolve();},2000);timer.unref();
  });
}
