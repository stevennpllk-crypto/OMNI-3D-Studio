# OMNI 3D Studio

A touch-first 3D creation studio designed for Android phones, starting with lightweight devices such as Redmi A3x.

## Current MVP
- Arabic-first, responsive touch interface.
- 3D viewport with cube, sphere and cylinder creation.
- Select, move, rotate and scale objects.
- Change object color and delete objects.
- Import and export glTF Binary (.glb) scenes.
- Installable web app (PWA).
- GitHub Actions workflow to build a debug Android APK.
- Local stdio and authenticated remote Streamable HTTP MCP transports for AI-assisted scene editing.

## Run locally
```bash
npm install
npm run dev
```

## Android APK
The workflow in `.github/workflows/android-apk.yml` builds a debug APK. Open Actions and download `omni-3d-studio-debug-apk`.

## Performance
The first version uses conservative rendering settings. Sculpting, advanced materials, physics and large environments will be added after profiling on real devices.

## License
MIT

## MCP connections

- Local desktop clients: `npm run mcp` (stdio).
- Remote clients: configure a 32+ byte `OMNI_MCP_TOKEN` and allowed hosts, then run `npm run mcp:remote`. See [MCP.md](MCP.md) for Secure MCP Tunnel and HTTPS setup. The Studio must remain open on the same device.
