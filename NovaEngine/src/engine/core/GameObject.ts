import { Vector2 } from "../math/Vector2";
export type ShapeKind = "rect" | "circle";
export type AnimatableProperty = "x" | "y" | "rotation" | "scaleX" | "scaleY" | "opacity";
export interface AnimationTrack {
  property: AnimatableProperty;
  from: number;
  to: number;
  duration: number;
  delay?: number;
  loop?: boolean;
  pingPong?: boolean;
  easing?: "linear" | "easeInOut";
}
export interface Body2D { velocity: Vector2; acceleration: Vector2; mass: number; static: boolean; restitution: number; }
export class GameObject {
  readonly id = crypto.randomUUID();
  position = new Vector2(); scale = new Vector2(1,1); velocity = new Vector2(); acceleration = new Vector2();
  rotation = 0; color = "#6c8cff"; width = 120; height = 80; radius = 40; visible = true;
  shape: ShapeKind = "rect"; staticBody = true; mass = 1; restitution = 0;
  image?: HTMLImageElement; assetId: string | null = null; parentId: string | null = null; layer = 0; opacity = 1;\n  animationTracks: AnimationTrack[] = [];
  constructor(public name: string) {}
  get bounds() { const w=this.shape==="circle"?this.radius*2:this.width, h=this.shape==="circle"?this.radius*2:this.height; return {left:this.position.x-w*Math.abs(this.scale.x)/2,right:this.position.x+w*Math.abs(this.scale.x)/2,top:this.position.y-h*Math.abs(this.scale.y)/2,bottom:this.position.y+h*Math.abs(this.scale.y)/2}; }
}