export interface PlayablesAdapter {
  initialize(): Promise<void>;
  firstFrameReady(): void;
  gameReady(): void;
  saveData(data: string): Promise<void>;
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
const MAX_SAVE_LENGTH = 3 * 1024 * 1024;

export class YouTubePlayablesAdapter implements PlayablesAdapter {
  private sdk = (): YouTubeGameApi | undefined => window.ytgame;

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

  async saveData(data: string): Promise<void> {
    if (new TextEncoder().encode(data).byteLength > MAX_SAVE_LENGTH) {
      throw new Error("Save data exceeds the YouTube Playables 3 MiB limit.");
    }
    const sdk = this.sdk();
    if (sdk?.IN_PLAYABLES_ENV) {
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
        return null;
      }
    }
    if (data && new TextEncoder().encode(data).byteLength > MAX_SAVE_LENGTH) {
      throw new Error("Loaded save data exceeds the YouTube Playables 3 MiB limit.");
    }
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
