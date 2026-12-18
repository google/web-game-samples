# Nova Engine (prototype)

Nova Engine is an experimental, TypeScript-first 2D HTML5 engine and browser editor. This sample is an independent addition to the YouTube Web Game Samples repository; it does not modify the existing engine examples.

## Run locally

Requires Node.js 20+.

```sh
cd NovaEngine
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production web build:

```sh
npm run build
npm run preview
```

## Prototype features

- Canvas 2D rendering with device-pixel-ratio scaling
- Scene and game-object model
- Visual hierarchy with object selection
- Add rectangle and circle primitives
- Inspector for name, position, rotation, scale, color and visibility
- Delete selected objects
- Keyboard input abstraction and starter AABB overlap queries

## Project layout

- `src/engine`: platform-independent scene, object, math, rendering, input and physics foundations
- `src/editor`: browser editor UI
- `src/playables`: platform adapter boundary

## YouTube Playables status

The Playables adapter is deliberately a preview stub. The prototype is **not yet an SDK-integrated or certified Playables build**. Before publishing, implement and verify the current official SDK lifecycle, loading, input, packaging and review requirements. A successful Vite build alone does not establish Playables compatibility.

## Scope

This is an early foundation, not a production-ready engine. Physics response, sprite animation, scene serialization, drag-and-drop gizmos, undo/redo, asset import, audio, export profiles and automated tests remain future work.
