# Nova Engine v1.0 development branch

TypeScript-first 2D Canvas HTML5 engine and browser editor. This repository contains an actively developed prototype, not a certified game runtime.

## Engine features

- Canvas 2D renderer with device-pixel-ratio scaling, layer ordering, opacity, image sprites, and inherited parent transforms.
- Scene graph with parent validation, hierarchy-aware rendering, JSON serialization, and loading.
- Game objects with position, rotation, scale, render settings, and static/dynamic body properties.
- Fixed-step simulation, gravity, shape-aware circle/circle and circle/rectangle collision checks, rectangle AABB checks, basic impulse response, world-space integration for parented bodies, and hierarchy self-collision filtering.
- Keyboard and pointer input with pressed/released frame states.
- Tween animation system and Web Audio manager.
- Image/audio file import primitives and image assignment in the editor.
- YouTube Playables adapter for readiness, pause/resume, audio settings, and cloud save.
- Scene JSON and standalone HTML **visual preview** export.
- Vitest regression tests for scene graph invariants and core collision cases.

## Run and validate

Requires Node.js 22.12+.

```sh
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## Editor

Create rectangles and circles, edit transforms/physics/render settings, import image/audio files, assign images to objects, save scenes locally or as JSON, load scene JSON, and export a standalone HTML preview.

## YouTube Playables

The SDK script is loaded before game code. The adapter uses the Playables SDK when available and falls back to browser local storage for local preview. Validate with the official YouTube Playables Test Suite before submission. Passing local CI does not certify platform compatibility.

## Current limitations / acceptance scope

- Physics is intentionally 2D and basic: rectangle contacts use axis-aligned bounds; rotated-rectangle/polygon SAT, joints, continuous collision detection, friction, and a broad-phase spatial index are not implemented.
- Parent transforms are inherited by rendering and exposed through world-transform helpers; the editor supports selecting a parent, but not drag-and-drop hierarchy management. Rotated rectangles still use conservative AABB collision bounds, and nested non-uniform scaling plus rotation cannot represent shear.
- Animation currently provides tweens, not a full sprite-sheet/timeline editor.
- Asset import is a browser-session workflow with image assignment and audio preview; project manifests, persistent binary asset storage, asset packing, and export-time binary asset embedding are not complete.
- The HTML exporter is a static scene visual preview. It does not bundle the engine runtime, physics, input, animation, audio, or imported image binaries into a distributable game.
- Playables SDK lifecycle and cloud-save calls require validation in the official runtime and test suite. No certification or acceptance is claimed.

The regression suite covers selected invariants and collision cases, not every browser, device, input, or game scenario. Treat this as a sample/prototype until the remaining workflows and platform checks are completed.
