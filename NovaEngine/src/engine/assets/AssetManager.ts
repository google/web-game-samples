export class AssetManager {
  private readonly images = new Map<string, HTMLImageElement>();

  async loadImage(url: string): Promise<HTMLImageElement> {
    const cached = this.images.get(url);
    if (cached) return cached;
    const image = new Image();
    image.src = url;
    await image.decode();
    this.images.set(url, image);
    return image;
  }

  getImage(url: string): HTMLImageElement | undefined { return this.images.get(url); }
}
