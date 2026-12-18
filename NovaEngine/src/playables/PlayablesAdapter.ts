export interface PlayablesAdapter {
  initialize(): Promise<void>;
  firstFrameReady(): void;
  gameReady(): void;
  saveData(data: string, options?: { finalFlush?: boolean }): Promise<void>;
  loadData(): Promise<string | null>;
  onPause(callback: () => void): () => void;
  onResume(callback: () => void): () => void;
  isAudioEnabled(): boolean;
  onAudioEnabledChange(callback: (enabled: boolean) => void): () => void;
}

interface YouTubeGameApi {
  IN_PLAYABLES_ENV?: boolean;
  game: {
    firstFrameReady(): void;
    gameReady(): void;
    loadData(): Promise<string>;
    saveData(data: string): Promise<void>;
  };
  system: {
    isAudioEnabled(): boolean;
    onAudioEnabledChange(callback: (enabled: boolean) => void): () => void;
    onPause(callback: () => void): () => void;
    onResume(callback: () => void): () => void;
  };
}

declare global {
  interface Window {
    ytgame?: YouTubeGameApi;
  }
}

const LOCAL_SAVE_KEY = "nova-playables-save";
const MAX_SAVE_BYTES = 3 * 1024 * 1024;
const MAX_FINAL_FLUSH_BYTES = 64 * 1024;

function isWellFormedUtf16(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const unit = value.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      index++;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      return false;
    }
  }
  return true;
}

function saveByteLength(value: string): number {
  return value.length * 2;
}

export class YouTubePlayablesAdapter implements PlayablesAdapter {
  private sdk = (): YouTubeGameApi | undefined => window.ytgame;
  private loadCompleted = false;

  async initialize(): Promise<void> {
    if (!this.sdk()) {
      console.info("[Nova] YouTube Playables SDK unavailable; using browser preview.");
    }
  }

  firstFrameReady(): void {
    this.sdk()?.game.firstFrameReady();
  }

  gameReady(): void {
    this.sdk()?.game.gameReady();
  }

  async saveData(data: string, options: { finalFlush?: boolean } = {}): Promise<void> {
    if (!isWellFormedUtf16(data)) {
      throw new Error("Save data must be a well-formed UTF-16 string.");
    }
    const size = saveByteLength(data);
    const limit = options.finalFlush ? MAX_FINAL_FLUSH_BYTES : MAX_SAVE_BYTES;
    if (size > limit) {
      throw new Error(options.finalFlush
        ? "Final pause save exceeds YouTube's 64 KiB flush limit."
        : "Save data exceeds the YouTube Playables 3 MiB limit.");
    }

    const sdk = this.sdk();
    if (sdk?.IN_PLAYABLES_ENV) {
      if (!this.loadCompleted) {
        throw new Error("loadData() must complete successfully before saveData() is called.");
      }
      await sdk.game.saveData(data);
      return;
    }
    try {
      window.localStorage.setItem(LOCAL_SAVE_KEY, data);
    } catch (error) {
      throw new Error("Unable to save game data in this browser.", { cause: error });
    }
  }

  async loadData(): Promise<string | null> {
    const sdk = this.sdk();
    let data: string | null;
    if (sdk?.IN_PLAYABLES_ENV) {
      data = await sdk.game.loadData();
    } else {
      try {
        data = window.localStorage.getItem(LOCAL_SAVE_KEY);
      } catch {
        this.loadCompleted = true;
        return null;
      }
    }
    if (data && !isWellFormedUtf16(data)) {
      throw new Error("Loaded save data is not well-formed UTF-16.");
    }
    if (data && saveByteLength(data) > MAX_SAVE_BYTES) {
      throw new Error("Loaded save data exceeds the YouTube Playables 3 MiB limit.");
    }
    this.loadCompleted = true;
    return data;
  }

  onPause(callback: () => void): () => void {
    return this.sdk()?.system.onPause(callback) ?? (() => undefined);
  }

  onResume(callback: () => void): () => void {
    return this.sdk()?.system.onResume(callback) ?? (() => undefined);
  }

  isAudioEnabled(): boolean {
    return this.sdk()?.system.isAudioEnabled() ?? true;
  }

  onAudioEnabledChange(callback: (enabled: boolean) => void): () => void {
    return this.sdk()?.system.onAudioEnabledChange(callback) ?? (() => undefined);
  }

  get inPlayablesEnvironment(): boolean {
    return this.sdk()?.IN_PLAYABLES_ENV === true;
  }
}

export class WebPreviewAdapter extends YouTubePlayablesAdapter {}
