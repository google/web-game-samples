import { Scene } from "../core/Scene";

/** Initial AABB overlap query for visible rectangle objects; no collision response yet. */
export class PhysicsWorld {
  overlaps(scene: Scene): Array<[string, string]> {
    const hits: Array<[string, string]> = [];
    const items = scene.objects.filter((object) => object.visible && object.shape === "rect");
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const aw = a.width * Math.abs(a.scale.x), ah = a.height * Math.abs(a.scale.y);
        const bw = b.width * Math.abs(b.scale.x), bh = b.height * Math.abs(b.scale.y);
        if (Math.abs(a.position.x - b.position.x) < (aw + bw) / 2 &&
            Math.abs(a.position.y - b.position.y) < (ah + bh) / 2) hits.push([a.id, b.id]);
      }
    }
    return hits;
  }
}
