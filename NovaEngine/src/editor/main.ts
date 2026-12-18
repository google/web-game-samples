import { NovaGame } from "../engine/NovaGame";
import { GameObject } from "../engine/core/GameObject";
import { Scene } from "../engine/core/Scene";
import { AssetManager } from "../engine/assets/AssetManager";
import { SceneExporter } from "../engine/export/SceneExporter";
import { RuntimeExporter } from "../engine/export/RuntimeExporter";
import { AnimationSystem } from "../engine/animation/AnimationSystem";
import { AnimatableProperty } from "../engine/core/GameObject";
import { YouTubePlayablesAdapter } from "../playables/PlayablesAdapter";
import "./style.css";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Missing #app root.");

app.innerHTML = `<header class="topbar">
  <div class="brand"><span class="brand-mark">N</span><div><strong>Nova Engine</strong><small>2D Editor · v1.0</small></div></div>
  <div class="top-actions"><span class="status">● Local preview</span>
    <button id="add-rect">＋ Rectangle</button><button id="add-circle" class="secondary">＋ Circle</button>
    <button id="import-asset" class="secondary">Import Asset</button><button id="load-project" class="secondary">Load Project</button>
    <button id="save-project" class="secondary">Save Project</button><button id="export-game">Export Game</button>
    <input id="asset-input" type="file" accept="image/*,audio/*" multiple hidden>
    <input id="project-input" type="file" accept=".json,application/json" hidden>
  </div>
</header>
<main class="workspace">
  <aside class="panel hierarchy"><div class="panel-heading">SCENE HIERARCHY</div><div id="object-list"></div>
    <div class="hint">Select an object to edit. Dragging and parenting are available through the inspector.</div>
    <div class="panel-heading">ASSETS</div><div id="asset-list" class="hint">No imported assets.</div>
  </aside>
  <section class="center"><div class="viewport-heading"><span>MAIN SCENE</span><span>Canvas 2D · Live runtime</span></div>
    <div class="canvas-wrap"><canvas id="game-canvas" aria-label="Game scene preview"></canvas></div>
    <div class="bottom-bar"><span>Scene: <span id="scene-name">Main Scene</span></span><span id="object-count">0 objects</span><span>Fixed-step runtime · 60 FPS</span></div>
  </section>
  <aside class="panel inspector"><div class="panel-heading">INSPECTOR</div><div id="inspector-content" class="inspector-content"><div class="empty">Select an object in the hierarchy.</div></div></aside>
</main><footer>Nova Engine <span>TypeScript + Canvas 2D · Development build</span></footer>`;

let scene = new Scene();
const floor = new GameObject("Ground");
floor.position.set(0, 115); floor.width = 480; floor.height = 30; floor.color = "#5277e8";
scene.add(floor);
const player = new GameObject("Player");
player.shape = "circle"; player.radius = 28; player.position.set(-110, 30);
player.color = "#f4b860"; player.staticBody = false; player.restitution = .25;
scene.add(player);

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas")!;
const list = document.querySelector<HTMLDivElement>("#object-list")!;
const inspector = document.querySelector<HTMLDivElement>("#inspector-content")!;
const count = document.querySelector<HTMLSpanElement>("#object-count")!;
const assetList = document.querySelector<HTMLDivElement>("#asset-list")!;
const sceneName = document.querySelector<HTMLSpanElement>("#scene-name")!;
const game = new NovaGame(canvas, scene);
game.physics.gravityY = 900;
let assets = new AssetManager();
const playables = new YouTubePlayablesAdapter();
let selectedId: string | null = player.id;
let sdkPaused = false;
let editorInitialized = false;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function renderList(): void {
  list.replaceChildren();
  for (const object of scene.objects) {
    const row = el("button", "object-row" + (object.id === selectedId ? " selected" : ""),
      (object.shape === "circle" ? "◉  " : "▰  ") + object.name);
    row.type = "button";
    row.addEventListener("click", () => { selectedId = object.id; renderEditor(); });
    let depth = 0, parent = object.parentId;
    while (parent && depth < scene.objects.length) {
      depth++;
      parent = scene.find(parent)?.parentId ?? null;
    }
    row.style.marginLeft = (8 + depth * 12) + "px";
    row.style.width = "calc(100% - " + (16 + depth * 12) + "px)";
    list.append(row);
  }
  count.textContent = scene.objects.length + " objects";
  sceneName.textContent = scene.name;
}

