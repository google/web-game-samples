import { Scene } from "../core/Scene";
import { GameObject } from "../core/GameObject";

export interface Collision {
  a: GameObject;
  b: GameObject;
  normalX: number;
  normalY: number;
  penetration: number;
}

type Manifold = Pick<Collision, "normalX" | "normalY" | "penetration">;
interface Bounds { left: number; right: number; top: number; bottom: number; }

export class PhysicsWorld {
  gravityY = 900;
  broadphaseCellSize = 128;
  onCollision?: (collision: Collision) => void;
  private previous = new Set<string>();

  step(scene: Scene, dt: number): Collision[] {
    if (!Number.isFinite(dt) || dt <= 0) return [];
    for (const object of scene.objects) {
      if (object.staticBody || !this.isEffectivelyVisible(scene, object)) continue;
      const world = scene.getWorldTransform(object.id);
      scene.setWorldPosition(
        object.id,
        world.x + object.velocity.x * dt + 0.5 * object.acceleration.x * dt * dt,
        world.y + object.velocity.y * dt + 0.5 * (this.gravityY + object.acceleration.y) * dt * dt,
      );
      object.velocity.x += object.acceleration.x * dt;
      object.velocity.y += (this.gravityY + object.acceleration.y) * dt;
    }

    const collisions: Collision[] = [];
    const active = scene.objects.filter(object => this.isEffectivelyVisible(scene, object));
    for (const [a, b] of this.candidatePairs(scene, active)) {
      if ((a.staticBody && b.staticBody) || this.isAncestor(scene, a, b) || this.isAncestor(scene, b, a)) continue;
      const manifold = this.intersect(scene, a, b);
      if (!manifold) continue;
      const collision = { a, b, ...manifold };
      collisions.push(collision);
      this.resolve(scene, a, b, manifold);
      const key = this.pairKey(a, b);
      if (!this.previous.has(key)) this.onCollision?.(collision);
    }
    this.previous = new Set(collisions.map(({ a, b }) => this.pairKey(a, b)));
    return collisions;
  }

