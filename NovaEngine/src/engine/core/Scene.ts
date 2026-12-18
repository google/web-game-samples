import { AnimationTrack, GameObject, ShapeKind } from "./GameObject";

export interface SceneObjectData {
  id: string;
  name: string;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  color: string;
  width: number;
  height: number;
  radius: number;
  visible: boolean;
  shape: ShapeKind;
  parentId: string | null;
  layer: number;
  staticBody: boolean;
  mass: number;
  restitution: number;
  opacity?: number;
  assetId?: string | null;
  velocityX?: number;
  velocityY?: number;
  accelerationX?: number;
  accelerationY?: number;
  animationTracks?: AnimationTrack[];
}

export interface SceneData {
  version: 1;
  name: string;
  objects: SceneObjectData[];
}

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const validAnimationTrack = (value: unknown): value is AnimationTrack => {
  if (!value || typeof value !== "object") return false;
  const track = value as Partial<AnimationTrack>;
  return ["x", "y", "rotation", "scaleX", "scaleY", "opacity"].includes(track.property ?? "") &&
    finite(track.from) && finite(track.to) && finite(track.duration) && track.duration > 0 &&
    (track.delay === undefined || (finite(track.delay) && track.delay >= 0)) &&
    (track.loop === undefined || typeof track.loop === "boolean") &&
    (track.pingPong === undefined || typeof track.pingPong === "boolean") &&
    (track.easing === undefined || track.easing === "linear" || track.easing === "easeInOut");
};

export class Scene {
  readonly objects: GameObject[] = [];

  constructor(public name = "Main Scene") {}

  add(object: GameObject): GameObject {
    if (this.find(object.id)) throw new Error("Object already belongs to this scene.");
    this.objects.push(object);
    return object;
  }

  remove(id: string): void {
    const index = this.objects.findIndex(object => object.id === id);
    if (index < 0) return;
    const children = this.objects
      .filter(object => object.parentId === id)
      .map(object => ({ object, world: this.getWorldTransform(object.id) }));
    this.objects.splice(index, 1);
    for (const { object, world } of children) {
      object.parentId = null;
      object.position.set(world.x, world.y);
      object.scale.set(world.scaleX, world.scaleY);
      object.rotation = world.rotation;
    }
  }

  find(id: string): GameObject | undefined {
    return this.objects.find(object => object.id === id);
  }

  setParent(childId: string, parentId: string | null, preserveWorldTransform = true): void {
    const child = this.find(childId);
    if (!child) throw new Error("Child not found.");
    if (parentId === childId) throw new Error("An object cannot parent itself.");
    if (parentId && !this.find(parentId)) throw new Error("Parent not found.");

    let parent = parentId;
    const visited = new Set<string>();
    while (parent) {
      if (parent === childId) throw new Error("Parenting would create a cycle.");
      if (visited.has(parent)) throw new Error("Existing hierarchy contains a cycle.");
      visited.add(parent);
      parent = this.find(parent)?.parentId ?? null;
    }
    const world = preserveWorldTransform ? this.getWorldTransform(childId) : null;
    const parentWorld = parentId ? this.getWorldTransform(parentId) : null;
    if (world && parentWorld && (Math.abs(parentWorld.scaleX) < 1e-8 || Math.abs(parentWorld.scaleY) < 1e-8)) {
      throw new Error("Cannot reparent beneath a zero-scale parent.");
    }
    child.parentId = parentId;
    if (world) {
      child.rotation = world.rotation - (parentWorld?.rotation ?? 0);
      child.scale.set(
        world.scaleX / (parentWorld?.scaleX ?? 1),
        world.scaleY / (parentWorld?.scaleY ?? 1),
      );
      this.setWorldPosition(childId, world.x, world.y);
    }
  }


