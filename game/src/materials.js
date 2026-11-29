// materials.js — the buildable parts of Cratefall Workshop and their
// physical materials: wooden crates and planks, stone blocks, rubber
// balls and wheels. Each factory returns a physics body.

import { makeBox, makeCircle } from "./physics.js";

export const PARTS = {
  crate: { label: "Crate", w: 46, h: 46 },
  ball: { label: "Ball", r: 17 },
  plank: { label: "Plank", w: 116, h: 16 },
  beam: { label: "Beam", w: 190, h: 22 },
  stone: { label: "Stone", w: 52, h: 34 },
  wheel: { label: "Wheel", r: 21 },
};

export function spawnPart(kind, x, y, angle = 0, dims = {}) {
  switch (kind) {
    case "crate":
      return makeBox({ x, y, w: dims.w ?? 46, h: dims.h ?? 46, angle, density: 1, friction: 0.65, restitution: 0.05, material: "wood" });
    case "plank":
      return makeBox({ x, y, w: dims.w ?? 116, h: dims.h ?? 16, angle, density: 0.9, friction: 0.6, restitution: 0.05, material: "plank" });
    case "beam":
      return makeBox({ x, y, w: dims.w ?? 190, h: dims.h ?? 22, angle, density: 1.1, friction: 0.6, restitution: 0.04, material: "beam" });
    case "stone":
      return makeBox({ x, y, w: dims.w ?? 52, h: dims.h ?? 34, angle, density: 2.3, friction: 0.85, restitution: 0.02, material: "stone" });
    case "ball":
      return makeCircle({ x, y, r: dims.r ?? 17, density: dims.density ?? 0.8, friction: 0.35, restitution: 0.86, material: "rubber" });
    case "wheel":
      return makeCircle({ x, y, r: dims.r ?? 21, density: 1, friction: 0.95, restitution: 0.25, material: "wheel" });
    default:
      return makeBox({ x, y, w: 46, h: 46, angle, material: "wood" });
  }
}

export function spawnStatic(kind, x, y, w, h, angle = 0) {
  return makeBox({ x, y, w, h, angle, static: true, friction: 0.9, restitution: 0, material: kind });
}
