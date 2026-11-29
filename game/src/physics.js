// physics.js — a small 2D rigid-body engine for Cratefall Workshop.
// Bodies are boxes and circles with position, angle, linear and angular
// velocity. Gravity, impulse collisions with friction and restitution,
// stacking, point-to-point joints (car axles) and radial explosions.

export const GRAVITY = 1600; // pixels per second squared

let nextId = 1;

export function resetIds() {
  nextId = 1;
}

function baseBody(opts) {
  return {
    id: nextId++,
    x: opts.x,
    y: opts.y,
    angle: opts.angle ?? 0,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    va: opts.va ?? 0,
    friction: opts.friction ?? 0.6,
    restitution: opts.restitution ?? 0.05,
    material: opts.material ?? "wood",
    isStatic: !!opts.static,
    touching: false,
  };
}

export function makeBox(opts) {
  const b = baseBody(opts);
  b.kind = "box";
  b.w = opts.w;
  b.h = opts.h;
  if (b.isStatic) {
    b.invMass = 0;
    b.invI = 0;
  } else {
    const mass = (opts.density ?? 1) * (b.w * b.h) / 1600;
    const inertia = mass * (b.w * b.w + b.h * b.h) / 12;
    b.invMass = 1 / mass;
    b.invI = 1 / inertia;
  }
  return b;
}

export function makeCircle(opts) {
  const b = baseBody(opts);
  b.kind = "circle";
  b.r = opts.r;
  if (b.isStatic) {
    b.invMass = 0;
    b.invI = 0;
  } else {
    const mass = (opts.density ?? 1) * Math.PI * b.r * b.r / 1600;
    const inertia = 0.5 * mass * b.r * b.r;
    b.invMass = 1 / mass;
    b.invI = 1 / inertia;
  }
  return b;
}

export function rotate(x, y, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

export function boxCorners(b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  const local = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  return local.map((p) => {
    const r = rotate(p.x, p.y, b.angle);
    return { x: b.x + r.x, y: b.y + r.y };
  });
}

function pointInBox(px, py, box) {
  const local = rotate(px - box.x, py - box.y, -box.angle);
  return Math.abs(local.x) <= box.w / 2 && Math.abs(local.y) <= box.h / 2;
}

// --- collision detection: each returns contacts {a, b, nx, ny, px, py, pen}
// The normal points from a to b.

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return [];
  const d = Math.sqrt(d2) || 0.0001;
  const nx = dx / d;
  const ny = dy / d;
  return [{
    a, b, nx, ny,
    px: a.x + nx * a.r,
    py: a.y + ny * a.r,
    pen: rr - d,
  }];
}