function renderAssets(): void {
  assetList.replaceChildren();
  const records = assets.list();
  if (!records.length) { assetList.textContent = "No imported assets."; return; }
  for (const asset of records) {
    const row = el("div", "asset-row");
    const use = el("button", "asset-use", (asset.kind === "image" ? "▧  " : "♫  ") + asset.name);
    use.type = "button";
    use.title = asset.kind === "image" ? "Assign image to selected object" : "Preview audio";
    use.addEventListener("click", async () => {
      const object = selectedId ? scene.find(selectedId) : undefined;
      if (asset.kind === "image") {
        if (!object) { alert("Select an object before assigning an image."); return; }
        try {
          object.image = await assets.loadImage(asset.url);
          object.assetId = asset.id;
          object.width = object.width || 128;
          object.height = object.height || 128;
          renderEditor();
        } catch (error) { alert(error instanceof Error ? error.message : String(error)); }
      } else {
        await game.audio.play(asset.url).catch(error => alert(error instanceof Error ? error.message : String(error)));
      }
    });
    const remove = el("button", "asset-remove", "×");
    remove.type = "button"; remove.title = "Remove asset";
    remove.addEventListener("click", () => {
      if (asset.kind === "audio") game.audio.stopAll();
      for (const object of scene.objects) if (object.assetId === asset.id) {
        object.image = undefined; object.assetId = null;
      }
      assets.remove(asset.id); renderAssets();
    });
    row.append(use, remove); assetList.append(row);
  }
}

function bindNumber(id: string, apply: (value: number) => void): void {
  inspector.querySelector<HTMLInputElement>("#" + id)?.addEventListener("input", event => {
    const value = Number((event.currentTarget as HTMLInputElement).value);
    if (Number.isFinite(value)) apply(value);
  });
}

