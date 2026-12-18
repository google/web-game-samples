export type AssetKind = "image" | "audio";

export interface AssetRecord {
  id: string;
  name: string;
  url: string;
  kind: AssetKind;
  mimeType: string;
  size: number;
  file: File;
}

const MAX_ASSET_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav", "audio/webm", "audio/aac"]);

export class AssetManager {
  private images = new Map<string, HTMLImageElement>();
  private records = new Map<string, AssetRecord>();

  async loadImage(url: string): Promise<HTMLImageElement> {
    const cached = this.images.get(url);
    if (cached?.complete && cached.naturalWidth > 0) return cached;

    const image = new Image();
    image.decoding = "async";
    image.src = url;
    try {
      await image.decode();
    } catch (error) {
      throw new Error("Unable to decode image asset: " + url, { cause: error });
    }
    this.images.set(url, image);
    return image;
  }

  getImage(url: string): HTMLImageElement | undefined {
    return this.images.get(url);
  }

  get(id: string): AssetRecord | undefined {
    return this.records.get(id);
  }

  importFile(file: File): AssetRecord {
    if (!file || file.size <= 0) throw new Error("The selected asset is empty.");
    if (file.size > MAX_ASSET_BYTES) throw new Error("Assets must be 50 MiB or smaller.");

    let kind: AssetKind;
    if (IMAGE_TYPES.has(file.type)) kind = "image";
    else if (AUDIO_TYPES.has(file.type)) kind = "audio";
    else throw new Error("Unsupported asset type. Use PNG, JPEG, WebP, GIF, AVIF, MP3, MP4 audio, OGG, WAV, WebM, or AAC.");

    const record: AssetRecord = {
      id: crypto.randomUUID(),
      name: file.name,
      url: URL.createObjectURL(file),
      kind,
      mimeType: file.type,
      size: file.size,
      file,
    };
    this.records.set(record.id, record);
    return record;
  }

  list(): AssetRecord[] {
    return [...this.records.values()];
  }

  remove(id: string): void {
    const item = this.records.get(id);
    if (!item) return;
    URL.revokeObjectURL(item.url);
    this.images.delete(item.url);
    this.records.delete(id);
  }

  destroy(): void {
    for (const item of this.records.values()) URL.revokeObjectURL(item.url);
    this.records.clear();
    this.images.clear();
  }
}