  getWorldTransform(id: string): { x: number; y: number; scaleX: number; scaleY: number; rotation: number } {
    const object = this.find(id);
    if (!object) throw new Error("Object not found.");
    const chain: GameObject[] = [];
    const visited = new Set<string>();
    let current: GameObject | undefined = object;
    while (current) {
      if (visited.has(current.id)) throw new Error("Scene hierarchy contains a cycle.");
      visited.add(current.id);
      chain.push(current);
      if (current.parentId) {
        const parent = this.find(current.parentId);
        if (!parent) throw new Error("Scene hierarchy references a missing parent.");
        current = parent;
      } else {
        current = undefined;
      }
    }
    let result = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 };
    for (let index = chain.length - 1; index >= 0; index--) {
      const local = chain[index];
      const radians = result.rotation * Math.PI / 180;
      const offsetX = local.position.x * result.scaleX;
      const offsetY = local.position.y * result.scaleY;
      result = {
        x: result.x + offsetX * Math.cos(radians) - offsetY * Math.sin(radians),
        y: result.y + offsetX * Math.sin(radians) + offsetY * Math.cos(radians),
        scaleX: result.scaleX * local.scale.x,
        scaleY: result.scaleY * local.scale.y,
        rotation: result.rotation + local.rotation,
      };
    }
    return result;
  }

  setWorldPosition(id: string, x: number, y: number): void {
    const object = this.find(id);
    if (!object) throw new Error("Object not found.");
    if (!object.parentId) {
      object.position.set(x, y);
      return;
    }
    const parent = this.getWorldTransform(object.parentId);
    const dx = x - parent.x;
    const dy = y - parent.y;
    const radians = -parent.rotation * Math.PI / 180;
    const localX = dx * Math.cos(radians) - dy * Math.sin(radians);
    const localY = dx * Math.sin(radians) + dy * Math.cos(radians);
    if (Math.abs(parent.scaleX) < 1e-8 || Math.abs(parent.scaleY) < 1e-8) {
      throw new Error("Cannot position a child beneath a zero-scale parent.");
    }
    object.position.set(localX / parent.scaleX, localY / parent.scaleY);
  }

  serialize(): string {
    for (const object of this.objects) {
      this.getWorldTransform(object.id);
      if (object.animationTracks.length > 100 || !object.animationTracks.every(validAnimationTrack)) {
        throw new Error("Scene contains invalid animation tracks.");
      }
    }
    const data: SceneData = {
      version: 1,
      name: this.name,
      objects: this.objects.map(object => ({
        id: object.id,
        name: object.name,
        x: object.position.x,
        y: object.position.y,
        scaleX: object.scale.x,
        scaleY: object.scale.y,
        rotation: object.rotation,
        color: object.color,
        width: object.width,
        height: object.height,
        radius: object.radius,
        visible: object.visible,
        shape: object.shape,
        parentId: object.parentId,
        layer: object.layer,
        staticBody: object.staticBody,
        mass: object.mass,
        restitution: object.restitution,
        opacity: object.opacity,
        assetId: object.assetId,
        velocityX: object.velocity.x,
        velocityY: object.velocity.y,
        accelerationX: object.acceleration.x,
        accelerationY: object.acceleration.y,
        animationTracks: object.animationTracks.map(track => ({ ...track })),
      })),
    };
    return JSON.stringify(data, null, 2);
  }

  static deserialize(source: string): Scene {
    const parsed: unknown = JSON.parse(source);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid Nova scene file.");
    }
    const data = parsed as Partial<SceneData>;
    if (data.version !== 1 || !Array.isArray(data.objects) || data.objects.length > 10000) {
      throw new Error("Unsupported or invalid Nova scene file.");
    }

    const scene = new Scene(typeof data.name === "string" ? data.name : "Imported Scene");
    const ids = new Set<string>();
    for (const raw of data.objects as unknown[]) {
      if (!raw || typeof raw !== "object") throw new Error("Invalid scene object.");
      const item = raw as Partial<SceneObjectData>;
      const requiredNumbers: unknown[] = [
        item.x, item.y, item.scaleX, item.scaleY, item.rotation,
        item.width, item.height, item.radius, item.layer, item.mass, item.restitution,
      ];
      if (
        typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.name !== "string" ||
        typeof item.color !== "string" ||
        typeof item.visible !== "boolean" ||
        (item.shape !== "rect" && item.shape !== "circle") ||
        !(item.parentId === null || typeof item.parentId === "string") ||
        typeof item.staticBody !== "boolean" ||
        !requiredNumbers.every(finite) ||
        (item.opacity !== undefined && (!finite(item.opacity) || item.opacity < 0 || item.opacity > 1)) ||
        (item.assetId !== undefined && item.assetId !== null && typeof item.assetId !== "string") ||
        [item.velocityX, item.velocityY, item.accelerationX, item.accelerationY]
          .some(value => value !== undefined && !finite(value)) ||
        (item.animationTracks !== undefined &&
          (!Array.isArray(item.animationTracks) || item.animationTracks.length > 100 || !item.animationTracks.every(validAnimationTrack))) ||
        !finite(item.mass) || item.mass <= 0 || !finite(item.width) || item.width <= 0 ||
        !finite(item.height) || item.height <= 0 || !finite(item.radius) || item.radius <= 0 ||
        !finite(item.restitution) || item.restitution < 0 || item.restitution > 1
      ) {
        throw new Error("Scene contains an invalid object or non-finite transform.");
      }

      const valid = item as SceneObjectData;
      ids.add(valid.id);
      const object = new GameObject(valid.name);
      Object.defineProperty(object, "id", { value: valid.id, enumerable: true });
      object.position.set(valid.x, valid.y);
      object.scale.set(valid.scaleX, valid.scaleY);
      object.rotation = valid.rotation;
      object.color = valid.color;
      object.width = valid.width;
      object.height = valid.height;
      object.radius = valid.radius;
      object.visible = valid.visible;
      object.shape = valid.shape;
      object.parentId = valid.parentId;
      object.layer = valid.layer;
      object.staticBody = valid.staticBody;
      object.mass = valid.mass;
      object.restitution = valid.restitution;
      object.opacity = valid.opacity ?? 1;
      object.assetId = valid.assetId ?? null;
      object.velocity.set(valid.velocityX ?? 0, valid.velocityY ?? 0);
      object.acceleration.set(valid.accelerationX ?? 0, valid.accelerationY ?? 0);
      object.animationTracks = (valid.animationTracks ?? []).map(track => ({ ...track }));
      scene.add(object);
    }

    for (const object of scene.objects) {
      if (object.parentId) scene.setParent(object.id, object.parentId, false);
    }
    return scene;
  }
}
