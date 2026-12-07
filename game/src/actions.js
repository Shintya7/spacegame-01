// Emberlight — the survey rules.
// One job: everything the pilot can DO — scan, harvest, dock/refuel, the
// autopilot — plus the mission clock and the score. No drawing, no input.

import {
  SCAN_RANGE, HARVEST_RANGE, DOCK_RANGE,
  COST_SCAN, COST_HARVEST, COST_REFUEL,
  MISSION_SOLS, SOL_SECONDS, CARGO_MAX,
  QUOTA_SITES, QUOTA_CARGO, RESOURCES,
  SCORE_PER_SITE, SCORE_PER_RELIC, SCORE_PER_SOL_LEFT,
} from './config.js';
import { siteById, nearestSite, chartedCount, totalYield, distance } from './world.js';
import { thrust, brake, refuel, shipSpeed, damage } from './ship.js';
import { logAdd } from './log.js';

export function makeMission() {
  return {
    solsLeft: MISSION_SOLS,
    cargo: {}, // resource id -> units aboard
    cargoUnits: 0,
    relics: 0,
    score: 0,
    outcome: null, // 'won' | 'lost-fuel' | 'lost-time' | 'lost-hull'
    outcomeText: '',
    banner: null, // {text, until} discovery toast
    bannerUntil: 0,
  };
}

export function cargoValue(mission) {
  let v = 0;
  for (const [id, n] of Object.entries(mission.cargo)) v += (RESOURCES[id]?.value ?? 0) * n;
  return v;
}

