import { Scene } from "../core/Scene";

export class CanvasRenderer {
  private readonly context: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is unavailable.");
    this.context = context;
  }

  resize(width: number, height: number): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(width * ratio));
    this.canvas.height = Math.max(1, Math.floor(height * ratio));
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  render(scene: Scene, width: number, height: number): void {
    const ctx = this.context;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#171c28";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,.055)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y <= height; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(width / 2, height / 2);
    for (const object of scene.objects) {
      if (!object.visible) continue;
      ctx.save();
      ctx.translate(object.position.x, object.position.y);
      ctx.rotate(object.rotation * Math.PI / 180);
      ctx.scale(object.scale.x, object.scale.y);
      ctx.fillStyle = object.color;
      if (object.shape === "circle") {
        ctx.beginPath(); ctx.arc(0, 0, object.radius, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillRect(-object.width / 2, -object.height / 2, object.width, object.height);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
