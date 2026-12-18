export class InputManager {
  private readonly keys = new Set<string>();
  constructor() {
    window.addEventListener("keydown", (event) => this.keys.add(event.code));
    window.addEventListener("keyup", (event) => this.keys.delete(event.code));
    window.addEventListener("blur", () => this.keys.clear());
  }
  isKeyDown(code: string): boolean { return this.keys.has(code); }
}
