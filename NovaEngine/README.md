# Nova Engine v1.0 development branch

TypeScript-first 2D Canvas HTML5 engine and browser editor.

## Engine features
- Canvas rendering with device-pixel-ratio scaling, layer ordering, opacity and image sprites.
- Scene graph, parent validation, JSON serialization and loading.
- Game objects with transforms, render settings and static/dynamic body properties.
- Fixed-step simulation, gravity, AABB collision detection and basic impulse response.
- Keyboard and pointer input with pressed/released frame states.
- Tween animation system and Web Audio manager.
- Image/audio asset import primitives and sprite assignment in the editor.
- YouTube Playables adapter for readiness, pause/resume, audio settings and cloud save.
- Scene JSON and standalone HTML scene-preview export.

## Run
Requires Node.js 20+.
```sh
npm install
npm run dev
npm run typecheck
npm run build
```

## Editor
Create shapes, edit transforms/physics/render settings, import image/audio files, assign images to objects, save scenes locally or as JSON, load scene JSON, and export a standalone HTML preview.

## YouTube Playables
The SDK script is loaded before game code. The adapter uses documented APIs when the SDK exists and falls back in local preview. Google's SDK is a no-op locally; validate using the official Playables Test Suite. This project is not certified or guaranteed accepted.

## Limitations
This is a substantial prototype upgrade, not a commercial-grade engine. Collision geometry currently uses AABB bounds for both shape types; advanced narrow-phase circle/polygon physics, joints, particle systems, full sprite timelines, asset packing, a full project exporter and automated browser integration tests remain future work. Platform submission and certification are separate from code integration.
