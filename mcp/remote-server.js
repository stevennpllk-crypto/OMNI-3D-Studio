#!/usr/bin/env node
import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createOmniMcpServer } from './tools.js';

const BRIDGE_HOST='127.0.0.1';
const BRIDGE_PORT=Number(process.env.OMNI_STUDIO_BRIDGE_PORT||8765);
const HOST=process.env.OMNI_MCP_HOST||'127.0.0.1';
const PORT=Number(process.env.OMNI_MCP_PORT||process.env.PORT||8787);
const TOKEN=process.env.OMNI_MCP_TOKEN||'';
const MAX_BODY_BYTES=1024*1024;
const pending=new Map();
let browser=null;

function csvSet(value){
  return new Set(String(value||'').split(',').map(item=>item.trim().toLowerCase()).filter(Boolean));
}
function hostnameFromHeader(value){
  if(typeof value!=='string'||!value)return '';
  try{return new URL('http://'+value).hostname.toLowerCase().replace(/^\[|\]$/g,'');}
  catch{return '';}
}
const defaultHosts=new Set(['localhost','127.0.0.1','::1']);
const allowedHosts=process.env.OMNI_MCP_ALLOWED_HOSTS?csvSet(process.env.OMNI_MCP_ALLOWED_HOSTS):defaultHosts;
const allowedOrigins=csvSet(process.env.OMNI_MCP_ALLOWED_ORIGINS);
const isLoopback=['127.0.0.1','localhost','::1'].includes(HOST.toLowerCase());

function validateConfiguration(){
  if(!Number.isInteger(PORT)||PORT<0||PORT>65535)throw new Error('OMNI_MCP_PORT must be an integer between 0 and 65535.');
  if(!Number.isInteger(BRIDGE_PORT)||BRIDGE_PORT<1||BRIDGE_PORT>65535)throw new Error('OMNI_STUDIO_BRIDGE_PORT must be between 1 and 65535.');
  if(!TOKEN||Buffer.byteLength(TOKEN,'utf8')<32)throw new Error('Set OMNI_MCP_TOKEN to a random secret of at least 32 bytes before starting the remote MCP server.');
  if(!allowedHosts.size)throw new Error('OMNI_MCP_ALLOWED_HOSTS must contain at least one host.');
  if(!isLoopback&&!process.env.OMNI_MCP_ALLOWED_HOSTS)throw new Error('A non-loopback bind requires an explicit OMNI_MCP_ALLOWED_HOSTS allowlist.');
}
function authorized(req){
  const header=req.headers.authorization||'';
  const prefix='Bearer ';
  if(!header.startsWith(prefix))return false;
  const supplied=Buffer.from(header.slice(prefix.length),'utf8');
  const expected=Buffer.from(TOKEN,'utf8');
  return supplied.length===expected.length&&timingSafeEqual(supplied,expected);
}
function originAllowed(req){
  const origin=req.headers.origin;
  if(!origin)return true; // Server-to-server MCP clients commonly omit Origin.
  try{return allowedOrigins.has(new URL(origin).origin.toLowerCase());}
  catch{return false;}
}
function hostAllowed(req){
  return allowedHosts.has(hostnameFromHeader(req.headers.host));
}
function sendJson(res,status,payload,extraHeaders={}){
  const body=JSON.stringify(payload);
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','content-length':Buffer.byteLength(body),...extraHeaders});
  res.end(body);
}
async function readJsonBody(req){
  const contentType=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
  if(contentType!=='application/json')throw Object.assign(new Error('Content-Type must be application/json.'),{status:415});
  const chunks=[];let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>MAX_BODY_BYTES)throw Object.assign(new Error('MCP request body is too large.'),{status:413});
    chunks.push(chunk);
  }
  const raw=Buffer.concat(chunks).toString('utf8');
  try{return JSON.parse(raw);}
  catch{throw Object.assign(new Error('MCP request body must contain valid JSON.'),{status:400});}
}

// Refuse unsafe remote configurations before opening either listener.
validateConfiguration();

