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
- Portable project JSON export/import and standalone HTML **visual preview** export with embedded image sprites.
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

## Editor

Create rectangles and circles, edit transforms/physics/render settings, import image/audio files, assign images to objects, preview audio, save/load portable project JSON (scene plus embedded assets), load legacy scene JSON, and export a standalone HTML preview. Imported assets are limited to less than 30 MiB each and 100 MiB total per project.

## YouTube Playables

The SDK script is loaded before game code. The adapter uses the Playables SDK when available and falls back to browser local storage for local preview. See [PLAYABLES_VALIDATION.md](./PLAYABLES_VALIDATION.md) for the implemented integration rules and required official SDK Test Suite steps. Passing local CI does not certify platform compatibility.

## Current limitations / acceptance scope

- Physics is intentionally 2D and basic: rectangle contacts use axis-aligned bounds and a uniform-grid broad-phase; rotated-rectangle/polygon SAT, joints, continuous collision detection, and friction are not implemented.
- Parent transforms are inherited by rendering and exposed through world-transform helpers; the editor supports selecting a parent, but not drag-and-drop hierarchy management. Rotated rectangles still use conservative AABB collision bounds, and nested non-uniform scaling plus rotation cannot represent shear.
- Animation currently provides tweens, not a full sprite-sheet/timeline editor.
- Project manifests embed imported image/audio bytes in a portable JSON file, but assets are not stored in a persistent project database and are not packed or compressed. The HTML preview embeds image sprites only; it does not package audio assets.
- The HTML exporter is a static scene visual preview with embedded image sprites. It does not bundle the engine runtime, physics, input, animation, or audio into a distributable game.
- Playables SDK lifecycle and cloud-save calls require validation in the official runtime and test suite. No certification or acceptance is claimed.

The regression suite covers selected invariants and collision cases, not every browser, device, input, or game scenario. Treat this as a sample/prototype until the remaining workflows and platform checks are completed.
