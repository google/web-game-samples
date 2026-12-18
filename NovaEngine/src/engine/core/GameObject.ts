import { Vector2 } from "../math/Vector2";

export type ShapeKind = "rect" | "circle";

export class GameObject {
  readonly id = crypto.randomUUID();
  position = new Vector2();
  scale = new Vector2(1, 1);
  rotation = 0;
  color = "#6c8cff";
  width = 120;
  height = 80;
  radius = 40;
  visible = true;
  shape: ShapeKind = "rect";

  constructor(public name: string) {}
}
