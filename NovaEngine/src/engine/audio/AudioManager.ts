export class AudioManager {
  private context?: AudioContext;
  private masterGain?: GainNode;
  private master = 1;
  private muted = false;
  private sources = new Set<AudioBufferSourceNode>();
  private buffers = new Map<string, AudioBuffer>();

  private getContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.master;
      this.masterGain.connect(this.context.destination);
    }
    return this.context;
  }

  setVolume(value: number): void {
    if (!Number.isFinite(value)) return;
    this.master = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.context) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.master, this.context.currentTime, 0.015);
    }
  }

  setMuted(value: boolean): void {
    this.muted = value;
    if (this.masterGain && this.context) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.master, this.context.currentTime, 0.015);
    }
  }

  async load(url: string): Promise<AudioBuffer> {
    const cached = this.buffers.get(url);
    if (cached) return cached;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Audio load failed: " + response.status);
    const context = this.getContext();
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    this.buffers.set(url, buffer);
    return buffer;
  }

  async play(url: string, options: { loop?: boolean; volume?: number } = {}): Promise<void> {
    const context = this.getContext();
    if (context.state === "suspended") await context.resume();
    const buffer = await this.load(url);
    const source = context.createBufferSource();
    const gain = context.createGain();
    const volume = options.volume ?? 1;
    source.buffer = buffer;
    source.loop = options.loop ?? false;
    gain.gain.value = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
    source.connect(gain);
    gain.connect(this.masterGain ?? context.destination);
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
    source.start();
  }

  stopAll(): void {
    for (const source of this.sources) {
      try { source.stop(); } catch { /* A source may already have ended. */ }
    }
    this.sources.clear();
  }

  async suspend(): Promise<void> {
    if (this.context?.state === "running") await this.context.suspend();
  }

  async resume(): Promise<void> {
    if (this.context?.state === "suspended") await this.context.resume();
  }

  destroy(): void {
    this.stopAll();
    void this.context?.close();
    this.context = undefined;
    this.masterGain = undefined;
    this.buffers.clear();
  }
}
