# OMNI 3D Studio — MCP connection

OMNI exposes the same scene tools through two MCP transports: local stdio for desktop clients, and authenticated Streamable HTTP for remote clients such as ChatGPT custom MCP connections on supported workspaces. Both transports control the Studio through a loopback-only WebSocket bridge.

## Requirements
- Node.js 20 or newer.
- Install dependencies in the project root: `npm install`.
- Start the editor locally: `npm run dev`, then open `http://localhost:5173`.
- Keep that browser tab open.
- In a second terminal, start the MCP process with `npm run mcp`. MCP messages use stdio; the local browser bridge listens only on `127.0.0.1:8765`.

## MCP client configuration
For an MCP client that supports local stdio servers, configure the command as:
```json
{
  "mcpServers": {
    "omni-3d-studio": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/OMNI-3D-Studio/mcp/server.js"],
      "cwd": "/ABSOLUTE/PATH/TO/OMNI-3D-Studio"
    }
  }
}
```
Use the absolute path to this repository on your device. Start the editor separately with `npm run dev`.

## Available AI tools
- `studio_status`: inspect scene objects and selection.
- `add_primitive`: add a box, sphere or cylinder.
- `add_library_asset`: add a bundled CC0 asset (house, car, tree, road, light, crosswalk, shop, restaurant, bench, bin, traffic, bus).
- `create_procedural_city`: the original compact fixed-grid generator.
- `create_organic_city`: seeded organic arterial/local streets with 6–18 editable buildings; accepts `seed` (0–2147483647), `density` (1–3), and `buildingCount` (6–18).
- `create_terrain`, `create_building`, `create_forest`.
- `traffic_status`: inspect active organic city traffic, vehicle, pedestrian, protected-crossing and signal counts, including pedestrian graph sizes.
- `pedestrian_network_status`: inspect connected sidewalk/crosswalk graph nodes and edges, active route walkers, activity destinations by type, current visitors, destination arrivals, completed visits, protected crossings, and crowd slowdowns.
- `set_traffic_enabled`: pause or resume vehicle and pedestrian movement without deleting scene objects.
- `set_lighting_mode`: switch the Studio between `day` and `night` lighting; affects window and street-lamp emissive materials.
- `select_object`, `transform_selected`, `duplicate_selected`, `rename_selected`, `set_material_color`, `set_material_preset`, `set_material_properties`, `delete_selected`.
- `duplicate_selected` makes an independent mesh/material copy and selects it. `rename_selected` enforces unique names. `set_material_color` accepts a six-digit hex color such as `#33aaff`. `set_material_preset` applies one of six lightweight procedural presets (wood, concrete, metal, glass, grass, asphalt). `set_material_properties` accepts roughness and/or metalness values from 0 to 1.
- `save_project` downloads the native OMNI project JSON; `export_glb` downloads the current scene as GLB.

## Safety and current limits
Organic cities include a lightweight traffic simulation: cars approach marked stop lines, brake and wait during red or yellow, accelerate on green, and maintain a minimum following distance. Four low-poly pedestrians follow a connected sidewalk graph spanning main and local streets. The graph joins near-perpendicular sidewalk junctions with short connectors and attaches marked zebra crossings only to their matching sidewalks. Generated blocks expose simple shop, restaurant and home destinations, with bus stops distributed along the main streets. Destination points snap to the nearest sidewalk node and appear as lightweight sign markers for public places. Organic shops and restaurants now receive deterministic, type-specific storefront glazing, striped canopies and signage; restaurants also get a small menu board, while homes receive entrance lamps and planters. Pedestrians select a destination, follow shortest-path routes, pause briefly at the destination, then choose another activity. Route choice adds a light congestion penalty so a crowded segment can be avoided. Walkers following the same segment slow down when another pedestrian is too close. Crossing edges remain locked until their dedicated all-red vehicle interval, when both vehicle directions are stopped; horizontal and vertical crossing windows are separate and never overlap. A day/night switch changes ambient and directional lighting and enables emissive building windows and street-lamp bulbs; these are emissive visual effects rather than per-lamp dynamic point lights. Traffic lights cycle through red, yellow and green. Saved projects retain the selected environment mode. Vehicle and pedestrian movement can be paused from the editor or through MCP; saved projects retain routes, positions, speeds and animation phase. This is a low-cost kinematic simulation with a compact, signal-gated pedestrian route graph; it is not full vehicle physics or collision dynamics.
 
The bridge binds to loopback only and accepts browser connections only from localhost or the Capacitor local origin. It does not expose a public network listener, execute shell commands, read arbitrary files, or accept arbitrary JavaScript. AI tools can only invoke the explicit scene actions listed above. Deleting affects only the selected scene object. MCP control currently requires the Studio and MCP server to run on the same device; hosted HTTPS control is not enabled by this local bridge.


## Remote MCP connection (ChatGPT / HTTPS tunnel)

The remote server uses MCP Streamable HTTP at `/mcp`. It is a separate process mode; do not run `npm run mcp` and `npm run mcp:remote` at the same time because both claim the local Studio bridge port.

1. Install Node.js 20+ and project dependencies, then open the OMNI 3D Studio APK or local editor and keep it open.
2. In Termux or the same machine, create a private token and export it (never paste it into ChatGPT messages or commit it):
   ```bash
   export OMNI_MCP_TOKEN="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))')"
   export OMNI_MCP_HOST=127.0.0.1
   export OMNI_MCP_PORT=8787
   export OMNI_MCP_ALLOWED_HOSTS=localhost,127.0.0.1
   npm run mcp:remote
   ```
3. Keep the process running. It listens at `http://127.0.0.1:8787/mcp`; the WebSocket bridge remains on loopback port 8765 and is never exposed publicly.
4. In ChatGPT, use a supported workspace's custom MCP connection and select an available Secure MCP Tunnel for the local endpoint, or configure a public HTTPS reverse proxy that forwards to this endpoint. Enter the bearer token as the server's authentication credential. If the tunnel sends an `Origin` header, add its exact origin to `OMNI_MCP_ALLOWED_ORIGINS` before restarting.

### Security requirements and deployment notes
- Remote mode refuses to start without `OMNI_MCP_TOKEN` (minimum 32 bytes). Generate a new secret for each deployment and rotate it if it is exposed.
- Host headers are checked against `OMNI_MCP_ALLOWED_HOSTS`; origins are rejected unless explicitly listed in `OMNI_MCP_ALLOWED_ORIGINS`. Requests without an Origin header are accepted for server-to-server MCP clients.
- The HTTP server binds to `127.0.0.1` by default. For a managed HTTPS host, set `OMNI_MCP_HOST=0.0.0.0` only behind its TLS reverse proxy and explicitly set `OMNI_MCP_ALLOWED_HOSTS` to that service's hostname.
- The endpoint exposes scene-editing tools, including object deletion and transforms. Give the connector only to trusted users and review ChatGPT's action confirmations.
- `GET /health` is a minimal health check. All MCP tools and protocol requests require bearer authentication.
- The current remote process and Studio must run on the same device or private host. The endpoint does not turn the Android app into a public cloud service by itself.