// Keep the app bridge loopback-only; only authenticated MCP HTTP requests are remotely reachable.
const wss=new WebSocketServer({host:BRIDGE_HOST,port:BRIDGE_PORT,maxPayload:1024*1024,verifyClient:({origin},done)=>{
  let localOrigin=false;
  try{const parsed=new URL(origin);localOrigin=['http:','https:'].includes(parsed.protocol)&&['localhost','127.0.0.1'].includes(parsed.hostname);}
  catch{}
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
wss.on('error',error=>process.stderr.write('OMNI MCP bridge error: '+error.message+'\n'));

function callStudio(action,args={}){
  if(!browser||browser.readyState!==WebSocket.OPEN)throw new Error('OMNI Studio is not connected. Open the OMNI 3D Studio APK or local editor and keep it active.');
  return new Promise((resolve,reject)=>{
    const id=randomUUID();
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Studio did not respond within 20 seconds'));},20000);
    pending.set(id,{resolve,reject,timer});
    browser.send(JSON.stringify({type:'command',id,action,args}),error=>{
      if(error){clearTimeout(timer);pending.delete(id);reject(error);}
    });
  });
}
function corsHeaders(origin){
  if(!origin)return {};
  return {
    'access-control-allow-origin':origin,
    'access-control-allow-methods':'POST, GET, DELETE, OPTIONS',
    'access-control-allow-headers':'Authorization, Content-Type, Accept, MCP-Protocol-Version, Last-Event-ID',
    'access-control-expose-headers':'MCP-Session-Id, MCP-Protocol-Version',
    'vary':'Origin'
  };
}
async function handleMcp(req,res){
  if(!hostAllowed(req)){sendJson(res,403,{error:'Host is not allowed.'});return;}
  if(!originAllowed(req)){sendJson(res,403,{error:'Origin is not allowed.'});return;}
  const origin=req.headers.origin;
  const cors=corsHeaders(origin);
  if(req.method==='OPTIONS'){
    res.writeHead(204,cors);res.end();return;
  }
  if(req.url==='/health'&&req.method==='GET'){
    sendJson(res,200,{ok:true,service:'omni-3d-studio-mcp',transport:'streamable-http'},cors);
    return;
  }
  if(req.url!=='/mcp'){sendJson(res,404,{error:'Not found.'},cors);return;}
  if(!authorized(req)){
    sendJson(res,401,{error:'Bearer token required.'},{...cors,'www-authenticate':'Bearer realm="OMNI 3D Studio MCP"'});
    return;
  }
  if(!['POST','GET','DELETE'].includes(req.method)){
    res.writeHead(405,{'allow':'POST, GET, DELETE',...cors});res.end();return;
  }
  let body;
  if(req.method==='POST'){
    try{body=await readJsonBody(req);}
    catch(error){sendJson(res,error.status||400,{error:error.message},cors);return;}
  }
  for(const [name,value] of Object.entries(cors))res.setHeader(name,value);
  const server=createOmniMcpServer(callStudio);
  const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
  try{
    await server.connect(transport);
    await transport.handleRequest(req,res,body);
  }catch(error){
    process.stderr.write('OMNI remote MCP request error: '+error.message+'\n');
    if(!res.headersSent)sendJson(res,500,{error:'MCP request failed.'},cors);
    else if(!res.writableEnded)res.end();
  }finally{
    try{await server.close();}catch{}
  }
}

const httpServer=createServer((req,res)=>{void handleMcp(req,res).catch(error=>{
  process.stderr.write('OMNI remote MCP handler error: '+error.message+'\n');
  if(!res.headersSent)sendJson(res,500,{error:'Internal server error.'});
  else if(!res.writableEnded)res.end();
});});
httpServer.headersTimeout=15000;
httpServer.requestTimeout=30000;
httpServer.keepAliveTimeout=5000;
httpServer.listen(PORT,HOST,()=>{
  const address=httpServer.address();
  process.stderr.write('OMNI_MCP_READY '+JSON.stringify({host:HOST,port:address.port,path:'/mcp',bridgeHost:BRIDGE_HOST,bridgePort:BRIDGE_PORT})+'\n');
});

async function shutdown(){
  for(const task of pending.values()){clearTimeout(task.timer);task.reject(new Error('MCP server is shutting down.'));}
  pending.clear();
  for(const client of wss.clients)client.close(1001,'Server shutdown');
  await new Promise(resolve=>httpServer.close(resolve));
  await new Promise(resolve=>wss.close(resolve));
}
process.once('SIGINT',()=>{void shutdown().finally(()=>process.exit(0));});
process.once('SIGTERM',()=>{void shutdown().finally(()=>process.exit(0));});
