import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('../mcp/server.js',import.meta.url),'utf8');
const tools=readFileSync(new URL('../mcp/tools.js',import.meta.url),'utf8');
const remote=readFileSync(new URL('../mcp/remote-server.js',import.meta.url),'utf8');
assert.match(source,/new StdioServerTransport/);
assert.match(source,/host:HOST,port:PORT/);
assert.match(source,/const allowed=!origin\|\|origin==='null'\|\|localOrigin\|\|origin==='capacitor:\/\/localhost'/);
assert.match(tools,/new McpServer/);
assert.match(remote,/StreamableHTTPServerTransport/);
assert.match(remote,/timingSafeEqual/);
assert.match(remote,/OMNI_MCP_TOKEN/);
assert.match(remote,/sessionIdGenerator:undefined/);
assert.match(remote,/hostAllowed\(req\)/);
assert.match(remote,/originAllowed\(req\)/);
assert.doesNotMatch(remote,/Access-Control-Allow-Origin.*\*/i);
for(const tool of ['studio_status','add_primitive','add_library_asset','create_procedural_city','create_organic_city','traffic_status','pedestrian_network_status','set_traffic_enabled','set_lighting_mode','create_terrain','create_building','create_forest','select_object','transform_selected','duplicate_selected','rename_selected','set_material_color','set_material_preset','set_material_properties','delete_selected','save_project','export_glb']) {
  assert.ok(tools.includes("'"+tool+"'"),'Missing MCP tool: '+tool);
}
console.log('Local and remote MCP source checks passed');
