/** Platform boundary. Implement against the current official SDK before publishing. */
export interface PlayablesAdapter {
  initialize(): Promise<void>;
  gameReady(): void;
  gameplayStarted(): void;
  gameplayStopped(): void;
}

export class WebPreviewAdapter implements PlayablesAdapter {
  async initialize(): Promise<void> {}
  gameReady(): void { console.info("[Nova] Browser preview ready"); }
  gameplayStarted(): void {}
  gameplayStopped(): void {}
}
