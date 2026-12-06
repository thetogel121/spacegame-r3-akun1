// The salvage tug: thrust with visible drift, a grapple arm, and a tow cable
// that drags the wreck behind it. Heavy tows are slow and thirsty.
import { CONFIG } from './config.js';
import { dist } from './random.js';

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    thrusting: false, turning: 0,
    tow: null, towSlack: 0,
    invulnUntil: 0, docked: false,
  };
}

export function updateShip(ship, input, dt, run, world) {
  const now = run.time;
  ship.thrusting = false;
  ship.turning = 0;
  const towMass = ship.tow ? ship.tow.mass : 0;
  const accel = CONFIG.thrust / (1 + towMass * 0.35);
  if (run.phase !== 'play') return;

  if (input.left) { ship.angle -= 2.6 * dt; ship.turning = -1; }
  if (input.right) { ship.angle += 2.6 * dt; ship.turning = 1; }
  if (input.thrust && run.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.thrusting = true;
    run.fuel = Math.max(0, run.fuel - (CONFIG.thrustDrain + (ship.tow ? CONFIG.towDrain : 0)) * dt);
  }
  if (input.brake) {
    const f = Math.exp(-CONFIG.brake * dt);
    ship.vx *= f; ship.vy *= f;
  }
  // Gentle drag, then clamp speed.
  const dragF = Math.exp(-CONFIG.drag * dt);
  ship.vx *= dragF; ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(CONFIG.worldW - 30, ship.x));
  ship.y = Math.max(30, Math.min(CONFIG.worldH - 30, ship.y));
  if (ship.x === 30 || ship.x === CONFIG.worldW - 30) ship.vx *= -0.4;
  if (ship.y === 30 || ship.y === CONFIG.worldH - 30) ship.vy *= -0.4;

  // Tow physics: the wreck trails behind on a springy cable.
  if (ship.tow) {
    const w = ship.tow;
    const dx = ship.x - w.x, dy = ship.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const rest = 90 + w.radius;
    if (d > rest) {
      const pull = Math.min(260, (d - rest) * 4);
      w.vx += (dx / d) * pull * dt * 2.2;
      w.vy += (dy / d) * pull * dt * 2.2;
      ship.vx -= (dx / d) * pull * dt * 0.35;
      ship.vy -= (dy / d) * pull * dt * 0.35;
    }
    w.vx *= Math.exp(-0.6 * dt); w.vy *= Math.exp(-0.6 * dt);
    w.x += w.vx * dt; w.y += w.vy * dt;
    w.angle += w.spin * dt;
  }

  // Docked at the mothership: refuel, and never drift away while docked.
  const dockD = dist(ship.x, ship.y, world.mothership.x, world.mothership.y);
  ship.docked = dockD < CONFIG.dockRadius && !ship.tow;
  if (ship.docked && run.fuel < CONFIG.fuelMax) {
    run.fuel = Math.min(CONFIG.fuelMax, run.fuel + CONFIG.refuelRate * dt);
  }
  ship.invulnUntil = Math.max(0, ship.invulnUntil - dt);
  void now;
}

export function nearestWreckInRange(ship, world) {
  let best = null, bestD = CONFIG.grappleRange;
  for (const w of world.wrecks) {
    if (w.delivered) continue;
    const d = dist(ship.x, ship.y, w.x, w.y);
    if (d < bestD) { best = w; bestD = d; }
  }
  return best;
}