function fmtYield(yieldLeft) {
  return Object.entries(yieldLeft)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${n} ${RESOURCES[id].name}`)
    .join(', ');
}

export function describeSite(site) {
  if (!site.charted) return `${site.name} — uncharted. Close in and press E to scan.`;
  const left = fmtYield(site.yieldLeft);
  return left
    ? `${site.name} — charted. Holds: ${left}.`
    : `${site.name} — charted. Picked clean.`;
}

// --- clock ---------------------------------------------------------------

export function tickClock(mission, dt) {
  if (mission.outcome) return;
  mission.solsLeft -= dt / SOL_SECONDS;
  if (mission.solsLeft <= 0) {
    mission.solsLeft = 0;
    mission.outcome = 'lost-time';
    mission.outcomeText = 'The mission window closed with the survey unfinished.';
  }
}

function spendTime(mission, sols) {
  mission.solsLeft = Math.max(0, mission.solsLeft - sols);
  if (mission.solsLeft <= 0 && !mission.outcome) {
    mission.outcome = 'lost-time';
    mission.outcomeText = 'The mission window closed with the survey unfinished.';
  }
}

// --- scan ----------------------------------------------------------------

export function tryScan(world, ship, mission, log) {
  const site = nearestSite(world, ship.x, ship.y, SCAN_RANGE);
  if (!site) return 'No site in scan range. Close in first.';
  if (site.id === 'meridian') return 'Port Meridian is home — nothing to scan here.';
  if (site.charted) return `${site.name} is already charted.`;
  spendTime(mission, COST_SCAN);
  site.charted = true;
  const found = fmtYield(site.yieldLeft) || 'nothing worth hauling';
  logAdd(log, `Scanned ${site.name}: ${found}.`, 'scan');
  if (site.discovery) {
    mission.banner = site.discovery;
    mission.bannerUntil = performance.now() + 5200;
    logAdd(log, `Discovery — ${site.discovery}`, 'discovery');
    if (site.id === 'halcyon') refuel(ship, 30);
    if (site.id === 'sable' || site.id === 'choir') {
      const hidden = siteById(world, 'silence');
      if (hidden && !hidden.revealed) {
        hidden.revealed = true;
        logAdd(log, 'New site on the chart: The Long Silence.', 'discovery');
      }
    }
  }
  return null;
}

// --- harvest ---------------------------------------------------------------

export function tryHarvest(world, ship, mission, log) {
  const site = nearestSite(world, ship.x, ship.y, HARVEST_RANGE);
  if (!site) return 'Nothing in reach to harvest. Close in first.';
  if (site.id === 'meridian') return 'Dock here to refuel (F) or end the survey.';
  if (!site.charted) return `${site.name} is uncharted — scan it (E) first.`;
  if (totalYield(site) <= 0) return `${site.name} is picked clean.`;
  if (mission.cargoUnits >= CARGO_MAX) return 'Cargo hold is full. Head home.';
  spendTime(mission, COST_HARVEST);
  const room = CARGO_MAX - mission.cargoUnits;
  let taken = 0;
  const parts = [];
  for (const id of Object.keys(site.yieldLeft)) {
    if (taken >= room) break;
    const n = Math.min(site.yieldLeft[id], room - taken);
    if (n <= 0) continue;
    site.yieldLeft[id] -= n;
    mission.cargo[id] = (mission.cargo[id] ?? 0) + n;
    mission.cargoUnits += n;
    taken += n;
    if (id === 'relic') mission.relics += n;
    parts.push(`${n} ${RESOURCES[id].name}`);
  }
  site.harvested = totalYield(site) <= 0;
  logAdd(log, `Harvested ${site.name}: ${parts.join(', ')}.`, 'harvest');
  return null;
}

// --- dock / refuel / finish -------------------------------------------------

export function tryDock(world, ship, mission, log) {
  const station = siteById(world, 'meridian');
  if (distance(ship.x, ship.y, station.x, station.y) - station.radius > DOCK_RANGE) {
    return 'Port Meridian is out of dock range. Close in first.';
  }
  const sites = chartedCount(world);
  if (sites >= QUOTA_SITES && mission.cargoUnits >= QUOTA_CARGO) {
    finishSurvey(world, ship, mission, log);
    return null;
  }
  if (ship.fuel >= 99) {
    return `Quota: ${sites}/${QUOTA_SITES} sites, ${mission.cargoUnits}/${QUOTA_CARGO} cargo. Tanks already full — survey more, then dock to finish.`;
  }
  spendTime(mission, COST_REFUEL);
  refuel(ship, 100);
  logAdd(log, 'Docked at Port Meridian. Tanks refilled.', 'info');
  return null;
}

function finishSurvey(world, ship, mission, log) {
  mission.outcome = 'won';
  const sites = chartedCount(world);
  const timeBonus = Math.round(mission.solsLeft * SCORE_PER_SOL_LEFT);
  mission.score = cargoValue(mission)
    + sites * SCORE_PER_SITE
    + mission.relics * SCORE_PER_RELIC
    + timeBonus;
  mission.outcomeText = `Survey complete — ${sites} sites charted, ${mission.cargoUnits} units hauled home, `
    + `${mission.relics} relic(s) recovered, ${mission.solsLeft.toFixed(1)} sols to spare.`;
  logAdd(log, 'Survey complete. Port Meridian confirms receipt of the haul.', 'discovery');
}

// --- autopilot ---------------------------------------------------------------

// Steer the ship toward its target site: thrust when lined up and far,
// brake when close. Returns true while still flying.
export function autopilot(world, ship, dt) {
  if (!ship.target) return false;
  const site = siteById(world, ship.target);
  if (!site || !site.revealed) {
    ship.target = null;
    return false;
  }
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const stopAt = site.radius + 46;
  if (dist <= stopAt) {
    if (shipSpeed(ship) > 26) brake(ship, dt);
    else {
      ship.thrusting = false;
      ship.vx *= Math.max(0, 1 - 2.4 * dt);
      ship.vy *= Math.max(0, 1 - 2.4 * dt);
    }
    return dist > stopAt + 4;
  }
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Turn the nose toward the target, then thrust; ease off near arrival.
  const turn = Math.max(-1, Math.min(1, diff * 2.2));
  const face = ship.angle + turn * 3.4 * dt;
  if (Math.abs(diff) < 0.6 && shipSpeed(ship) < 400) thrust(ship, face, dt);
  else ship.angle = face;
  ship.thrusting = Math.abs(diff) < 0.6 && shipSpeed(ship) < 400;
  return true;
}

// --- reef rocks ---------------------------------------------------------------

export function stepRocks(world, ship, dt, log) {
  for (const r of world.rocks) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.rot += r.vr * dt;
    const reef = siteById(world, 'reef');
    const d = Math.hypot(r.x - reef.x, r.y - reef.y);
    if (d > reef.radius + 34) { r.vx *= -1; r.vy *= -1; }
    const hit = Math.hypot(ship.x - r.x, ship.y - r.y);
    if (hit < r.r + 11 && ship.hull > 0 && !ship._rockCooldown) {
      ship._rockCooldown = 1.2;
      damage(ship, 8);
      logAdd(log, 'Hull strike! A reef rock clips the Kestrel. −8 hull.', 'warn');
      // Bounce the ship away from the rock.
      const a = Math.atan2(ship.y - r.y, ship.x - r.x);
      ship.vx = Math.cos(a) * 160;
      ship.vy = Math.sin(a) * 160;
    }
  }
  if (ship._rockCooldown) ship._rockCooldown = Math.max(0, ship._rockCooldown - dt);
}
