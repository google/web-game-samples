import { GameObject } from "./GameObject";

export class Scene {
  readonly objects: GameObject[] = [];
  constructor(public name = "Main Scene") {}
  add(object: GameObject): GameObject { this.objects.push(object); return object; }
  remove(id: string): void {
    const index = this.objects.findIndex((object) => object.id === id);
    if (index >= 0) this.objects.splice(index, 1);
  }
  find(id: string): GameObject | undefined { return this.objects.find((object) => object.id === id); }
}
