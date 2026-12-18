import { describe, expect, it } from "vitest";
import { GameObject } from "../src/engine/core/GameObject";
import { Scene } from "../src/engine/core/Scene";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";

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

  it("rejects self-parenting and hierarchy cycles", () => {
    const scene = new Scene();
    const a = scene.add(new GameObject("A"));
    const b = scene.add(new GameObject("B"));
    expect(() => scene.setParent(a.id, a.id)).toThrow();
    scene.setParent(b.id, a.id);
    expect(() => scene.setParent(a.id, b.id)).toThrow();
  });

  it("detaches children when a parent is removed", () => {
    const scene = new Scene();
    const parent = scene.add(new GameObject("Parent"));
    const child = scene.add(new GameObject("Child"));
    scene.setParent(child.id, parent.id);
    scene.remove(parent.id);
    expect(child.parentId).toBeNull();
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

    scene.add(a);\n    scene.add(b);\n    const collisions = world.step(scene, 1 / 60);
    expect(collisions).toHaveLength(1);
    expect(a.position.x).toBeLessThan(0);
    expect(b.position.x).toBeGreaterThan(15);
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
