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

export class PhysicsWorld {
  gravityY = 900;
  onCollision?: (collision: Collision) => void;
  private previous = new Set<string>();

  step(scene: Scene, dt: number): Collision[] {
    for (const object of scene.objects) {
      if (object.staticBody || !object.visible) continue;
      object.velocity.y += (this.gravityY + object.acceleration.y) * dt;
      object.velocity.x += object.acceleration.x * dt;
      object.position.x += object.velocity.x * dt;
      object.position.y += object.velocity.y * dt;
    }

    const collisions: Collision[] = [];
    const active = scene.objects.filter(object => object.visible);
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i], b = active[j];
        if (a.staticBody && b.staticBody) continue;
        const manifold = this.intersect(a, b);
        if (!manifold) continue;
        const collision = { a, b, ...manifold };
        collisions.push(collision);
        this.resolve(a, b, manifold);
        const key = this.pairKey(a, b);
        if (!this.previous.has(key)) this.onCollision?.(collision);
      }
    }
    this.previous = new Set(collisions.map(({ a, b }) => this.pairKey(a, b)));
    return collisions;
  }

  private pairKey(a: GameObject, b: GameObject): string {
    return [a.id, b.id].sort().join(":");
  }

  private intersect(a: GameObject, b: GameObject): Manifold | null {
    const aCircle = a.shape === "circle";
    const bCircle = b.shape === "circle";
    const ar = a.radius * Math.max(Math.abs(a.scale.x), Math.abs(a.scale.y));
    const br = b.radius * Math.max(Math.abs(b.scale.x), Math.abs(b.scale.y));

    if (aCircle && bCircle) {
      const dx = b.position.x - a.position.x;
      const dy = b.position.y - a.position.y;
      const distanceSquared = dx * dx + dy * dy;
      const radii = ar + br;
      if (distanceSquared >= radii * radii) return null;
      const distance = Math.sqrt(distanceSquared);
      if (distance < 1e-8) return { normalX: 1, normalY: 0, penetration: radii };
      return { normalX: dx / distance, normalY: dy / distance, penetration: radii - distance };
    }

    if (!aCircle && !bCircle) {
      const A = a.bounds, B = b.bounds;
      const overlapX = Math.min(A.right, B.right) - Math.max(A.left, B.left);
      const overlapY = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (overlapX <= 0 || overlapY <= 0) return null;
      if (overlapX < overlapY) {
        return { normalX: a.position.x <= b.position.x ? 1 : -1, normalY: 0, penetration: overlapX };
      }
      return { normalX: 0, normalY: a.position.y <= b.position.y ? 1 : -1, penetration: overlapY };
    }

    const circle = aCircle ? a : b;
    const rect = aCircle ? b : a;
    const radius = aCircle ? ar : br;
    const bounds = rect.bounds;
    const closestX = Math.max(bounds.left, Math.min(circle.position.x, bounds.right));
    const closestY = Math.max(bounds.top, Math.min(circle.position.y, bounds.bottom));
    let dx = circle.position.x - closestX;
    let dy = circle.position.y - closestY;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= radius * radius) return null;

    let normalX: number, normalY: number, penetration: number;
    if (distanceSquared < 1e-8) {
      const left = circle.position.x - bounds.left;
      const right = bounds.right - circle.position.x;
      const top = circle.position.y - bounds.top;
      const bottom = bounds.bottom - circle.position.y;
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

    // Return a normal consistently directed from the first object toward the second.
    if (aCircle) {
      normalX = -normalX;
      normalY = -normalY;
    }
    return { normalX, normalY, penetration };
  }

  private resolve(a: GameObject, b: GameObject, manifold: Manifold): void {
    const { normalX: nx, normalY: ny, penetration } = manifold;
    const invMassA = a.staticBody ? 0 : 1 / Math.max(0.0001, a.mass);
    const invMassB = b.staticBody ? 0 : 1 / Math.max(0.0001, b.mass);
    const invMassSum = invMassA + invMassB;
    if (invMassSum === 0) return;

    const correction = Math.max(penetration - 0.01, 0) * 0.8 / invMassSum;
    a.position.x -= nx * correction * invMassA;
    a.position.y -= ny * correction * invMassA;
    b.position.x += nx * correction * invMassB;
    b.position.y += ny * correction * invMassB;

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
    for (let i = 0; i < scene.objects.length; i++) {
      for (let j = i + 1; j < scene.objects.length; j++) {
        const a = scene.objects[i], b = scene.objects[j];
        if (a.visible && b.visible && this.intersect(a, b)) hits.push([a.id, b.id]);
      }
    }
    return hits;
  }
}
