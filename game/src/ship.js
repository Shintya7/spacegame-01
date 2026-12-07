// Emberlight — the survey skiff Kestrel-9.
// One job: the ship's state and its motion — thrust, drag, drift, fuel,
// hull — nothing about sites, input or drawing.

import {
  SHIP_THRUST, SHIP_DRAG, SHIP_MAX_SPEED, SHIP_RADIUS,
  FUEL_MAX, FUEL_BURN_PER_SEC, HULL_MAX, VIEW_W, VIEW_H,
} from './config.js';

export function makeShip() {
  return {
    x: 200, y: 400, // just clear of Port Meridian
    vx: 0, vy: 0,
    angle: 0, // facing, radians; 0 = east
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    thrusting: false,
    target: null, // site id the autopilot is steering to, or null
    trail: [], // recent positions, for the engine wake
  };
}

export function resetShip(ship) {
  const fresh = makeShip();
  Object.assign(ship, fresh);
}

// Apply one thrust step toward `angle` for dt seconds. Returns fuel burned.
export function thrust(ship, angle, dt) {
  if (ship.fuel <= 0) {
    ship.thrusting = false;
    return 0;
  }
  const burn = Math.min(FUEL_BURN_PER_SEC * dt, ship.fuel);
  ship.fuel -= burn;
  ship.vx += Math.cos(angle) * SHIP_THRUST * dt;
  ship.vy += Math.sin(angle) * SHIP_THRUST * dt;
  ship.angle = angle;
  ship.thrusting = true;
  return burn;
}

export function brake(ship, dt) {
  // Retro burn: kills velocity fast, costs a little fuel.
  if (ship.fuel <= 0) return;
  const burn = Math.min(FUEL_BURN_PER_SEC * 0.6 * dt, ship.fuel);
  ship.fuel -= burn;
  const k = Math.max(0, 1 - 3.2 * dt);
  ship.vx *= k;
  ship.vy *= k;
  ship.thrusting = false;
}

// Integrate motion: drag, speed cap, soft bounce off the chart edge.
export function stepShip(ship, dt) {
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const m = SHIP_RADIUS + 4;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > VIEW_W - m) { ship.x = VIEW_W - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > VIEW_H - m) { ship.y = VIEW_H - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  if (!ship.thrusting) ship.trail.shift();
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function damage(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
  return ship.hull;
}

export function refuel(ship, amount) {
  ship.fuel = Math.min(FUEL_MAX, ship.fuel + amount);
}
