export class InputManager {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  private pointer = { x: 0, y: 0, down: false, pressed: false, released: false };
  private target: HTMLElement;
  private enabled = true;

  constructor(target: HTMLElement = document.documentElement) {
    this.target = target;
    window.addEventListener("keydown", this.keyDown);
    window.addEventListener("keyup", this.keyUp);
    window.addEventListener("blur", this.clear);
    target.addEventListener("pointermove", this.move);
    target.addEventListener("pointerdown", this.down);
    window.addEventListener("pointerup", this.up);
  }

  private keyDown = (event: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (!this.keys.has(event.code)) this.pressed.add(event.code);
    this.keys.add(event.code);
  };

  private keyUp = (event: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (this.keys.delete(event.code)) this.released.add(event.code);
  };

  private clear = (): void => {
    for (const code of this.keys) this.released.add(code);
    this.keys.clear();
    if (this.pointer.down) this.pointer.released = true;
    this.pointer.down = false;
  };

  private move = (event: PointerEvent): void => {
    if (!this.enabled) return;
    const rect = this.target.getBoundingClientRect();
    this.pointer.x = event.clientX - rect.left;
    this.pointer.y = event.clientY - rect.top;
  };

  private down = (event: PointerEvent): void => {
    if (!this.enabled) return;
    this.move(event);
    this.pointer.down = true;
    this.pointer.pressed = true;
    try { this.target.setPointerCapture(event.pointerId); }
    catch { /* Pointer capture is optional. */ }
  };

  private up = (): void => {
    if (!this.enabled) return;
    this.pointer.down = false;
    this.pointer.released = true;
  };

  isKeyDown(code: string): boolean { return this.enabled && this.keys.has(code); }
  wasKeyPressed(code: string): boolean { return this.enabled && this.pressed.has(code); }
  wasKeyReleased(code: string): boolean { return this.released.has(code); }
  get pointerState() { return { ...this.pointer }; }
  get isEnabled(): boolean { return this.enabled; }

  pause(): void {
    if (!this.enabled) return;
    this.enabled = false;
    this.clear();
    this.pressed.clear();
    this.pointer.pressed = false;
  }

  resume(): void {
    this.enabled = true;
  }

  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.pointer.pressed = false;
    this.pointer.released = false;
  }

  destroy(): void {
    window.removeEventListener("keydown", this.keyDown);
    window.removeEventListener("keyup", this.keyUp);
    window.removeEventListener("blur", this.clear);
    this.target.removeEventListener("pointermove", this.move);
    this.target.removeEventListener("pointerdown", this.down);
    window.removeEventListener("pointerup", this.up);
    this.pause();
  }
}
