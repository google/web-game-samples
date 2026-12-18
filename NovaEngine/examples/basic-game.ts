import { NovaGame } from "../src/engine/NovaGame";
import { GameObject } from "../src/engine/core/GameObject";
import { Scene } from "../src/engine/core/Scene";

/**
 * Minimal game entry point using Nova Engine APIs.
 * Arrow keys / A-D move the player; Space jumps. The scene can be serialized
 * and passed to RuntimeExporter for a generic standalone build.
 */
export function createBasicGame(canvas: HTMLCanvasElement): {
  game: NovaGame;
  scene: Scene;
  destroy: () => void;
} {
  const scene = new Scene("Nova Quickstart");
  const ground = new GameObject("Ground");
  ground.position.set(0, 140);
  ground.width = 640;
  ground.height = 32;
  ground.color = "#5277e8";
  scene.add(ground);

  const player = new GameObject("Player");
  player.shape = "circle";
  player.radius = 24;
  player.position.set(0, 40);
  player.color = "#f4b860";
  player.staticBody = false;
  player.mass = 1;
  player.restitution = 0.15;
  player.animationTracks.push({
    property: "rotation",
    from: 0,
    to: 360,
    duration: 3,
    loop: true,
    easing: "linear",
  });
  scene.add(player);

  const game = new NovaGame(canvas, scene);
  game.physics.gravityY = 900;
  game.physics.onCollision = ({ a, b }) => {
    if (a === player || b === player) player.color = "#62d6b0";
  };

  game.onUpdate = () => {
    const left = game.input.isKeyDown("ArrowLeft") || game.input.isKeyDown("KeyA");
    const right = game.input.isKeyDown("ArrowRight") || game.input.isKeyDown("KeyD");
    player.velocity.x = (Number(right) - Number(left)) * 240;
    if (game.input.wasKeyPressed("Space") && Math.abs(player.velocity.y) < 24) {
      player.velocity.y = -480;
    }
  };

  game.start();
  return { game, scene, destroy: () => game.destroy() };
}