  private candidatePairs(scene: Scene, active: GameObject[]): Array<[GameObject, GameObject]> {
    const cellSize = Number.isFinite(this.broadphaseCellSize) && this.broadphaseCellSize > 0
      ? this.broadphaseCellSize
      : 128;
    const grid = new Map<string, GameObject[]>();
    const oversized: GameObject[] = [];
    const pairs = new Map<string, [GameObject, GameObject]>();
    const indices = new Map<string, number>(active.map((object, index) => [object.id, index]));

    const addPair = (a: GameObject, b: GameObject): void => {
      if (a === b) return;
      const pair: [GameObject, GameObject] = indices.get(a.id)! < indices.get(b.id)!
        ? [a, b]
        : [b, a];
      pairs.set(this.pairKey(pair[0], pair[1]), pair);
    };

    for (const object of active) {
      const world = scene.getWorldTransform(object.id);
      let bounds: Bounds;
      if (object.shape === "circle") {
        const radius = object.radius * Math.max(Math.abs(world.scaleX), Math.abs(world.scaleY));
        bounds = { left: world.x - radius, right: world.x + radius, top: world.y - radius, bottom: world.y + radius };
      } else {
        bounds = this.bounds(scene, object);
      }
      const minX = Math.floor(bounds.left / cellSize);
      const maxX = Math.floor(bounds.right / cellSize);
      const minY = Math.floor(bounds.top / cellSize);
      const maxY = Math.floor(bounds.bottom / cellSize);
      const cellCount = (maxX - minX + 1) * (maxY - minY + 1);
      if (!Number.isFinite(cellCount) || cellCount > 256) {
        oversized.push(object);
        continue;
      }
      for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
          const key = x + ":" + y;
          const bucket = grid.get(key) ?? [];
          for (const other of bucket) addPair(other, object);
          bucket.push(object);
          grid.set(key, bucket);
        }
      }
    }

    for (const object of oversized) {
      for (const other of active) addPair(object, other);
    }
    return [...pairs.values()].sort((a, b) =>
      indices.get(a[0].id)! - indices.get(b[0].id)! ||
      indices.get(a[1].id)! - indices.get(b[1].id)!,
    );
  }

  private isEffectivelyVisible(scene: Scene, object: GameObject): boolean {
    const visited = new Set<string>();
    let current: GameObject | undefined = object;
    while (current) {
      if (!current.visible || visited.has(current.id)) return false;
      visited.add(current.id);
      if (current.parentId) {
        const parent = scene.find(current.parentId);
        if (!parent) return false;
        current = parent;
      } else current = undefined;
    }
    return true;
  }

  private isAncestor(scene: Scene, possibleParent: GameObject, child: GameObject): boolean {
    let parentId = child.parentId;
    const visited = new Set<string>();
    while (parentId) {
      if (parentId === possibleParent.id) return true;
      if (visited.has(parentId)) return false;
      visited.add(parentId);
      parentId = scene.find(parentId)?.parentId ?? null;
    }
    return false;
  }

  private pairKey(a: GameObject, b: GameObject): string {
    return [a.id, b.id].sort().join(":");
  }

  private bounds(scene: Scene, object: GameObject): Bounds {
    const world = scene.getWorldTransform(object.id);
    const angle = world.rotation * Math.PI / 180;
    const cosine = Math.abs(Math.cos(angle));
    const sine = Math.abs(Math.sin(angle));
    const halfWidth = object.width * Math.abs(world.scaleX) / 2;
    const halfHeight = object.height * Math.abs(world.scaleY) / 2;
    const extentX = cosine * halfWidth + sine * halfHeight;
    const extentY = sine * halfWidth + cosine * halfHeight;
    return {
      left: world.x - extentX,
      right: world.x + extentX,
      top: world.y - extentY,
      bottom: world.y + extentY,
    };
  }

  private intersect(scene: Scene, a: GameObject, b: GameObject): Manifold | null {
    const aw = scene.getWorldTransform(a.id);
    const bw = scene.getWorldTransform(b.id);
    const aCircle = a.shape === "circle";
    const bCircle = b.shape === "circle";
    const ar = a.radius * Math.max(Math.abs(aw.scaleX), Math.abs(aw.scaleY));
    const br = b.radius * Math.max(Math.abs(bw.scaleX), Math.abs(bw.scaleY));

    if (aCircle && bCircle) {
      const dx = bw.x - aw.x;
      const dy = bw.y - aw.y;
      const distanceSquared = dx * dx + dy * dy;
      const radii = ar + br;
      if (distanceSquared >= radii * radii) return null;
      const distance = Math.sqrt(distanceSquared);
      if (distance < 1e-8) return { normalX: 1, normalY: 0, penetration: radii };
      return { normalX: dx / distance, normalY: dy / distance, penetration: radii - distance };
    }

    if (!aCircle && !bCircle) {
      const A = this.bounds(scene, a), B = this.bounds(scene, b);
      const overlapX = Math.min(A.right, B.right) - Math.max(A.left, B.left);
      const overlapY = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (overlapX <= 0 || overlapY <= 0) return null;
      if (overlapX < overlapY) {
        return { normalX: aw.x <= bw.x ? 1 : -1, normalY: 0, penetration: overlapX };
      }
      return { normalX: 0, normalY: aw.y <= bw.y ? 1 : -1, penetration: overlapY };
    }

    const circle = aCircle ? a : b;
    const rect = aCircle ? b : a;
    const circleWorld = aCircle ? aw : bw;
    const radius = aCircle ? ar : br;
    const bounds = this.bounds(scene, rect);
    const closestX = Math.max(bounds.left, Math.min(circleWorld.x, bounds.right));
    const closestY = Math.max(bounds.top, Math.min(circleWorld.y, bounds.bottom));
    let dx = circleWorld.x - closestX;
    let dy = circleWorld.y - closestY;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= radius * radius) return null;

    let normalX: number, normalY: number, penetration: number;
    if (distanceSquared < 1e-8) {
      const left = circleWorld.x - bounds.left;
      const right = bounds.right - circleWorld.x;
      const top = circleWorld.y - bounds.top;
      const bottom = bounds.bottom - circleWorld.y;
      const nearest = Math.min(left, right, top, bottom);
      if (nearest === left) { dx = -1; dy = 0; }
      else if (nearest === right) { dx = 1; dy = 0; }
      else if (nearest === top) { dx = 0; dy = -1; }
      else { dx = 0; dy = 1; }
      normalX = dx;
      normalY = dy;
      penetration = radius + nearest;
    } else {
      const distance = Math.sqrt(distanceSquared);
      normalX = dx / distance;
      normalY = dy / distance;
      penetration = radius - distance;
    }

    // The manifold normal always points from the first object toward the second.
    if (aCircle) {
      normalX = -normalX;
      normalY = -normalY;
    }
    return { normalX, normalY, penetration };
  }

  private resolve(scene: Scene, a: GameObject, b: GameObject, manifold: Manifold): void {
    const { normalX: nx, normalY: ny, penetration } = manifold;
    const invMassA = a.staticBody ? 0 : 1 / Math.max(0.0001, a.mass);
    const invMassB = b.staticBody ? 0 : 1 / Math.max(0.0001, b.mass);
    const invMassSum = invMassA + invMassB;
    if (invMassSum === 0) return;

    const correction = Math.max(penetration - 0.01, 0) * 0.8 / invMassSum;
    const ap = scene.getWorldTransform(a.id);
    const bp = scene.getWorldTransform(b.id);
    if (invMassA) scene.setWorldPosition(a.id, ap.x - nx * correction * invMassA, ap.y - ny * correction * invMassA);
    if (invMassB) scene.setWorldPosition(b.id, bp.x + nx * correction * invMassB, bp.y + ny * correction * invMassB);

    const relativeVelocityX = b.velocity.x - a.velocity.x;
    const relativeVelocityY = b.velocity.y - a.velocity.y;
    const velocityAlongNormal = relativeVelocityX * nx + relativeVelocityY * ny;
    if (velocityAlongNormal > 0) return;

    const restitution = Math.max(a.restitution, b.restitution);
    const impulse = -(1 + restitution) * velocityAlongNormal / invMassSum;
    if (invMassA) {
      a.velocity.x -= impulse * nx * invMassA;
      a.velocity.y -= impulse * ny * invMassA;
    }
    if (invMassB) {
      b.velocity.x += impulse * nx * invMassB;
      b.velocity.y += impulse * ny * invMassB;
    }
  }

  overlaps(scene: Scene): Array<[string, string]> {
    const hits: Array<[string, string]> = [];
    const active = scene.objects.filter(object => this.isEffectivelyVisible(scene, object));
    for (const [a, b] of this.candidatePairs(scene, active)) {
      if (!this.isAncestor(scene, a, b) && !this.isAncestor(scene, b, a) && this.intersect(scene, a, b)) {
        hits.push([a.id, b.id]);
      }
    }
    return hits;
  }
}
