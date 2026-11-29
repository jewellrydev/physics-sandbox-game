// scenes.js — ready-made constructions for Cratefall Workshop:
// a crate tower, a pyramid, a jointed car and a launch ramp, plus
// the frozen scenes the screenshot hooks (?shot=...) present.

import { makeBox } from "./physics.js";
import { spawnPart, spawnStatic } from "./materials.js";
import { FLOOR_Y, VIEW_W } from "./render.js";

export function makeWorld() {
  const world = { bodies: [], joints: [] };
  const ground = spawnStatic("ground", VIEW_W / 2, FLOOR_Y + 20, VIEW_W + 400, 40);
  world.bodies.push(ground);
  const wallL = spawnStatic("ground", -30, 300, 60, 900);
  const wallR = spawnStatic("ground", VIEW_W + 30, 300, 60, 900);
  world.bodies.push(wallL, wallR);
  return world;
}

export function addTower(world, baseX) {
  const size = 46;
  const levels = 6;
  for (let level = 0; level < levels; level++) {
    const y = FLOOR_Y - size / 2 - level * (size + 14);
    const left = spawnPart("crate", baseX - size / 2 - 4, y);
    const right = spawnPart("crate", baseX + size / 2 + 4, y);
    world.bodies.push(left, right);
    if (level < levels - 1) {
      const plank = spawnPart("plank", baseX, y - size / 2 - 7, 0, { w: 150 });
      world.bodies.push(plank);
    }
  }
  const crown = spawnPart("ball", baseX, FLOOR_Y - levels * (size + 14) - 24);
  world.bodies.push(crown);
}

export function addPyramid(world, baseX) {
  // Stepped pyramid with a wooden shelf between rows, so every layer
  // rests flat and the whole build stands like a player made it.
  const size = 46;
  const rows = 4;
  let topY = FLOOR_Y;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = topY - size / 2;
    for (let i = 0; i < count; i++) {
      const x = baseX + (i - (count - 1) / 2) * (size + 1);
      world.bodies.push(spawnPart("crate", x, y));
    }
    topY -= size;
    if (row < rows - 1) {
      const shelf = spawnPart("beam", baseX, topY - 7, 0, { w: count * (size + 1) + 26, h: 14 });
      world.bodies.push(shelf);
      topY -= 14;
    }
  }
  const capstone = spawnPart("stone", baseX, topY - 17);
  world.bodies.push(capstone);
}

export function addCar(world, baseX, speed = 0) {
  const floorTop = FLOOR_Y;
  const wheelR = 21;
  const wheelY = floorTop - wheelR;
  const bodyY = wheelY - 34;
  const body = spawnPart("beam", baseX, bodyY, 0, { w: 150, h: 20 });
  const cabin = spawnPart("crate", baseX - 8, bodyY - 32, 0, { w: 56, h: 42 });
  const wheelA = spawnPart("wheel", baseX - 48, wheelY);
  const wheelB = spawnPart("wheel", baseX + 48, wheelY);
  for (const part of [body, cabin, wheelA, wheelB]) {
    part.vx = speed;
    world.bodies.push(part);
  }
  world.joints.push({ a: wheelA, b: body, ax: 0, ay: 0, bx: -48, by: 24, rest: 0 });
  world.joints.push({ a: wheelB, b: body, ax: 0, ay: 0, bx: 48, by: 24, rest: 0 });
  world.joints.push({ a: cabin, b: body, ax: 0, ay: 21, bx: -8, by: -10, rest: 0 });
  return { body, cabin, wheelA, wheelB };
}

export function addRamp(world, baseX) {
  const ramp = spawnStatic("ramp", baseX, FLOOR_Y - 52, 330, 22, -0.32);
  world.bodies.push(ramp);
  const lip = spawnStatic("ramp", baseX + 168, FLOOR_Y - 108, 60, 16, -0.32);
  world.bodies.push(lip);
}

// Deterministic rain of rubber balls across the top of the scene.
export function addBallRain(world, count, rand) {
  for (let i = 0; i < count; i++) {
    const x = 90 + rand() * (VIEW_W - 180);
    const y = -30 - rand() * 190;
    const ball = spawnPart("ball", x, y);
    ball.vx = (rand() - 0.5) * 130;
    ball.vy = rand() * 120;
    world.bodies.push(ball);
  }
}

// The four frozen screenshot scenes. Each returns the world to draw.
export function buildShotScene(name, rand) {
  const world = makeWorld();
  if (name === "start") {
    addTower(world, 300);
    addPyramid(world, 950);
    const car = addCar(world, 620);
    car.body.material = "beam";
    return { world, settleSteps: 40 };
  }
  if (name === "play") {
    addPyramid(world, 420);
    addTower(world, 1010);
    addBallRain(world, 15, rand);
    return { world, settleSteps: 62 };
  }
  if (name === "collapse") {
    addTower(world, 560);
    addPyramid(world, 1020);
    // A heavy wrecking ball already smashing into the tower's base.
    const wreck = spawnPart("ball", 350, FLOOR_Y - 60, 0, { r: 30, density: 3.2 });
    wreck.vx = 620;
    world.bodies.push(wreck);
    return { world, settleSteps: 52, wreck };
  }
  // "end": the car has just launched off the ramp, caught mid-flight.
  addRamp(world, 950);
  addPyramid(world, 240);
  const car = addCar(world, 700, 0);
  // Pick the finished car up and throw it off the ramp's lip.
  const throwParts = [car.body, car.cabin, car.wheelA, car.wheelB];
  for (const part of throwParts) {
    part.x += 330;
    part.y -= 235;
    part.vx = 430;
    part.vy = -260;
  }
  car.body.angle = -0.18;
  car.cabin.angle = -0.18;
  car.wheelA.va = 9;
  car.wheelB.va = 9;
  return { world, settleSteps: 15, car };
}