function collideCircleBox(circle, box) {
  // Work in the box's local frame.
  const local = rotate(circle.x - box.x, circle.y - box.y, -box.angle);
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, local.x));
  const cy = Math.max(-hh, Math.min(hh, local.y));
  let nlx;
  let nly;
  let pen;
  let plx;
  let ply;
  if (cx === local.x && cy === local.y) {
    // Circle centre is inside the box: push out along the smallest exit.
    const dxl = hw - Math.abs(local.x);
    const dyl = hh - Math.abs(local.y);
    if (dxl < dyl) {
      nlx = local.x >= 0 ? 1 : -1;
      nly = 0;
      pen = dxl + circle.r;
      plx = local.x + nlx * dxl;
      ply = local.y;
    } else {
      nlx = 0;
      nly = local.y >= 0 ? 1 : -1;
      pen = dyl + circle.r;
      plx = local.x;
      ply = local.y + nly * dyl;
    }
  } else {
    const dx = local.x - cx;
    const dy = local.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= circle.r * circle.r) return [];
    const d = Math.sqrt(d2) || 0.0001;
    nlx = dx / d;
    nly = dy / d;
    pen = circle.r - d;
    plx = cx;
    ply = cy;
  }
  const n = rotate(nlx, nly, box.angle);
  const p = rotate(plx, ply, box.angle);
  // Contact normal must point from a to b; flip when a is the box.
  return [{
    a: circle, b: box, nx: -n.x, ny: -n.y,
    px: box.x + p.x, py: box.y + p.y, pen,
  }];
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let minOverlap = Infinity;
  let best = null;
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const project = (corners, ax) => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of corners) {
      const v = p.x * ax.x + p.y * ax.y;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return [lo, hi];
  };
  for (const ax of axes) {
    const [loA, hiA] = project(cornersA, ax);
    const [loB, hiB] = project(cornersB, ax);
    const overlap = Math.min(hiA, hiB) - Math.max(loA, loB);
    if (overlap <= 0) return [];
    if (overlap < minOverlap) {
      minOverlap = overlap;
      best = ax;
    }
  }
  let nx = best.x;
  let ny = best.y;
  if (nx * dx + ny * dy < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: vertices of one box inside the other (up to two).
  const points = [];
  for (const p of cornersA) if (pointInBox(p.x, p.y, b)) points.push(p);
  for (const p of cornersB) if (pointInBox(p.x, p.y, a)) points.push(p);
  const contacts = [];
  if (points.length === 0) {
    contacts.push({
      a, b, nx, ny,
      px: (a.x + b.x) / 2 + nx * minOverlap / 2,
      py: (a.y + b.y) / 2 + ny * minOverlap / 2,
      pen: minOverlap,
    });
  } else {
    const chosen = points.slice(0, 2);
    for (const p of chosen) {
      contacts.push({ a, b, nx, ny, px: p.x, py: p.y, pen: minOverlap });
    }
  }
  return contacts;
}

export function collide(a, b) {
  if (a.kind === "circle" && b.kind === "circle") return collideCircleCircle(a, b);
  if (a.kind === "circle" && b.kind === "box") return collideCircleBox(a, b);
  if (a.kind === "box" && b.kind === "circle") {
    // Swap so the circle-box routine runs, then flip the normal back.
    const cs = collideCircleBox(b, a);
    for (const c of cs) {
      c.a = a;
      c.b = b;
      c.nx = -c.nx;
      c.ny = -c.ny;
    }
    return cs;
  }
  return collideBoxBox(a, b);
}

// --- solver ---

function separate(c) {
  const { a, b } = c;
  const invSum = a.invMass + b.invMass;
  if (invSum === 0) return;
  const slop = 0.5;
  const corr = Math.max(c.pen - slop, 0) * 0.6 / invSum;
  a.x -= c.nx * corr * a.invMass;
  a.y -= c.ny * corr * a.invMass;
  b.x += c.nx * corr * b.invMass;
  b.y += c.ny * corr * b.invMass;
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.va * ry, y: body.vy + body.va * rx };
}

function applyImpulse(body, jx, jy, px, py) {
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.va += (rx * jy - ry * jx) * body.invI;
}

function solveContact(c) {
  const { a, b } = c;
  const rv = velocityAt(b, c.px, c.py);
  const av = velocityAt(a, c.px, c.py);
  const relX = rv.x - av.x;
  const relY = rv.y - av.y;
  const vn = relX * c.nx + relY * c.ny;
  if (vn > 0) return;
  const rax = c.px - a.x;
  const ray = c.py - a.y;
  const rbx = c.px - b.x;
  const rby = c.py - b.y;
  const raCn = rax * c.ny - ray * c.nx;
  const rbCn = rbx * c.ny - rby * c.nx;
  const massN = a.invMass + b.invMass + a.invI * raCn * raCn + b.invI * rbCn * rbCn;
  if (massN === 0) return;
  const e = vn < -140 ? Math.max(a.restitution, b.restitution) : 0;
  const jn = -(1 + e) * vn / massN;
  applyImpulse(a, -jn * c.nx, -jn * c.ny, c.px, c.py);
  applyImpulse(b, jn * c.nx, jn * c.ny, c.px, c.py);
  // Friction along the tangent.
  const tx = -c.ny;
  const ty = c.nx;
  const rv2 = velocityAt(b, c.px, c.py);
  const av2 = velocityAt(a, c.px, c.py);
  const vt = (rv2.x - av2.x) * tx + (rv2.y - av2.y) * ty;
  const raCt = rax * ty - ray * tx;
  const rbCt = rbx * ty - rby * tx;
  const massT = a.invMass + b.invMass + a.invI * raCt * raCt + b.invI * rbCt * rbCt;
  if (massT === 0) return;
  let jt = -vt / massT;
  const mu = Math.sqrt(a.friction * b.friction);
  const maxF = mu * jn;
  jt = Math.max(-maxF, Math.min(maxF, jt));
  applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
  applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
  a.touching = true;
  b.touching = true;
}

