import { Scene } from "../core/Scene";
import { GameObject } from "../core/GameObject";

export class CanvasRenderer {
  private context: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is unavailable.");
    this.context = context;
  }

  resize(width: number, height: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(scene: Scene, width: number, height: number): void {
    const context = this.context;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#171c28";
    context.fillRect(0, 0, width, height);

    context.save();
    context.strokeStyle = "rgba(255,255,255,.055)";
    for (let x = 0; x <= width; x += 24) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = 0; y <= height; y += 24) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
    context.restore();

    const children = new Map<string | null, GameObject[]>();
    for (const object of scene.objects) {
      const parentId = object.parentId && scene.find(object.parentId) ? object.parentId : null;
      const siblings = children.get(parentId) ?? [];
      siblings.push(object);
      children.set(parentId, siblings);
    }
    for (const siblings of children.values()) siblings.sort((a, b) => a.layer - b.layer);

    context.save();
    context.translate(width / 2, height / 2);
    const visited = new Set<string>();
    const skipSubtree = (object: GameObject): void => {
      if (visited.has(object.id)) return;
      visited.add(object.id);
      for (const child of children.get(object.id) ?? []) skipSubtree(child);
    };
    const draw = (object: GameObject): void => {
      if (visited.has(object.id)) return;
      visited.add(object.id);
      if (!object.visible) {
        for (const child of children.get(object.id) ?? []) skipSubtree(child);
        return;
      }

      context.save();
      context.globalAlpha *= Math.max(0, Math.min(1, object.opacity));
      context.translate(object.position.x, object.position.y);
      context.rotate(object.rotation * Math.PI / 180);
      context.scale(object.scale.x, object.scale.y);

      if (object.image) {
        context.drawImage(object.image, -object.width / 2, -object.height / 2, object.width, object.height);
      } else {
        context.fillStyle = object.color;
        if (object.shape === "circle") {
          context.beginPath();
          context.arc(0, 0, object.radius, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillRect(-object.width / 2, -object.height / 2, object.width, object.height);
        }
      }

      for (const child of children.get(object.id) ?? []) draw(child);
      context.restore();
    };

    for (const root of children.get(null) ?? []) draw(root);
    // Defensive fallback for malformed scene data: never silently omit objects.
    for (const object of scene.objects) if (!visited.has(object.id)) draw(object);
    context.restore();
  }
}
