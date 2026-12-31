#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'node:crypto';
import { createOmniMcpServer } from './tools.js';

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

const server=createOmniMcpServer(callStudio);

process.stderr.write('OMNI 3D Studio MCP bridge listening on ws://'+HOST+':'+PORT+'\\n');
const transport=new StdioServerTransport();
await server.connect(transport);
