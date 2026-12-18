import { Scene } from "./core/Scene";
import { CanvasRenderer } from "./rendering/CanvasRenderer";
import { InputManager } from "./input/InputManager";
import { PhysicsWorld } from "./physics/PhysicsWorld";

export class NovaGame {
  readonly input = new InputManager();
  readonly physics = new PhysicsWorld();
  private readonly renderer: CanvasRenderer;
  private running = false;
  private frame = 0;
  private lastTime = 0;

  constructor(readonly canvas: HTMLCanvasElement, public activeScene: Scene) {
    this.renderer = new CanvasRenderer(canvas);
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  private resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.renderer.resize(rect.width, rect.height);
  };

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.resize);
  }

  private loop = (time: number): void => {
    if (!this.running) return;
    const deltaSeconds = Math.min((time - this.lastTime) / 1000, 0.05);
    this.lastTime = time;
    this.update(deltaSeconds);
    const rect = this.canvas.getBoundingClientRect();
    this.renderer.render(this.activeScene, rect.width, rect.height);
    this.frame = requestAnimationFrame(this.loop);
  };

  private update(_deltaSeconds: number): void {
    // Component lifecycle and fixed-step simulation are planned follow-ups.
  }
}