function renderEditor(): void {
  renderList(); inspector.replaceChildren();
  const object = selectedId ? scene.find(selectedId) : undefined;
  if (!object) { inspector.append(el("div", "empty", "Select an object in the hierarchy.")); return; }
  inspector.innerHTML = `<label>NAME<input id="name" maxlength="80"></label>
  <label>PARENT<select id="parent"><option value="">None (root)</option></select></label>
  <div class="section-label">TRANSFORM</div><div class="field-grid">
    <label>POSITION X<input id="x" type="number"></label><label>POSITION Y<input id="y" type="number"></label>
    <label>ROTATION<input id="rotation" type="number"></label><label>SCALE X<input id="sx" type="number" step=".1"></label>
    <label>SCALE Y<input id="sy" type="number" step=".1"></label><label>LAYER<input id="layer" type="number"></label>
    <label>WIDTH<input id="width" type="number"></label><label>HEIGHT<input id="height" type="number"></label>
    <label>COLOR<input id="color" type="color"></label></div>
  <div class="section-label">PHYSICS</div><label>BODY TYPE<select id="body"><option value="static">Static</option><option value="dynamic">Dynamic</option></select></label>
  <label>MASS<input id="mass" type="number" min=".01" step=".1"></label>
  <label>RESTITUTION<input id="bounce" type="number" min="0" max="1" step=".05"></label>
  <div class="section-label">RENDER</div><label>VISIBILITY<select id="visible"><option value="true">Visible</option><option value="false">Hidden</option></select></label>
  <label>OPACITY<input id="opacity" type="number" min="0" max="1" step=".05"></label>
  <div class="section-label">ANIMATION / TWEEN</div>
  <label>PROPERTY<select id="tween-property"><option value="x">Position X</option><option value="y">Position Y</option><option value="rotation">Rotation</option><option value="scaleX">Scale X</option><option value="scaleY">Scale Y</option><option value="opacity">Opacity</option></select></label>
  <div class="field-grid"><label>TARGET<input id="tween-target" type="number" step=".1"></label><label>DURATION (S)<input id="tween-duration" type="number" min=".01" step=".1" value="1"></label></div>
  <label>EASING<select id="tween-easing"><option value="easeInOut">Ease In / Out</option><option value="linear">Linear</option></select></label>
  <label><input id="tween-loop" type="checkbox"> LOOP</label><label><input id="tween-pingpong" type="checkbox"> PING PONG</label>
  <button id="play-tween" type="button" class="secondary">Add Runtime Tween</button>
  <button id="cancel-tween" type="button" class="secondary">Clear Runtime Tweens</button>
  <div class="section-label">OBJECT</div><button id="delete-object" class="danger" type="button">Delete object</button>`;

  const set = (id: string, value: string): void => {
    const field = inspector.querySelector<HTMLInputElement | HTMLSelectElement>("#" + id);
    if (field) field.value = value;
  };
  set("name", object.name);
  const parentSelect = inspector.querySelector<HTMLSelectElement>("#parent")!;
  for (const candidate of scene.objects) {
    if (candidate.id === object.id) continue;
    const option = document.createElement("option");
    option.value = candidate.id; option.textContent = candidate.name; parentSelect.append(option);
  }
  set("parent", object.parentId ?? "");
  set("x", String(object.position.x)); set("y", String(object.position.y));
  set("rotation", String(object.rotation)); set("sx", String(object.scale.x)); set("sy", String(object.scale.y));
  set("layer", String(object.layer)); set("width", String(object.width)); set("height", String(object.height));
  set("color", object.color); set("body", object.staticBody ? "static" : "dynamic");
  set("mass", String(object.mass)); set("bounce", String(object.restitution));
  set("visible", String(object.visible)); set("opacity", String(object.opacity));
  set("tween-target", String(object.position.x));

  inspector.querySelector<HTMLInputElement>("#name")?.addEventListener("input", event => {
    object.name = (event.currentTarget as HTMLInputElement).value; renderList();
  });
  parentSelect.addEventListener("change", () => {
    try { scene.setParent(object.id, parentSelect.value || null); renderEditor(); }
    catch (error) { alert(error instanceof Error ? error.message : String(error)); parentSelect.value = object.parentId ?? ""; }
  });
  bindNumber("x", value => object.position.x = value);
  bindNumber("y", value => object.position.y = value);
  bindNumber("rotation", value => object.rotation = value);
  bindNumber("sx", value => object.scale.x = value);
  bindNumber("sy", value => object.scale.y = value);
  bindNumber("layer", value => object.layer = value);
  bindNumber("width", value => object.width = Math.max(1, value));
  bindNumber("height", value => object.height = Math.max(1, value));
  bindNumber("mass", value => object.mass = Math.max(.01, value));
  bindNumber("bounce", value => object.restitution = Math.max(0, Math.min(1, value)));
  bindNumber("opacity", value => object.opacity = Math.max(0, Math.min(1, value)));
  inspector.querySelector<HTMLInputElement>("#color")?.addEventListener("input", event => object.color = (event.currentTarget as HTMLInputElement).value);
  inspector.querySelector<HTMLSelectElement>("#body")?.addEventListener("change", event => object.staticBody = (event.currentTarget as HTMLSelectElement).value === "static");
  inspector.querySelector<HTMLSelectElement>("#visible")?.addEventListener("change", event => object.visible = (event.currentTarget as HTMLSelectElement).value === "true");
  inspector.querySelector<HTMLSelectElement>("#tween-property")?.addEventListener("change", event => {
    const property = (event.currentTarget as HTMLSelectElement).value as AnimatableProperty;
    const current: Record<AnimatableProperty, number> = {
      x: object.position.x, y: object.position.y, rotation: object.rotation,
      scaleX: object.scale.x, scaleY: object.scale.y, opacity: object.opacity,
    };
    set("tween-target", String(current[property]));
  });
  inspector.querySelector("#play-tween")?.addEventListener("click", () => {
    const property = inspector.querySelector<HTMLSelectElement>("#tween-property")!.value as AnimatableProperty;
    const target = Number(inspector.querySelector<HTMLInputElement>("#tween-target")!.value);
    const duration = Number(inspector.querySelector<HTMLInputElement>("#tween-duration")!.value);
    const current: Record<AnimatableProperty, number> = {
      x: object.position.x, y: object.position.y, rotation: object.rotation,
      scaleX: object.scale.x, scaleY: object.scale.y, opacity: object.opacity,
    };
    const easing = inspector.querySelector<HTMLSelectElement>("#tween-easing")!.value as "linear" | "easeInOut";
    const loop = inspector.querySelector<HTMLInputElement>("#tween-loop")!.checked;
    const pingPong = inspector.querySelector<HTMLInputElement>("#tween-pingpong")!.checked;
    try {
      game.animations.addTrack(object, { property, from: current[property], to: target, duration, easing, loop: loop || pingPong, pingPong });
    } catch (error) { alert(error instanceof Error ? error.message : String(error)); }
  });
  inspector.querySelector("#cancel-tween")?.addEventListener("click", () => { game.animations.cancel(object); object.animationTracks = []; });
  inspector.querySelector("#delete-object")?.addEventListener("click", () => {
    game.animations.cancel(object); scene.remove(object.id); selectedId = scene.objects[0]?.id ?? null; renderEditor();
  });
}

