import { Scene } from "./core/Scene";
import { CanvasRenderer } from "./rendering/CanvasRenderer";
import { InputManager } from "./input/InputManager";
import { PhysicsWorld } from "./physics/PhysicsWorld";
import { AnimationSystem } from "./animation/AnimationSystem";
import { AudioManager } from "./audio/AudioManager";

export class NovaGame {
  readonly input: InputManager;
  readonly physics = new PhysicsWorld();
  readonly animations = new AnimationSystem();
  readonly audio = new AudioManager();
  private renderer: CanvasRenderer;
  private running = false;
  private frame = 0;
  private last = 0;
  private accumulator = 0;
  private firstFrameNotified = false;
  private animationTracksStarted = false;
  private readonly fixed = 1 / 60;
  onUpdate?: (dt: number) => void;
  onFirstFrame?: () => void;

  constructor(readonly canvas: HTMLCanvasElement, public activeScene: Scene) {
    this.renderer = new CanvasRenderer(canvas);
    this.input = new InputManager(canvas);
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  private resize = (): void => {
    if (this.firstFrameNotified && !this.running) return;
    const rect = this.canvas.getBoundingClientRect();
    this.renderer.resize(rect.width, rect.height);
  };

  start(): void {
    if (this.running) return;
    if (!this.animationTracksStarted) {
      this.animations.startScene(this.activeScene);
      this.animationTracksStarted = true;
    }
    this.input.resume();
    this.running = true;
    this.resize();
    this.last = performance.now();
    this.accumulator = 0;
    this.frame = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.accumulator = 0;
    this.input.pause();
    this.audio.stopAll();
  }

  setScene(scene: Scene): void { this.activeScene = scene; this.animations.clear(); this.animations.startScene(scene); this.animationTracksStarted = true; }

  private loop = (time: number): void => {
    if (!this.running) return;
    const dt = Math.min((time - this.last) / 1000, 0.1);
    this.last = time;
    this.accumulator += dt;
    while (this.accumulator >= this.fixed) {
      this.onUpdate?.(this.fixed);
      this.physics.step(this.activeScene, this.fixed);
      this.animations.update(this.fixed);
      this.input.endFrame();
      this.accumulator -= this.fixed;
    }
    const rect = this.canvas.getBoundingClientRect();
    this.renderer.render(this.activeScene, rect.width, rect.height);
    if (!this.firstFrameNotified) { this.firstFrameNotified = true; this.onFirstFrame?.(); }
    this.frame = requestAnimationFrame(this.loop);
  };

  destroy(): void {
    this.stop();
    window.removeEventListener("resize", this.resize);
    this.input.destroy();
    this.audio.destroy();
  }
}