function anchorWorld(body, ax, ay) {
  const r = rotate(ax, ay, body.angle);
  return { x: body.x + r.x, y: body.y + r.y };
}

function solveJoint(joint) {
  const pa = anchorWorld(joint.a, joint.ax, joint.ay);
  const pb = anchorWorld(joint.b, joint.bx, joint.by);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
  const err = dist - joint.rest;
  if (Math.abs(err) < 0.01) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const rax = pa.x - joint.a.x;
  const ray = pa.y - joint.a.y;
  const rbx = pb.x - joint.b.x;
  const rby = pb.y - joint.b.y;
  const raCn = rax * ny - ray * nx;
  const rbCn = rbx * ny - rby * nx;
  const massSum = joint.a.invMass + joint.b.invMass +
    joint.a.invI * raCn * raCn + joint.b.invI * rbCn * rbCn;
  if (massSum === 0) return;
  const lambda = err * 0.7 / massSum;
  applyImpulse(joint.a, nx * lambda / Math.max(1, 60), ny * lambda / Math.max(1, 60), pa.x, pa.y);
  applyImpulse(joint.b, -nx * lambda / Math.max(1, 60), -ny * lambda / Math.max(1, 60), pb.x, pb.y);
  // Positional pull so axles stay attached even under load.
  const corrA = joint.a.invMass / (joint.a.invMass + joint.b.invMass || 1);
  joint.a.x += nx * err * 0.35 * corrA;
  joint.a.y += ny * err * 0.35 * corrA;
  joint.b.x -= nx * err * 0.35 * (1 - corrA);
  joint.b.y -= ny * err * 0.35 * (1 - corrA);
}

export function stepWorld(world, dt) {
  const bodies = world.bodies;
  for (const b of bodies) {
    b.touching = false;
    if (b.isStatic) continue;
    b.vy += GRAVITY * dt;
    b.vx *= (1 - 0.04 * dt);
    b.vy *= (1 - 0.01 * dt);
    b.va *= (1 - 0.4 * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.va * dt;
  }
  // Detect contacts once per step, then iterate the solver.
  let contacts = [];
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.isStatic && b.isStatic) continue;
      const found = collide(a, b);
      for (const c of found) contacts.push(c);
    }
  }
  for (const c of contacts) separate(c);
  for (let iter = 0; iter < 7; iter++) {
    for (const joint of world.joints) solveJoint(joint);
    for (const c of contacts) solveContact(c);
  }
  // Settle: bodies resting in contact lose their jitter.
  for (const b of bodies) {
    if (b.isStatic || !b.touching) continue;
    const speed2 = b.vx * b.vx + b.vy * b.vy;
    if (speed2 < 100) {
      b.vx *= 0.82;
      b.vy *= 0.82;
      b.va *= 0.7;
    }
  }
  // Drop anything that fell out of the world.
  world.bodies = bodies.filter((b) => b.y < 4000);
}

export function explode(world, x, y, radius, power) {
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > radius || d === 0) continue;
    const fall = 1 - d / radius;
    const kick = power * fall * Math.min(b.invMass * 30, 2.2);
    b.vx += (dx / d) * kick;
    b.vy += (dy / d) * kick - power * 0.25 * fall;
    b.va += (Math.sin(b.id * 12.9898) * 0.5) * fall * 6;
    b.touching = true;
  }
}
