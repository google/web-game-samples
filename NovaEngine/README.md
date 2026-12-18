# Nova Engine v1.0 development branch

A TypeScript-first 2D Canvas HTML5 engine and browser editor.

## Included engine systems
- Canvas renderer with DPR scaling, layer ordering, opacity and image rendering
- Scene graph with parent validation, JSON serialization and loading
- Game objects with transforms, render settings and dynamic/static body properties
- Fixed-step simulation, gravity, AABB collision detection and basic impulse response
- Keyboard and pointer input with pressed/released frame states
- Tween animation system and Web Audio manager
- Image/audio asset import primitives
- YouTube Playables adapter for readiness, pause/resume, audio settings and cloud save
- Scene JSON and standalone HTML preview export

## Run
Requires Node.js 20+.
```sh
npm install
npm run dev
npm run typecheck
npm run build
```

## YouTube Playables
The SDK script is loaded before editor/game code. The adapter calls documented APIs when the SDK is present and falls back safely in local preview. Google documents that the SDK is a no-op locally; validate using the official Playables Test Suite. This repository sample is not certified or guaranteed accepted.

## Export
Use **Export Scene JSON** for editable scene data or **Export HTML Preview** for a self-contained visual preview. The latter is a lightweight scene renderer, not a full distributable engine bundle; use the Vite production build for a compiled web app.

## Known limitations
This is a substantial prototype upgrade, not a commercial-grade engine. Collision geometry currently uses AABB bounds for both shape types; advanced polygon/circle narrow-phase, joints, particle systems, full sprite timelines, asset packing and automated browser integration tests remain future work. The Playables developer program is early access and certification/submission is separate from code integration.
