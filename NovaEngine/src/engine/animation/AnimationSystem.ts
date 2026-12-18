import { GameObject } from "../core/GameObject";

export type AnimatableProperty = "x" | "y" | "rotation" | "scaleX" | "scaleY" | "opacity";

interface Tween {
  target: GameObject;
  property: AnimatableProperty;
  from: number;
  to: number;
  duration: number;
  elapsed: number;
  ease: (t: number) => number;
  done?: () => void;
}

export class AnimationSystem {
  private tweens: Tween[] = [];

  tween(
    target: GameObject,
    property: AnimatableProperty,
    to: number,
    duration: number,
    options: { ease?: (t: number) => number; onComplete?: () => void } = {},
  ): void {
    if (!Number.isFinite(to) || !Number.isFinite(duration) || duration <= 0) {
      throw new Error("Tween target and duration must be finite; duration must be positive.");
    }
    const values: Record<AnimatableProperty, number> = {
      x: target.position.x,
      y: target.position.y,
      rotation: target.rotation,
      scaleX: target.scale.x,
      scaleY: target.scale.y,
      opacity: target.opacity,
    };
    this.cancel(target, property);
    this.tweens.push({
      target,
      property,
      from: values[property],
      to,
      duration,
      elapsed: 0,
      ease: options.ease ?? (t => t),
      done: options.onComplete,
    });
  }

  update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.tweens = this.tweens.filter(tween => {
      tween.elapsed = Math.min(tween.duration, tween.elapsed + dt);
      const progress = tween.elapsed / tween.duration;
      const eased = Math.max(0, Math.min(1, tween.ease(progress)));
      const value = tween.from + (tween.to - tween.from) * eased;
      switch (tween.property) {
        case "x": tween.target.position.x = value; break;
        case "y": tween.target.position.y = value; break;
        case "rotation": tween.target.rotation = value; break;
        case "scaleX": tween.target.scale.x = value; break;
        case "scaleY": tween.target.scale.y = value; break;
        case "opacity": tween.target.opacity = value; break;
      }
      if (progress >= 1) {
        tween.done?.();
        return false;
      }
      return true;
    });
  }

  cancel(target: GameObject, property?: AnimatableProperty): void {
    this.tweens = this.tweens.filter(tween =>
      tween.target !== target || (property !== undefined && tween.property !== property),
    );
  }

  clear(): void {
    this.tweens = [];
  }

  static easeInOut(t: number): number {
    const value = Math.max(0, Math.min(1, t));
    return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
  }
}
