import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NovaGame } from "../src/engine/NovaGame";
import { Scene } from "../src/engine/core/Scene";

let previousWindow: PropertyDescriptor | undefined;
let windowListeners: Map<string, EventListener>;

beforeEach(() => {
  previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  windowListeners = new Map();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    writable: true,
    value: {
      devicePixelRatio: 1,
      addEventListener: (type: string, callback: EventListener) => windowListeners.set(type, callback),
      removeEventListener: (type: string) => windowListeners.delete(type),
    },
  });
  vi.spyOn(performance, "now").mockReturnValue(1000);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

describe("NovaGame fixed-step input edges", () => {
  it("keeps key presses until a fixed update consumes them", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => undefined);

    const context = {
      globalAlpha: 1, fillStyle: "", strokeStyle: "",
      setTransform() {}, clearRect() {}, fillRect() {}, save() {}, restore() {},
      beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
      translate() {}, rotate() {}, scale() {}, drawImage() {},
    } as unknown as CanvasRenderingContext2D;
    const targetListeners = new Map<string, EventListener>();
    const canvas = {
      width: 1, height: 1,
      getContext: () => context,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 180 }),
      addEventListener: (type: string, callback: EventListener) => targetListeners.set(type, callback),
      removeEventListener: (type: string) => targetListeners.delete(type),
      setPointerCapture: () => undefined,
    } as unknown as HTMLCanvasElement;

    const game = new NovaGame(canvas, new Scene());
    let pressedDuringUpdate = false;
    game.onUpdate = () => { pressedDuringUpdate ||= game.input.wasKeyPressed("Space"); };
    game.start();
    windowListeners.get("keydown")?.({ code: "Space" } as unknown as Event);
    frames.shift()!(1005); // Less than one fixed step: the edge must be retained.
    expect(pressedDuringUpdate).toBe(false);
    frames.shift()!(1017); // The next frame crosses the fixed-step threshold.
    expect(pressedDuringUpdate).toBe(true);
    expect(game.input.wasKeyPressed("Space")).toBe(false);
    game.destroy();
  });
});