function addObject(shape: "rect" | "circle"): void {
  const object = new GameObject(shape === "rect" ? "Rectangle" : "Circle");
  object.shape = shape; object.position.set(Math.random() * 220 - 110, Math.random() * 120 - 60);
  object.color = shape === "rect" ? "#6c8cff" : "#62d6b0";
  scene.add(object); selectedId = object.id; renderEditor();
}

async function restoreProject(parsed: { format?: string; version?: number; scene?: unknown; assets?: unknown }): Promise<void> {
  if (parsed.version !== 1 || !parsed.scene) throw new Error("Unsupported Nova project version.");
  const restoredScene = Scene.deserialize(JSON.stringify(parsed.scene));
  const restoredAssets = new AssetManager();
  try {
    restoredAssets.restore(parsed.assets);
    for (const object of restoredScene.objects) {
      const asset = object.assetId ? restoredAssets.get(object.assetId) : undefined;
      if (object.assetId && !asset) throw new Error("Project scene references a missing asset.");
      if (asset?.kind === "image") object.image = await restoredAssets.loadImage(asset.url);
    }
  } catch (error) { restoredAssets.destroy(); throw error; }
  assets.destroy();
  assets = restoredAssets;
  scene = restoredScene;
  game.setScene(scene);
  selectedId = scene.objects[0]?.id ?? null;
}

async function saveCloudProject(finalFlush = false): Promise<void> {
  const project = await SceneExporter.serializeProject(scene, assets, finalFlush ? 24 * 1024 : 1.5 * 1024 * 1024);
  const data = JSON.stringify(project);
  if (data.length * 2 > 3 * 1024 * 1024) throw new Error("Cloud project save exceeds YouTube's 3 MiB save limit. Use Save Project to keep the full project locally.");
  await playables.saveData(data, { finalFlush });
}

