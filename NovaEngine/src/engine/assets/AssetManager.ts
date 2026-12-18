export type AssetKind = "image" | "audio";

export interface SerializedAsset {
  id: string;
  name: string;
  mimeType: string;
  dataBase64: string;
}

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

  importFile(file: File, id = crypto.randomUUID()): AssetRecord {
    if (!file || file.size <= 0) throw new Error("The selected asset is empty.");
    if (file.size > MAX_ASSET_BYTES) throw new Error("Assets must be 50 MiB or smaller.");

    let kind: AssetKind;
    if (IMAGE_TYPES.has(file.type)) kind = "image";
    else if (AUDIO_TYPES.has(file.type)) kind = "audio";
    else throw new Error("Unsupported asset type. Use PNG, JPEG, WebP, GIF, AVIF, MP3, MP4 audio, OGG, WAV, WebM, or AAC.");

    const record: AssetRecord = {
      id,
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

  async serialize(): Promise<SerializedAsset[]> {
    const serialized: SerializedAsset[] = [];
    for (const record of this.records.values()) {
      const bytes = new Uint8Array(await record.file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      serialized.push({
        id: record.id,
        name: record.name,
        mimeType: record.mimeType,
        dataBase64: btoa(binary),
      });
    }
    return serialized;
  }

  restore(serialized: unknown): void {
    if (!Array.isArray(serialized) || serialized.length > 1000) {
      throw new Error("Invalid project asset manifest.");
    }
    const ids = new Set<string>();
    for (const item of serialized) {
      if (
        !item || typeof item !== "object" ||
        typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.name !== "string" || typeof item.mimeType !== "string" ||
        typeof item.dataBase64 !== "string" || item.dataBase64.length > 70 * 1024 * 1024
      ) {
        throw new Error("Project contains an invalid asset entry.");
      }
      let binary: string;
      try { binary = atob(item.dataBase64); }
      catch { throw new Error("Project asset data is not valid base64."); }
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      const file = new File([bytes], item.name, { type: item.mimeType });
      const record = this.importFile(file, item.id);
      ids.add(record.id);
    }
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
