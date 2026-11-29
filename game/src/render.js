// render.js — draws the Cratefall Workshop world on a 2D canvas:
// a sky, hills and ground, then every body with a material look
// (wood grain on crates, speckled stone, glossy rubber balls,
// spoked wheels) and the axle joints as bolts and bars.

import { boxCorners } from "./physics.js";

export const VIEW_W = 1280;
export const VIEW_H = 628;
export const FLOOR_Y = 588;

// A tiny deterministic random source so speckles and grain sit still.
function seeded(seed) {
  let t = seed * 2654435761 % 4294967296;
  return () => {
    t = (t * 1664525 + 1013904223) % 4294967296;
    return t / 4294967296;
  };
}

export function drawScene(ctx, world) {
  drawBackdrop(ctx);
  for (const joint of world.joints) drawJoint(ctx, joint);
  for (const b of world.bodies) drawBody(ctx, b);
}

function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, "#7fb2dd");
  sky.addColorStop(0.7, "#a8cbe8");
  sky.addColorStop(1, "#cfe3f2");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun and clouds.
  ctx.fillStyle = "#ffdf6b";
  ctx.beginPath();
  ctx.arc(1150, 78, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (const [cx, cy, s] of [[180, 70, 1], [430, 44, 0.7], [760, 88, 1.2], [990, 52, 0.8]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, cy + 4 * s, 36 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = "#8fbc7a";
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.quadraticCurveTo(240, FLOOR_Y - 120, 520, FLOOR_Y - 40);
  ctx.quadraticCurveTo(820, FLOOR_Y - 130, 1080, FLOOR_Y - 50);
  ctx.quadraticCurveTo(1200, FLOOR_Y - 80, 1280, FLOOR_Y - 30);
  ctx.lineTo(1280, FLOOR_Y);
  ctx.closePath();
  ctx.fill();
  // Ground strip.
  ctx.fillStyle = "#6d5136";
  ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y);
  ctx.fillStyle = "#7fae56";
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 9);
}

function drawJoint(ctx, joint) {
  const a = joint.a;
  const b = joint.b;
  ctx.strokeStyle = "#3c4652";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.kind === "circle") drawCircle(ctx, b);
  else drawBox(ctx, b);
  ctx.restore();
}

function drawBox(ctx, b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  const rnd = seeded(b.id);
  if (b.material === "stone" || b.material === "ground" || b.material === "ramp") {
    ctx.fillStyle = b.material === "stone" ? "#9aa3ab" : "#8a715a";
    ctx.fillRect(-hw, -hh, b.w, b.h);
    ctx.strokeStyle = "rgba(40,45,50,0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    ctx.fillStyle = "rgba(60,66,72,0.35)";
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc((rnd() - 0.5) * (b.w - 10), (rnd() - 0.5) * (b.h - 8), 1.6 + rnd() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Wood family: crate, plank, beam each get their own tone.
  const tones = {
    wood: ["#c98d4b", "#a96f33"],
    plank: ["#dcb26a", "#bd8f42"],
    beam: ["#9c6b38", "#7d5227"],
  };
  const [light, dark] = tones[b.material] ?? tones.wood;
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, b.w, b.h);
  // Grain lines along the long axis.
  ctx.strokeStyle = "rgba(90,55,20,0.35)";
  ctx.lineWidth = 1.4;
  const horizontal = b.w >= b.h;
  const lines = Math.max(2, Math.floor((horizontal ? b.h : b.w) / 13));
  for (let i = 1; i <= lines; i++) {
    const off = -((horizontal ? b.h : b.w) / 2) + (horizontal ? b.h : b.w) * i / (lines + 1);
    ctx.beginPath();
    if (horizontal) {
      ctx.moveTo(-hw + 3, off);
      ctx.bezierCurveTo(-hw * 0.3, off + (rnd() - 0.5) * 3, hw * 0.3, off - (rnd() - 0.5) * 3, hw - 3, off);
    } else {
      ctx.moveTo(off, -hh + 3);
      ctx.lineTo(off, hh - 3);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(70,42,14,0.8)";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-hw, -hh, b.w, b.h);
  if (b.material === "wood") {
    // Crate cross-brace.
    ctx.strokeStyle = "rgba(90,55,20,0.5)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-hw + 3, -hh + 3);
    ctx.lineTo(hw - 3, hh - 3);
    ctx.moveTo(hw - 3, -hh + 3);
    ctx.lineTo(-hw + 3, hh - 3);
    ctx.stroke();
  }
}

function drawCircle(ctx, b) {
  if (b.material === "wheel") {
    ctx.fillStyle = "#2e2a26";
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#57504a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 3, 0, Math.PI * 2);
    ctx.stroke();
    // Spokes.
    ctx.strokeStyle = "#c8b280";
    ctx.lineWidth = 3.4;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * (b.r - 5), -Math.sin(a) * (b.r - 5));
      ctx.lineTo(Math.cos(a) * (b.r - 5), Math.sin(a) * (b.r - 5));
      ctx.stroke();
    }
    ctx.fillStyle = "#8a6d3b";
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Rubber ball with a glossy highlight.
  const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.2, 0, 0, b.r * 1.15);
  grad.addColorStop(0, "#ff9d5c");
  grad.addColorStop(0.55, "#ef6c2a");
  grad.addColorStop(1, "#c24e14");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath();
  ctx.ellipse(-b.r * 0.38, -b.r * 0.44, b.r * 0.3, b.r * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

export function drawGhost(ctx, kind, x, y) {
  ctx.save();
  ctx.globalAlpha = 0.45;
  const fake = { id: 9999, x, y, angle: 0, material: "wood", kind: "box", w: 46, h: 46 };
  if (kind === "ball" || kind === "wheel") {
    fake.kind = "circle";
    fake.r = kind === "ball" ? 17 : 21;
    fake.material = kind === "ball" ? "rubber" : "wheel";
  } else if (kind === "plank") {
    fake.w = 116; fake.h = 16; fake.material = "plank";
  } else if (kind === "beam") {
    fake.w = 190; fake.h = 22; fake.material = "beam";
  } else if (kind === "stone") {
    fake.w = 52; fake.h = 34; fake.material = "stone";
  }
  ctx.translate(x, y);
  if (fake.kind === "circle") drawCircle(ctx, fake);
  else drawBox(ctx, fake);
  ctx.restore();
}

export { boxCorners };
