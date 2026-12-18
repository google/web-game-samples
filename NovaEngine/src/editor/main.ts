import { NovaGame } from "../engine/NovaGame";
import { GameObject } from "../engine/core/GameObject";
import { Scene } from "../engine/core/Scene";
import "./style.css";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Missing #app root.");

app.innerHTML = `
  <header class="topbar">
    <div class="brand"><span class="brand-mark">N</span><div><strong>Nova Engine</strong><small>2D Editor · Prototype 0.2</small></div></div>
    <div class="top-actions"><span class="status">● Local preview</span><button id="add-rect">＋ Rectangle</button><button id="add-circle" class="secondary">＋ Circle</button></div>
  </header>
  <main class="workspace">
    <aside class="panel hierarchy"><div class="panel-heading">SCENE HIERARCHY</div><div id="object-list"></div><div class="hint">Select an object to edit its properties.</div></aside>
    <section class="center">
      <div class="viewport-heading"><span>MAIN SCENE</span><span>Canvas 2D · 16:9</span></div>
      <div class="canvas-wrap"><canvas id="game-canvas" aria-label="Game scene preview"></canvas></div>
      <div class="bottom-bar"><span>Scene: Main Scene</span><span id="object-count">0 objects</span><span>Nova Runtime</span></div>
    </section>
    <aside class="panel inspector"><div class="panel-heading">INSPECTOR</div><div id="inspector-content" class="inspector-content"><div class="empty">Select an object in the hierarchy.</div></div></aside>
  </main>
  <footer>Nova Engine <span>TypeScript + Canvas 2D · Experimental</span></footer>
`;

const scene = new Scene();
const platform = new GameObject("Blue Platform");
platform.position.set(0, 80); platform.width = 300; platform.height = 36; platform.color = "#5277e8";
scene.add(platform);
const player = new GameObject("Player Orb");
player.shape = "circle"; player.radius = 34; player.position.set(-130, -80); player.color = "#f4b860";
scene.add(player);

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
const list = document.querySelector<HTMLDivElement>("#object-list");
const inspector = document.querySelector<HTMLDivElement>("#inspector-content");
const count = document.querySelector<HTMLSpanElement>("#object-count");
if (!canvas || !list || !inspector || !count) throw new Error("Editor DOM is incomplete.");
const game = new NovaGame(canvas, scene);
game.start();
let selectedId: string | null = player.id;

function addRow(parent: HTMLElement, object: GameObject): void {
  const button = document.createElement("button");
  button.className = "object-row" + (object.id === selectedId ? " selected" : "");
  button.type = "button";
  button.textContent = (object.shape === "circle" ? "◉  " : "▰  ") + object.name;
  button.addEventListener("click", () => { selectedId = object.id; renderEditor(); });
  parent.append(button);
}

function renderEditor(): void {
  list.replaceChildren();
  scene.objects.forEach((object) => addRow(list, object));
  count.textContent = `${scene.objects.length} object${scene.objects.length === 1 ? "" : "s"}`;
  const object = selectedId ? scene.find(selectedId) : undefined;
  inspector.replaceChildren();
  if (!object) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Select an object in the hierarchy.";
    inspector.append(empty);
    return;
  }

  inspector.innerHTML = `
    <label>NAME<input id="prop-name" maxlength="80"></label>
    <div class="section-label">TRANSFORM</div>
    <div class="field-grid">
      <label>POSITION X<input id="pos-x" type="number"></label>
      <label>POSITION Y<input id="pos-y" type="number"></label>
      <label>ROTATION<input id="rotation" type="number"></label>
      <label>SCALE X<input id="scale-x" type="number" step=".1"></label>
      <label>SCALE Y<input id="scale-y" type="number" step=".1"></label>
      <label>COLOR<input id="color" type="color"></label>
    </div>
    <div class="section-label">RENDER</div>
    <label>VISIBILITY<select id="visible"><option value="true">Visible</option><option value="false">Hidden</option></select></label>
    <button id="delete-object" class="danger" type="button">Delete object</button>
  `;
  const setValue = (selector: string, value: string): void => {
    const field = inspector.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
    if (field) field.value = value;
  };
  setValue("#prop-name", object.name);
  setValue("#pos-x", String(object.position.x));
  setValue("#pos-y", String(object.position.y));
  setValue("#rotation", String(object.rotation));
  setValue("#scale-x", String(object.scale.x));
  setValue("#scale-y", String(object.scale.y));
  setValue("#color", object.color);
  setValue("#visible", String(object.visible));

  const bindNumber = (selector: string, apply: (value: number) => void): void => {
    inspector.querySelector<HTMLInputElement>(selector)?.addEventListener("input", (event) => {
      const value = Number((event.currentTarget as HTMLInputElement).value);
      if (Number.isFinite(value)) apply(value);
    });
  };
  inspector.querySelector<HTMLInputElement>("#prop-name")?.addEventListener("input", (event) => {
    object.name = (event.currentTarget as HTMLInputElement).value;
    renderList();
  });
  bindNumber("#pos-x", (value) => object.position.x = value);
  bindNumber("#pos-y", (value) => object.position.y = value);
  bindNumber("#rotation", (value) => object.rotation = value);
  bindNumber("#scale-x", (value) => object.scale.x = value);
  bindNumber("#scale-y", (value) => object.scale.y = value);
  inspector.querySelector<HTMLInputElement>("#color")?.addEventListener("input", (event) => {
    object.color = (event.currentTarget as HTMLInputElement).value;
  });
  inspector.querySelector<HTMLSelectElement>("#visible")?.addEventListener("change", (event) => {
    object.visible = (event.currentTarget as HTMLSelectElement).value === "true";
  });
  inspector.querySelector<HTMLButtonElement>("#delete-object")?.addEventListener("click", () => {
    scene.remove(object.id);
    selectedId = scene.objects[0]?.id ?? null;
    renderEditor();
  });
}

function renderList(): void {
  list.replaceChildren();
  scene.objects.forEach((object) => addRow(list, object));
}

function addObject(shape: "rect" | "circle"): void {
  const object = new GameObject(shape === "rect" ? "Rectangle" : "Circle");
  object.shape = shape;
  object.position.set(Math.random() * 220 - 110, Math.random() * 140 - 70);
  object.color = shape === "rect" ? "#6c8cff" : "#62d6b0";
  scene.add(object);
  selectedId = object.id;
  renderEditor();
}

document.querySelector("#add-rect")?.addEventListener("click", () => addObject("rect"));
document.querySelector("#add-circle")?.addEventListener("click", () => addObject("circle"));
renderEditor();
