import { Scene } from "../core/Scene";
import { AssetManager } from "../assets/AssetManager";

const MAX_PLAYABLE_FILE_BYTES = 30 * 1024 * 1024;

export class SceneExporter {
  static async serializeProject(scene: Scene, assets: AssetManager, maxAssetBytes = 100 * 1024 * 1024): Promise<{
    format: "nova-project";
    version: 1;
    scene: unknown;
    assets: Awaited<ReturnType<AssetManager["serialize"]>>;
  }> {
    const assetIds = new Set(assets.list().map(asset => asset.id));
    for (const object of scene.objects) {
      if (object.assetId && !assetIds.has(object.assetId)) {
        throw new Error("Scene object references a missing project asset: " + object.name);
      }
    }
    return {
      format: "nova-project",
      version: 1,
      scene: JSON.parse(scene.serialize()),
      assets: await assets.serialize(maxAssetBytes),
    };
  }

  static async downloadProject(scene: Scene, assets: AssetManager, filename = "nova-project.json"): Promise<void> {
    const project = await this.serializeProject(scene, assets);
    this.download(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }), filename);
  }

  static downloadScene(scene: Scene, filename = "nova-scene.json"): void {
    this.download(new Blob([scene.serialize()], { type: "application/json" }), filename);
  }

  static downloadHtmlPreview(scene: Scene, filename = "nova-game.html"): void {
    // Escape HTML-significant characters before embedding JSON in an inline script.
    const exportData = JSON.parse(scene.serialize()) as { objects: Array<Record<string, unknown>> };
    exportData.objects = exportData.objects.map((data, index) => {
      const image = scene.objects[index]?.image;
      if (!image) return data;
      try {
        const bitmap = document.createElement("canvas");
        bitmap.width = image.naturalWidth;
        bitmap.height = image.naturalHeight;
        const bitmapContext = bitmap.getContext("2d");
        if (!bitmapContext) return data;
        bitmapContext.drawImage(image, 0, 0);
        return { ...data, imageData: bitmap.toDataURL("image/png") };
      } catch (error) {
        console.warn("[Nova] Skipping an image that cannot be embedded in the export.", error);
        return data;
      }
    });
    const json = JSON.stringify(exportData)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Nova Game Preview</title>
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#171c28}canvas{display:block;width:100%;height:100%;touch-action:none}</style>
</head>
<body>
<canvas id="game" aria-label="Game preview"></canvas>
<script>
"use strict";
const scene = ${json};
const canvas = document.getElementById("game");
const context = canvas.getContext("2d");
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(innerWidth * dpr));
  canvas.height = Math.max(1, Math.floor(innerHeight * dpr));
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();
const children = new Map();
const imageCache = new Map();
for (const object of scene.objects) {
  if (object.imageData) {
    const image = new Image();
    image.src = object.imageData;
    imageCache.set(object.id, image);
  }
  const parent = object.parentId && scene.objects.some(item => item.id === object.parentId) ? object.parentId : null;
  if (!children.has(parent)) children.set(parent, []);
  children.get(parent).push(object);
}
for (const siblings of children.values()) siblings.sort((a, b) => (a.layer || 0) - (b.layer || 0));
function drawObject(object, visited) {
  if (visited.has(object.id) || !object.visible) return;
  visited.add(object.id);
  context.save();
  context.globalAlpha *= Math.max(0, Math.min(1, object.opacity ?? 1));
  context.translate(object.x, object.y);
  context.rotate(object.rotation * Math.PI / 180);
  context.scale(object.scaleX, object.scaleY);
  const sprite = imageCache.get(object.id);
  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    context.drawImage(sprite, -object.width / 2, -object.height / 2, object.width, object.height);
  } else {
    context.fillStyle = object.color;
    if (object.shape === "circle") {
      context.beginPath();
      context.arc(0, 0, object.radius, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillRect(-object.width / 2, -object.height / 2, object.width, object.height);
    }
  }
  for (const child of children.get(object.id) || []) drawObject(child, visited);
  context.restore();
}
function render() {
  context.clearRect(0, 0, innerWidth, innerHeight);
  context.fillStyle = "#171c28";
  context.fillRect(0, 0, innerWidth, innerHeight);
  context.save();
  context.translate(innerWidth / 2, innerHeight / 2);
  const visited = new Set();
  for (const root of children.get(null) || []) drawObject(root, visited);
  for (const object of scene.objects) if (!visited.has(object.id)) drawObject(object, visited);
  context.restore();
  requestAnimationFrame(render);
}
render();
</script>
</body>
</html>`;
    const output = new Blob([html], { type: "text/html" });
    if (output.size >= MAX_PLAYABLE_FILE_BYTES) {
      throw new Error("HTML preview exceeds YouTube Playables individual file size limits.");
    }
    this.download(output, filename);
  }

  private static download(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