document.querySelector("#add-rect")?.addEventListener("click", () => addObject("rect"));
document.querySelector("#add-circle")?.addEventListener("click", () => addObject("circle"));
document.querySelector("#import-asset")?.addEventListener("click", () => document.querySelector<HTMLInputElement>("#asset-input")?.click());
document.querySelector<HTMLInputElement>("#asset-input")?.addEventListener("change", async event => {
  for (const file of Array.from((event.currentTarget as HTMLInputElement).files ?? [])) {
    try {
      const asset = assets.importFile(file);
      if (asset.kind === "image") {
        const image = await assets.loadImage(asset.url), object = new GameObject(file.name);
        object.image = image; object.assetId = asset.id; object.width = image.naturalWidth; object.height = image.naturalHeight;
        object.scale.set(Math.min(1, 240 / object.width), Math.min(1, 180 / object.height));
        scene.add(object); selectedId = object.id;
      }
    } catch (error) { alert(error instanceof Error ? error.message : String(error)); }
  }
  renderAssets(); renderEditor();
});
document.querySelector("#save-project")?.addEventListener("click", () => {
  void SceneExporter.downloadProject(scene, assets).catch(error => alert(error instanceof Error ? error.message : String(error)));
  void saveCloudProject().catch(error => console.warn("[Nova] Cloud project save failed.", error));
  if (!playables.inPlayablesEnvironment) {
    try { localStorage.setItem("nova-scene", scene.serialize()); }
    catch (error) { console.warn("[Nova] Local scene save failed.", error); }
  }
});
document.querySelector("#export-game")?.addEventListener("click", () => {
  void RuntimeExporter.download(scene, assets, { title: scene.name }).catch(error => alert(error instanceof Error ? error.message : String(error)));
});
const loadInput = document.querySelector<HTMLInputElement>("#project-input");
document.querySelector("#load-project")?.addEventListener("click", () => loadInput?.click());
loadInput?.addEventListener("change", async event => {
  const file = (event.currentTarget as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text()) as { format?: string; version?: number; scene?: unknown; assets?: unknown };
    if (parsed.format === "nova-project") await restoreProject(parsed);
    else {
      scene = Scene.deserialize(JSON.stringify(parsed));
      game.setScene(scene); selectedId = scene.objects[0]?.id ?? null;
    }
    renderAssets(); renderEditor();
  } catch (error) { alert(error instanceof Error ? error.message : String(error)); }
  finally { loadInput.value = ""; }
});

game.onFirstFrame = () => { playables.firstFrameReady(); playables.gameReady(); };
playables.onPause(() => {
  sdkPaused = true;
  app.inert = true;
  game.stop();
  game.audio.stopAll();
  void game.audio.suspend();
  void saveCloudProject(true).catch(error => console.warn("[Nova] Final pause save failed or exceeded the 64 KiB flush limit.", error));
});
playables.onResume(() => {
  sdkPaused = false;
  app.inert = false;
  if (playables.isAudioEnabled()) void game.audio.resume();
  if (editorInitialized) game.start();
});
playables.onAudioEnabledChange(enabled => {
  game.audio.setMuted(!enabled);
  if (!enabled) { game.audio.stopAll(); void game.audio.suspend(); }
  else if (game.input.isEnabled) void game.audio.resume();
});

async function initializeEditor(): Promise<void> {
  await playables.initialize();
  game.audio.setMuted(!playables.isAudioEnabled());
  const cloudSave = await playables.loadData().catch(error => {
    console.warn("[Nova] Cloud save load failed; continuing with the starter scene.", error);
    return null;
  });
  if (cloudSave) {
    try {
      const parsed = JSON.parse(cloudSave) as { format?: string; version?: number; scene?: unknown; assets?: unknown };
      if (parsed.format === "nova-project") await restoreProject(parsed);
      else { scene = Scene.deserialize(cloudSave); game.setScene(scene); selectedId = scene.objects[0]?.id ?? null; }
    } catch (error) { console.warn("[Nova] Ignoring invalid cloud save.", error); }
  } else if (!playables.inPlayablesEnvironment) {
    try {
      const saved = localStorage.getItem("nova-scene");
      if (saved) { scene = Scene.deserialize(saved); game.setScene(scene); selectedId = scene.objects[0]?.id ?? null; }
    } catch { try { localStorage.removeItem("nova-scene"); } catch { /* Storage may be disabled. */ } }
  }
  renderAssets(); renderEditor(); editorInitialized = true; if (!sdkPaused) game.start();
}
void initializeEditor().catch(error => {
  console.error("[Nova] Editor initialization failed.", error);
  const status = document.querySelector<HTMLElement>(".status");
  if (status) status.textContent = "● Initialization error";
});
