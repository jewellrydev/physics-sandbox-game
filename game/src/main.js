// main.js — Cratefall Workshop's entry point: wires the toolbar,
// mouse and keyboard to the physics world, runs the fixed-step loop,
// and serves the frozen ?shot= scenes used for the screenshots.

import { stepWorld, explode, resetIds } from "./physics.js";
import { spawnPart } from "./materials.js";
import { drawScene, drawGhost, VIEW_W, VIEW_H } from "./render.js";
import { makeWorld, addTower, addPyramid, addCar, addRamp, addBallRain, buildShotScene } from "./scenes.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

// Deterministic random source for scenes (mulberry32).
function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const STEP = 1 / 120;

function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) stepWorld(world, STEP);
}

// --- screenshot mode: build one frozen scene, step it, draw it once ---
const shotName = params.get("shot");
if (shotName) {
  const seed = Number(params.get("seed") ?? 1) || 1;
  resetIds();
  const { world, settleSteps } = buildShotScene(shotName, mulberry32(seed * 7919));
  simulate(world, settleSteps / 60);
  drawScene(ctx, world);
  window.__shotDone = true;
} else {
  startGame();
}

function startGame() {
  resetIds();
  let world = makeWorld();
  addTower(world, 300);
  addPyramid(world, 950);
  addCar(world, 620);
  simulate(world, 0.7);

  let tool = "crate";
  let paused = false;
  let mouse = { x: 0, y: 0, down: false };
  let grabbed = null;
  let grabOffset = { x: 0, y: 0 };
  const rand = mulberry32(Date.now() % 100000);

  const toolButtons = document.querySelectorAll("#tools button");
  toolButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      tool = btn.dataset.tool;
      toolButtons.forEach((b) => b.classList.toggle("active", b === btn));
    });
  });
  document.querySelectorAll("#scenes button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const at = 200 + rand() * 800;
      if (btn.dataset.scene === "tower") addTower(world, at);
      if (btn.dataset.scene === "pyramid") addPyramid(world, at);
      if (btn.dataset.scene === "car") addCar(world, at, 140);
      if (btn.dataset.scene === "ramp") addRamp(world, at);
    });
  });
  document.querySelectorAll("#actions button").forEach((btn) => {
    btn.addEventListener("click", () => runAction(btn.dataset.action));
  });

  function runAction(action) {
    if (action === "rain") addBallRain(world, 12, rand);
    if (action === "boom") explode(world, mouse.x || VIEW_W / 2, mouse.y || 300, 240, 950);
    if (action === "pause") paused = !paused;
    if (action === "clear") {
      world = makeWorld();
    }
  }

  function canvasPos(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left) * (VIEW_W / rect.width),
      y: (evt.clientY - rect.top) * (VIEW_H / rect.height),
    };
  }

  function bodyAt(x, y) {
    for (let i = world.bodies.length - 1; i >= 0; i--) {
      const b = world.bodies[i];
      if (b.isStatic) continue;
      const dx = x - b.x;
      const dy = y - b.y;
      if (b.kind === "circle") {
        if (dx * dx + dy * dy <= b.r * b.r) return b;
      } else if (Math.abs(dx) <= b.w / 2 + 4 && Math.abs(dy) <= b.h / 2 + 4) {
        return b;
      }
    }
    return null;
  }

  canvas.addEventListener("mousedown", (evt) => {
    const pos = canvasPos(evt);
    mouse = { ...pos, down: true };
    const hit = bodyAt(pos.x, pos.y);
    if (hit) {
      grabbed = hit;
      grabOffset = { x: hit.x - pos.x, y: hit.y - pos.y };
    } else {
      const part = spawnPart(tool, pos.x, pos.y, (rand() - 0.5) * 0.2);
      world.bodies.push(part);
      grabbed = part;
      grabOffset = { x: 0, y: 0 };
    }
  });
  window.addEventListener("mousemove", (evt) => {
    const pos = canvasPos(evt);
    mouse = { ...pos, down: mouse.down };
  });
  window.addEventListener("mouseup", () => {
    mouse.down = false;
    grabbed = null;
  });

  window.addEventListener("keydown", (evt) => {
    const tools = ["crate", "ball", "plank", "beam", "stone", "wheel"];
    if (evt.key >= "1" && evt.key <= "6") {
      tool = tools[Number(evt.key) - 1];
      toolButtons.forEach((b) => b.classList.toggle("active", b.dataset.tool === tool));
    }
    if (evt.key === " ") {
      paused = !paused;
      evt.preventDefault();
    }
    if (evt.key === "x" || evt.key === "X") runAction("boom");
    if (evt.key === "r" || evt.key === "R") runAction("rain");
    if (evt.key === "c" || evt.key === "C") runAction("clear");
  });

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!paused) {
      acc += elapsed;
      while (acc >= STEP) {
        if (grabbed && mouse.down) {
          // Spring the grabbed piece toward the pointer so it can be thrown.
          const tx = mouse.x + grabOffset.x;
          const ty = mouse.y + grabOffset.y;
          grabbed.vx += (tx - grabbed.x) * 26 * STEP - grabbed.vx * 6 * STEP;
          grabbed.vy += (ty - grabbed.y) * 26 * STEP - grabbed.vy * 6 * STEP;
          grabbed.va *= 0.9;
        }
        stepWorld(world, STEP);
        acc -= STEP;
      }
    }
    drawScene(ctx, world);
    if (!mouse.down) drawGhost(ctx, tool, mouse.x, mouse.y);
    if (paused) {
      ctx.fillStyle = "rgba(20,28,38,0.45)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 44px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
