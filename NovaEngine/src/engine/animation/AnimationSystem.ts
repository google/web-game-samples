import { AnimationTrack, AnimatableProperty, GameObject } from "../core/GameObject";
import { Scene } from "../core/Scene";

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
interface ActiveTrack {
  target: GameObject;
  track: AnimationTrack;
  elapsed: number;
  forward: boolean;
}

function readValue(target: GameObject, property: AnimatableProperty): number {
  switch (property) {
    case "x": return target.position.x;
    case "y": return target.position.y;
    case "rotation": return target.rotation;
    case "scaleX": return target.scale.x;
    case "scaleY": return target.scale.y;
    case "opacity": return target.opacity;
  }
}

function writeValue(target: GameObject, property: AnimatableProperty, value: number): void {
  switch (property) {
    case "x": target.position.x = value; break;
    case "y": target.position.y = value; break;
    case "rotation": target.rotation = value; break;
    case "scaleX": target.scale.x = value; break;
    case "scaleY": target.scale.y = value; break;
    case "opacity": target.opacity = Math.max(0, Math.min(1, value)); break;
  }
}

export class AnimationSystem {
  private tweens: Tween[] = [];
  private tracks: ActiveTrack[] = [];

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
    this.cancelTween(target, property);
    this.tweens.push({
      target, property, from: readValue(target, property), to, duration,
      elapsed: 0, ease: options.ease ?? (t => t), done: options.onComplete,
    });
  }

  addTrack(target: GameObject, track: AnimationTrack): void {
    if (!["x", "y", "rotation", "scaleX", "scaleY", "opacity"].includes(track.property) ||\n        (track.easing !== undefined && track.easing !== "linear" && track.easing !== "easeInOut") ||\n        (track.loop !== undefined && typeof track.loop !== "boolean") ||\n        (track.pingPong !== undefined && typeof track.pingPong !== "boolean") ||\n        !Number.isFinite(track.from) || !Number.isFinite(track.to) ||
        !Number.isFinite(track.duration) || track.duration <= 0 ||
        (track.delay !== undefined && (!Number.isFinite(track.delay) || track.delay < 0))) {
      throw new Error("Animation track values and duration must be finite; duration must be positive.");
    }
    if (target.animationTracks.length >= 100) throw new Error("An object can have at most 100 animation tracks.");
    const stored = { ...track };
    target.animationTracks.push(stored);
    this.tracks.push({ target, track: stored, elapsed: 0, forward: true });
  }

  startScene(scene: Scene): void {
    this.tracks = scene.objects.flatMap(target => target.animationTracks.map(track => ({
      target, track: { ...track }, elapsed: 0, forward: true,
    })));
  }

  update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.tweens = this.tweens.filter(tween => {
      tween.elapsed = Math.min(tween.duration, tween.elapsed + dt);
      const progress = tween.elapsed / tween.duration;
      const eased = Math.max(0, Math.min(1, tween.ease(progress)));
      writeValue(tween.target, tween.property, tween.from + (tween.to - tween.from) * eased);
      if (progress >= 1) { tween.done?.(); return false; }
      return true;
    });

    this.tracks = this.tracks.filter(state => {
      const { track, target } = state;
      state.elapsed += dt;
      const delay = track.delay ?? 0;
      if (state.elapsed < delay) return true;
      const progress = Math.min(1, (state.elapsed - delay) / track.duration);
      const eased = track.easing === "easeInOut" ? AnimationSystem.easeInOut(progress) : progress;
      const from = state.forward ? track.from : track.to;
      const to = state.forward ? track.to : track.from;
      writeValue(target, track.property, from + (to - from) * eased);
      if (progress < 1) return true;
      if (!track.loop) return false;
      if (track.pingPong) state.forward = !state.forward;
      else state.forward = true;
      state.elapsed = delay;
      return true;
    });
  }

  cancel(target: GameObject, property?: AnimatableProperty): void {
    this.tweens = this.tweens.filter(tween =>
      tween.target !== target || (property !== undefined && tween.property !== property),
    );
    if (property === undefined) this.tracks = this.tracks.filter(track => track.target !== target);
    else this.tracks = this.tracks.filter(track => track.target !== target || track.track.property !== property);
  }

  private cancelTween(target: GameObject, property: AnimatableProperty): void {
    this.tweens = this.tweens.filter(tween => tween.target !== target || tween.property !== property);
  }

  clear(): void {
    this.tweens = [];
    this.tracks = [];
  }

  static easeInOut(t: number): number {
    const value = Math.max(0, Math.min(1, t));
    return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
  }
}
