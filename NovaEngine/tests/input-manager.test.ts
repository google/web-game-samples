import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { InputManager } from "../src/engine/input/InputManager";

let previousWindow: PropertyDescriptor | undefined;
let listeners: Map<string, (event: unknown) => void>;
let fakeWindow: Record<string, unknown>;

beforeEach(() => {
  previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  listeners = new Map();
  fakeWindow = {
    addEventListener: (type: string, callback: (event: unknown) => void) => listeners.set(type, callback),
    removeEventListener: (type: string) => listeners.delete(type),
  };
  Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: fakeWindow });
});

afterEach(() => {
  if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

describe("InputManager lifecycle", () => {
  it("clears held keys while paused and ignores input until resumed", () => {
    const targetListeners = new Map<string, EventListener>();
    const target = {
      addEventListener: (type: string, callback: EventListener) => targetListeners.set(type, callback),
      removeEventListener: (type: string) => targetListeners.delete(type),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 180 }),
      setPointerCapture: () => undefined,
    } as unknown as HTMLElement;
    const input = new InputManager(target);

    listeners.get("keydown")?.({ code: "Space" } as KeyboardEvent);
    expect(input.isKeyDown("Space")).toBe(true);
    input.pause();
    expect(input.isEnabled).toBe(false);
    expect(input.isKeyDown("Space")).toBe(false);
    expect(input.wasKeyReleased("Space")).toBe(true);

    listeners.get("keydown")?.({ code: "KeyA" } as KeyboardEvent);
    expect(input.isKeyDown("KeyA")).toBe(false);
    input.resume();
    listeners.get("keydown")?.({ code: "KeyA" } as KeyboardEvent);
    expect(input.isKeyDown("KeyA")).toBe(true);
    targetListeners.get("pointerdown")?.({ clientX: 20, clientY: 30, pointerId: 1 } as PointerEvent);
    expect(input.pointerState.down).toBe(true);
    input.pause();
    expect(input.pointerState.down).toBe(false);
    expect(input.pointerState.pressed).toBe(false);
    expect(input.pointerState.released).toBe(true);
    input.destroy();
  });
});
