import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { YouTubePlayablesAdapter } from "../src/playables/PlayablesAdapter";

let previousWindow: PropertyDescriptor | undefined;
let fakeWindow: Record<string, unknown>;

beforeEach(() => {
  previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  fakeWindow = {};
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    writable: true,
    value: fakeWindow,
  });
});

afterEach(() => {
  if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

describe("YouTubePlayablesAdapter", () => {
  it("uses local storage for browser preview saves", async () => {
    const values = new Map<string, string>();
    fakeWindow.localStorage = {
      setItem: (key: string, value: string) => values.set(key, value),
      getItem: (key: string) => values.get(key) ?? null,
    };
    const adapter = new YouTubePlayablesAdapter();
    await adapter.initialize();
    await adapter.saveData('{"level":2}');
    expect(await adapter.loadData()).toBe('{"level":2}');
    expect(adapter.isAudioEnabled()).toBe(true);
  });

  it("rejects save payloads larger than three MiB and malformed UTF-16", async () => {
    fakeWindow.localStorage = { setItem: vi.fn(), getItem: () => null };
    const adapter = new YouTubePlayablesAdapter();
    await expect(adapter.saveData("é".repeat(1_600_000))).rejects.toThrow(/3 MiB/);
    await expect(adapter.saveData("\ud800")).rejects.toThrow(/well-formed UTF-16/);
    await expect(adapter.saveData("x".repeat(1_572_865))).rejects.toThrow(/3 MiB/);
    await expect(adapter.saveData("x".repeat(32_769), { finalFlush: true })).rejects.toThrow(/64 KiB/);
    await expect(adapter.saveData("x".repeat(32_768), { finalFlush: true })).resolves.toBeUndefined();
  });

  it("delegates lifecycle and save calls to the Playables SDK", async () => {
    let pause: (() => void) | undefined;
    let resume: (() => void) | undefined;
    let audioChange: ((enabled: boolean) => void) | undefined;
    const firstFrameReady = vi.fn();
    const gameReady = vi.fn();
    const saveData = vi.fn(async (_data: string) => undefined);
    const sdk = {
      IN_PLAYABLES_ENV: true,
      game: {
        firstFrameReady,
        gameReady,
        saveData,
        loadData: vi.fn(async () => "cloud-save"),
      },
      system: {
        isAudioEnabled: () => false,
        onPause: (callback: () => void) => { pause = callback; return () => { pause = undefined; }; },
        onResume: (callback: () => void) => { resume = callback; return () => { resume = undefined; }; },
        onAudioEnabledChange: (callback: (enabled: boolean) => void) => { audioChange = callback; return () => { audioChange = undefined; }; },
      },
    };
    fakeWindow.ytgame = sdk;

    const adapter = new YouTubePlayablesAdapter();
    await adapter.initialize();
    await expect(adapter.saveData("too early")).rejects.toThrow(/loadData/);
    await adapter.loadData();
    adapter.firstFrameReady();
    adapter.gameReady();
    await adapter.saveData("cloud-save");
    expect(await adapter.loadData()).toBe("cloud-save");
    expect(adapter.inPlayablesEnvironment).toBe(true);
    expect(adapter.isAudioEnabled()).toBe(false);
    expect(firstFrameReady).toHaveBeenCalledOnce();
    expect(gameReady).toHaveBeenCalledOnce();
    expect(saveData).toHaveBeenCalledWith("cloud-save");

    let paused = 0, resumed = 0, audioEnabled = true;
    const offPause = adapter.onPause(() => paused++);
    const offResume = adapter.onResume(() => resumed++);
    const offAudio = adapter.onAudioEnabledChange(value => { audioEnabled = value; });
    pause?.();
    resume?.();
    audioChange?.(false);
    expect([paused, resumed, audioEnabled]).toEqual([1, 1, false]);
    offPause();
    offResume();
    offAudio();
    expect(pause).toBeUndefined();
    expect(resume).toBeUndefined();
    expect(audioChange).toBeUndefined();
  });
});
