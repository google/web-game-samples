# Nova Engine v1.0 development branch

TypeScript-first 2D Canvas HTML5 engine and browser editor. This repository contains an actively developed prototype, not a certified game runtime.

## Engine features

- Canvas 2D renderer with device-pixel-ratio scaling, layer ordering, opacity, image sprites, and inherited parent transforms.
- Scene graph with parent validation, hierarchy-aware rendering, JSON serialization, and loading.
- Game objects with position, rotation, scale, render settings, and static/dynamic body properties.
- Fixed-step simulation, gravity, shape-aware circle/circle and circle/rectangle collision checks, rectangle AABB checks, basic impulse response, world-space integration for parented bodies, and hierarchy self-collision filtering.
- Keyboard and pointer input with pressed/released frame states.
- Tween animation system and Web Audio manager.
- Image/audio import with validation, asset removal, image assignment, audio preview, and portable project JSON manifests containing embedded binary asset data.
- YouTube Playables adapter for readiness, pause/resume, audio settings, and cloud save.
- Portable project JSON export/import with embedded image/audio files, and a standalone playable HTML runtime export with Canvas rendering, hierarchy transforms, fixed-step physics, keyboard/touch controls, audio assets, and Playables lifecycle integration.
- Vitest regression tests for scene graphs, physics, animation, assets, project export, input lifecycle, and Playables SDK behavior.

## Run and validate

Requires Node.js 22.12+.

```sh
npm install
npm run dev
npm audit --audit-level=moderate
npm run typecheck
npm test
npm run build
npm run check:bundle
```

## Gameplay quickstart

See [examples/basic-game.ts](./examples/basic-game.ts) for a typed game entry point demonstrating scene creation, player input, physics collision callbacks, and a looping animation track.

## Editor

Create rectangles and circles, edit transforms/physics/render settings, build parent-child hierarchies, import image/audio files, assign images to objects, preview audio, author persistent looping/ping-pong property tracks, save/load portable project JSON, and export a standalone playable HTML file. Imported assets are limited to less than 30 MiB each and 100 MiB total per project.

## YouTube Playables

The SDK script is loaded before game code. The adapter uses the Playables SDK when available and falls back to browser local storage for local preview. See [PLAYABLES_VALIDATION.md](./PLAYABLES_VALIDATION.md) for the implemented integration rules and required official SDK Test Suite steps. Passing local CI does not certify platform compatibility.

## Current limitations / acceptance scope

- Physics is intentionally 2D and basic: rectangle contacts use axis-aligned bounds and a uniform-grid broad-phase; rotated-rectangle/polygon SAT, joints, continuous collision detection, and friction are not implemented.
- Parent transforms are inherited by rendering and exposed through world-transform helpers; the editor supports selecting a parent, but not drag-and-drop hierarchy management. Rotated rectangles still use conservative AABB collision bounds, and nested non-uniform scaling plus rotation cannot represent shear.
- Animation supports persistent per-object property tracks, easing, delay, looping, ping-pong, and cancellation; a visual keyframe/sprite-sheet timeline editor is not implemented.
- Project manifests embed imported image/audio bytes in portable JSON; assets are not stored in a persistent project database or compressed. The standalone exporter embeds assets as data URIs in one HTML file, caps raw embedded assets at 20 MiB before base64 expansion, and enforces a final file size below 30 MiB.
- The standalone exporter includes a generic first-dynamic-object controller and runtime physics; it does not serialize arbitrary user-authored TypeScript behavior scripts or custom game logic. Add a game-specific entry point for custom mechanics.
- Playables SDK lifecycle and cloud-save calls require validation in the official runtime and test suite. No certification or acceptance is claimed.

The regression suite covers selected invariants and collision cases, not every browser, device, input, or game scenario. Treat this as a sample/prototype until the remaining workflows and platform checks are completed.
