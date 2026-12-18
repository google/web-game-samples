import { describe, expect, it } from "vitest";
import { GameObject } from "../src/engine/core/GameObject";
import { Scene } from "../src/engine/core/Scene";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";
import { AnimationSystem } from "../src/engine/animation/AnimationSystem";
import { AssetManager } from "../src/engine/assets/AssetManager";
import { SceneExporter } from "../src/engine/export/SceneExporter";
import { RuntimeExporter } from "../src/engine/export/RuntimeExporter";
import { CanvasRenderer } from "../src/engine/rendering/CanvasRenderer";

describe("Scene graph", () => {
  it("round-trips object transforms and parent relationships", () => {
    const scene = new Scene("Regression");
    const parent = new GameObject("Parent");
    parent.position.set(12, -4);
    const child = new GameObject("Child");
    child.position.set(3, 8);
    scene.add(parent);
    scene.add(child);
    scene.setParent(child.id, parent.id);

    const restored = Scene.deserialize(scene.serialize());
    expect(restored.name).toBe("Regression");
    expect(restored.find(parent.id)?.position.x).toBe(12);
    expect(restored.find(child.id)?.parentId).toBe(parent.id);
  });

  it("round-trips validated animation tracks", () => {
    const scene = new Scene("Animated");
    const object = scene.add(new GameObject("Mover"));
    object.animationTracks.push({
      property: "x", from: 0, to: 100, duration: 2, delay: .5,
      loop: true, pingPong: true, easing: "easeInOut",
    });
    const restored = Scene.deserialize(scene.serialize());
    expect(restored.find(object.id)?.animationTracks[0]).toEqual(object.animationTracks[0]);
    const invalid = JSON.parse(scene.serialize());
    invalid.objects[0].animationTracks[0].duration = 0;
    expect(() => Scene.deserialize(JSON.stringify(invalid))).toThrow(/invalid object/);
  });

  it("rejects malformed scene data and missing parent references", () => {
    const invalid = JSON.stringify({
      version: 1,
      name: "Invalid",
      objects: [{
        id: "one", name: "One", x: 0, y: 0, scaleX: 1, scaleY: 1,
        rotation: 0, color: "#fff", width: 10, height: 10, radius: 5,
        visible: true, shape: "rect", parentId: "missing", layer: 0,
        staticBody: true, mass: 1, restitution: 0,
      }],
    });
    expect(() => Scene.deserialize(invalid)).toThrow();
    expect(() => Scene.deserialize("{not-json")).toThrow();

    const broken = new Scene();
    const orphan = broken.add(new GameObject("Orphan"));
    orphan.parentId = "missing-parent";
    expect(() => broken.serialize()).toThrow(/missing parent/);

    const cyclic = new Scene();
    const first = cyclic.add(new GameObject("First"));
    const second = cyclic.add(new GameObject("Second"));
    first.parentId = second.id;
    second.parentId = first.id;
    expect(() => cyclic.serialize()).toThrow(/cycle/);
  });

  it("rejects self-parenting and hierarchy cycles", () => {
    const scene = new Scene();
    const a = scene.add(new GameObject("A"));
    const b = scene.add(new GameObject("B"));
    expect(() => scene.setParent(a.id, a.id)).toThrow();
    scene.setParent(b.id, a.id);
    expect(() => scene.setParent(a.id, b.id)).toThrow();
  });

  it("computes world transforms and preserves them when reparenting", () => {
    const scene = new Scene();
    const parent = scene.add(new GameObject("Parent"));
    parent.position.set(100, 100);
    parent.rotation = 90;
    parent.scale.set(2, 2);
    const child = scene.add(new GameObject("Child"));
    child.position.set(10, 0);
    scene.setParent(child.id, parent.id, false);

    const world = scene.getWorldTransform(child.id);
    expect(world.x).toBeCloseTo(100);
    expect(world.y).toBeCloseTo(120);
    scene.setWorldPosition(child.id, 100, 130);
    expect(scene.getWorldTransform(child.id).y).toBeCloseTo(130);

    const otherParent = scene.add(new GameObject("Other Parent"));
    otherParent.position.set(-40, 15);
    const before = scene.getWorldTransform(child.id);
    scene.setParent(child.id, otherParent.id);
    const after = scene.getWorldTransform(child.id);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    expect(after.rotation).toBeCloseTo(before.rotation);
  });

  it("detaches children when a parent is removed", () => {
    const scene = new Scene();
    const parent = scene.add(new GameObject("Parent"));
    const child = scene.add(new GameObject("Child"));
    scene.setParent(child.id, parent.id);
    parent.position.set(20, 30);
    child.position.set(5, 7);
    const before = scene.getWorldTransform(child.id);
    scene.remove(parent.id);
    expect(child.parentId).toBeNull();
    const after = scene.getWorldTransform(child.id);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
});

describe("PhysicsWorld", () => {
  it("detects and resolves circle-circle overlap", () => {
    const scene = new Scene();
    const a = new GameObject("A");
    const b = new GameObject("B");
    a.shape = "circle";
    b.shape = "circle";
    a.radius = b.radius = 10;
    a.position.set(0, 0);
    b.position.set(15, 0);
    a.staticBody = b.staticBody = false;
    const world = new PhysicsWorld();
    world.gravityY = 0;

    scene.add(a);
    scene.add(b);
    const collisions = world.step(scene, 1 / 60);
    expect(collisions).toHaveLength(1);
    expect(a.position.x).toBeLessThan(0);
    expect(b.position.x).toBeGreaterThan(15);
  });

  it("does not simulate or collide descendants of hidden parents", () => {
    const scene = new Scene();
    const parent = scene.add(new GameObject("Hidden parent"));
    parent.visible = false;
    const child = scene.add(new GameObject("Child body"));
    child.staticBody = false;
    child.velocity.set(120, 0);
    scene.setParent(child.id, parent.id, false);
    const world = new PhysicsWorld();
    world.gravityY = 0;
    const before = scene.getWorldTransform(child.id);
    expect(world.overlaps(scene)).toEqual([]);
    expect(world.step(scene, 1 / 60)).toEqual([]);
    expect(scene.getWorldTransform(child.id).x).toBeCloseTo(before.x);
  });

  it("keeps oversized objects in the spatial-hash broadphase", () => {
    const scene = new Scene();
    const worldBounds = new GameObject("Large static region");
    worldBounds.width = 10000;
    worldBounds.height = 10000;
    const body = new GameObject("Dynamic body");
    body.staticBody = false;
    scene.add(worldBounds);
    scene.add(body);
    const world = new PhysicsWorld();
    world.gravityY = 0;
    world.broadphaseCellSize = 16;
    expect(world.overlaps(scene)).toEqual([[worldBounds.id, body.id]]);
    expect(world.step(scene, 1 / 60)).toHaveLength(1);
  });

  it("simulates dynamic children in world space", () => {
    const scene = new Scene();
    const parent = scene.add(new GameObject("Parent"));
    parent.position.set(50, 50);
    parent.rotation = 90;
    const child = scene.add(new GameObject("Child"));
    child.position.set(10, 0);
    child.staticBody = false;
    child.velocity.set(0, 60);
    scene.setParent(child.id, parent.id, false);
    const before = scene.getWorldTransform(child.id);
    const world = new PhysicsWorld();
    world.gravityY = 0;
    world.step(scene, 1 / 60);
    const after = scene.getWorldTransform(child.id);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeGreaterThan(before.y);
  });

  it("detects circle-rectangle contact and ignores separated bodies", () => {
    const scene = new Scene();
    const floor = new GameObject("Floor");
    floor.width = 100;
    floor.height = 20;
    floor.position.set(0, 0);
    const ball = new GameObject("Ball");
    ball.shape = "circle";
    ball.radius = 10;
    ball.position.set(0, 8);
    ball.staticBody = false;
    scene.add(floor);
    scene.add(ball);
    const world = new PhysicsWorld();
    world.gravityY = 0;

    expect(world.step(scene, 1 / 60)).toHaveLength(1);
    ball.position.set(200, 200);
    expect(world.step(scene, 1 / 60)).toHaveLength(0);
  });
});

describe("AnimationSystem", () => {
  it("interpolates values and completes a tween once", () => {
    const object = new GameObject("Animated");
    const animations = new AnimationSystem();
    let completed = 0;
    animations.tween(object, "x", 100, 1, { onComplete: () => completed++ });
    animations.update(0.5);
    expect(object.position.x).toBeCloseTo(50);
    expect(completed).toBe(0);
    animations.update(0.5);
    animations.update(0.5);
    expect(object.position.x).toBeCloseTo(100);
    expect(completed).toBe(1);
  });

  it("plays serialized loop and ping-pong tracks", () => {
    const scene = new Scene();
    const object = scene.add(new GameObject("Track"));
    object.animationTracks.push({
      property: "x", from: 0, to: 10, duration: .5, loop: true, pingPong: true,
    });
    const animations = new AnimationSystem();
    animations.startScene(scene);
    animations.update(.5);
    expect(object.position.x).toBeCloseTo(10);
    animations.update(.25);
    expect(object.position.x).toBeCloseTo(5);
    animations.update(.25);
    expect(object.position.x).toBeCloseTo(0);
  });

  it("replaces conflicting tweens and rejects invalid durations", () => {
    const object = new GameObject("Animated");
    const animations = new AnimationSystem();
    animations.tween(object, "x", 100, 1);
    animations.tween(object, "x", 20, 1);
    animations.update(1);
    expect(object.position.x).toBeCloseTo(20);
    expect(() => animations.tween(object, "y", 10, 0)).toThrow();
  });
});

describe("AssetManager", () => {
  it("round-trips image and audio file data in a project manifest", async () => {
    const assets = new AssetManager();
    const image = assets.importFile(new File([new Uint8Array([1, 2, 3])], "sprite.png", { type: "image/png" }));
    const audio = assets.importFile(new File([new Uint8Array([4, 5, 6])], "sound.mp3", { type: "audio/mpeg" }));
    const manifest = await assets.serialize();
    await expect(assets.serialize(5)).rejects.toThrow(/configured export\/save size limit/);

    const restored = new AssetManager();
    restored.restore(manifest);
    expect(restored.get(image.id)?.name).toBe("sprite.png");
    expect(restored.get(audio.id)?.kind).toBe("audio");
    expect(new Uint8Array(await restored.get(image.id)!.file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    assets.destroy();
    restored.destroy();
  });

  it("rejects unsupported and empty assets", () => {
    const assets = new AssetManager();
    expect(() => assets.importFile(new File([], "empty.png", { type: "image/png" }))).toThrow();
    expect(() => assets.importFile(new File(["x"], "script.js", { type: "text/javascript" }))).toThrow();
    assets.destroy();
  });
});

describe("Project export", () => {
  it("serializes a scene together with referenced assets", async () => {
    const scene = new Scene("Project");
    const object = scene.add(new GameObject("Sprite"));
    const assets = new AssetManager();
    const image = assets.importFile(new File([new Uint8Array([9, 8, 7])], "sprite.png", { type: "image/png" }));
    object.assetId = image.id;

    const project = await SceneExporter.serializeProject(scene, assets);
    expect(project.format).toBe("nova-project");
    expect(project.assets).toHaveLength(1);
    await expect(SceneExporter.serializeProject(scene, assets, 2)).rejects.toThrow(/configured export\/save size limit/);
    const restored = Scene.deserialize(JSON.stringify(project.scene));
    expect(restored.find(object.id)?.assetId).toBe(image.id);
    const invalidScene = new Scene();
    const invalidObject = invalidScene.add(new GameObject("Missing asset"));
    invalidObject.assetId = "not-in-manifest";
    await expect(SceneExporter.serializeProject(invalidScene, assets)).rejects.toThrow(/missing project asset/);
    assets.destroy();
  });
});

describe("Standalone runtime export", () => {
  it("embeds scene and assets and includes playable runtime systems", async () => {
    const scene = new Scene("Runtime");
    const player = scene.add(new GameObject("Player"));
    player.staticBody = false;
    player.animationTracks.push({ property: "x", from: 0, to: 120, duration: 1, loop: true, pingPong: true, easing: "easeInOut" });
    const assets = new AssetManager();
    const image = assets.importFile(new File([new Uint8Array([1, 2, 3])], "sprite.png", { type: "image/png" }));
    player.assetId = image.id;

    const html = await RuntimeExporter.createHtml(scene, assets, { playerId: player.id });
    expect(html).toContain("https://www.youtube.com/game_api/v1");
    expect(html).toContain("firstFrameReady");
    expect(html).toContain("gameReady");
    expect(html.indexOf("loading.remove()")).toBeLessThan(html.indexOf("sdk.game.gameReady()"));
    expect(html.indexOf("sdk.game.firstFrameReady()")).toBeLessThan(html.indexOf("sdk.game.gameReady()"));
    expect(html).toContain("onPause");
    expect(html).not.toContain("visibilitychange");
    expect(html).toContain("onResume");
    expect(html).toContain("requestAnimationFrame");
    expect(html).toContain("nova-runtime-save");
    expect(html).toContain("ArrowRight");
    expect(html).toContain("function animate(dt)");
    expect(html).toContain("animationTracks");
    expect(html).toContain("pingPong");
    expect(html).toContain("Final pause flush exceeds 64 KiB.");
    expect(html).toContain("autosaveElapsed>=30");
    expect(html).toContain("AQID");
    expect(html).toContain('"data:"+asset.mimeType+";base64,"');
    const scriptStart = html.indexOf("<script>\n") + "<script>\n".length;
    const scriptEnd = html.indexOf("<" + "/script>", scriptStart);
    const runtimeScript = html.slice(scriptStart, scriptEnd);
    expect(runtimeScript).toBeTruthy();
    expect(() => new Function(runtimeScript!)).not.toThrow();
    assets.destroy();
  });

  it("escapes script-closing payload text in exported HTML", async () => {
    const scene = new Scene();
    scene.add(new GameObject("</script><script>alert(1)</script>"));
    const html = await RuntimeExporter.createHtml(scene, new AssetManager());
    expect(html).not.toContain("</script><script>alert(1)</script>");
    expect(html).toContain("\\u003c/script\\u003e");
  });
});

describe("CanvasRenderer", () => {
  it("does not draw descendants of an invisible parent", () => {
    let fillCalls = 0;
    const context = {
      globalAlpha: 1, fillStyle: "", strokeStyle: "",
      clearRect() {}, fillRect() { fillCalls++; }, save() {}, restore() {},
      beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
      translate() {}, rotate() {}, scale() {}, drawImage() {},
    } as unknown as CanvasRenderingContext2D;
    const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
    const scene = new Scene();
    const parent = scene.add(new GameObject("Hidden"));
    parent.visible = false;
    const child = scene.add(new GameObject("Child"));
    const visible = scene.add(new GameObject("Visible root"));
    scene.setParent(child.id, parent.id, false);

    new CanvasRenderer(canvas).render(scene, 200, 100);
    expect(fillCalls).toBe(2); // Background plus the visible root only.
  });
});
