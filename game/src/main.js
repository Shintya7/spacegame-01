// Emberlight — the game loop and the glue.
// One job: own the state machine (title / playing / paused / won / lost),
// run each frame, and keep the DOM HUD in step with the simulation.

import {
  VIEW_W, VIEW_H, SCAN_RANGE, HARVEST_RANGE, DOCK_RANGE,
  QUOTA_SITES, QUOTA_CARGO, RESOURCES, FUEL_MAX, HULL_MAX,
} from './config.js';
import { buildWorld, siteById, nearestSite, chartedCount, distance } from './world.js';
import { makeShip, resetShip, thrust, brake, stepShip, shipSpeed } from './ship.js';
import { makeInput, attachInput, wasPressed, endFrame, thrustDirection } from './input.js';
import { makeLog, logAdd, logClear } from './log.js';
import {
  makeMission, cargoValue, describeSite, tickClock,
  tryScan, tryHarvest, tryDock, autopilot, stepRocks,
} from './actions.js';
import { makeRenderer, drawWorld } from './render.js';

const canvas = document.getElementById('game');
const $ = (id) => document.getElementById(id);

const world = buildWorld();
const ship = makeShip();
const input = makeInput();
const log = makeLog();
const mission = makeMission();
const renderer = makeRenderer(canvas);
attachInput(input, canvas);

let state = 'title'; // title | playing | paused | won | lost
let time = 0;
let last = performance.now();
let hoverSite = null;
let flash = null; // {text, until} action feedback line
let audio = null;

function beep(freq, dur = 0.09, type = 'sine', gain = 0.05) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = gain;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration; never break the game */ }
}

function say(text) {
  flash = { text, until: performance.now() + 2600 };
  $('flash').textContent = text;
  $('flash').classList.add('show');
  setTimeout(() => $('flash').classList.remove('show'), 2600);
}

function startGame() {
  resetShip(ship);
  Object.assign(mission, makeMission());
  logClear(log);
  for (const s of world.sites) {
    s.charted = false;
    s.harvested = false;
    s.discovered = false;
    s.revealed = !s.hidden;
    s.yieldLeft = { ...s.yield };
  }
  logAdd(log, 'Kestrel-9 away from Port Meridian. Survey the Vela Reach.', 'info');
  logAdd(log, `Quota: chart ${QUOTA_SITES} sites and haul ${QUOTA_CARGO} cargo home.`, 'info');
  state = 'playing';
  $('title').classList.add('hidden');
  $('end').classList.add('hidden');
  beep(520, 0.12, 'sine', 0.06);
}

function endGame(outcome) {
  state = outcome === 'won' ? 'won' : 'lost';
  const title = outcome === 'won' ? 'SURVEY COMPLETE' : 'MISSION LOST';
  $('end-title').textContent = title;
  $('end-title').className = outcome === 'won' ? 'won' : 'lost';
  $('end-text').textContent = mission.outcomeText;
  $('end-stats').innerHTML = [
    ['Sites charted', `${chartedCount(world)} / ${world.sites.length - 1}`],
    ['Cargo hauled', `${mission.cargoUnits} units · value ${cargoValue(mission)}`],
    ['Relics recovered', `${mission.relics}`],
    ['Sols remaining', mission.solsLeft.toFixed(1)],
    ['Final score', `${mission.score}`],
  ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  $('end').classList.remove('hidden');
  beep(outcome === 'won' ? 880 : 220, 0.3, 'triangle', 0.07);
}

function nearestActionSite() {
  return nearestSite(world, ship.x, ship.y, Math.max(SCAN_RANGE, HARVEST_RANGE, DOCK_RANGE));
}

function update(dt) {
  time += dt;
  if (state !== 'playing') return;

  // Pause.
  if (wasPressed(input, 'KeyP')) {
    state = 'paused';
    $('paused').classList.remove('hidden');
    return;
  }

  // Manual thrust beats the autopilot; any thrust key cancels it.
  const dir = thrustDirection(input);
  ship.thrusting = false;
  if (dir !== null) {
    ship.target = null;
    thrust(ship, dir, dt);
  } else if (ship.target) {
    autopilot(world, ship, dt);
  }
  if (input.keys.has('Space')) brake(ship, dt);

  stepShip(ship, dt);
  stepRocks(world, ship, dt, log);
  tickClock(mission, dt);

  // Click a site: set the autopilot course.
  if (input.clicked) {
    const clicked = nearestSite(world, input.clicked.x, input.clicked.y, 60);
    if (clicked) {
      ship.target = clicked.id;
      say(`Course set — ${clicked.name}. Autopilot engaged.`);
      beep(660, 0.06, 'sine', 0.04);
    } else {
      ship.target = null;
    }
  }

  // Actions.
  if (wasPressed(input, 'KeyE')) {
    const msg = tryScan(world, ship, mission, log);
    if (msg) say(msg);
    else beep(740, 0.1, 'sine', 0.06);
  }
  if (wasPressed(input, 'KeyH')) {
    const msg = tryHarvest(world, ship, mission, log);
    if (msg) say(msg);
    else beep(520, 0.12, 'triangle', 0.06);
  }
  if (wasPressed(input, 'KeyF')) {
    const msg = tryDock(world, ship, mission, log);
    if (msg) say(msg);
    else beep(880, 0.12, 'sine', 0.06);
  }

  // Hovered site for the tooltip.
  hoverSite = input.mouse.inside
    ? nearestSite(world, input.mouse.x, input.mouse.y, 46)
    : null;

  // Outcomes.
  if (mission.outcome === 'won') endGame('won');
  else if (mission.outcome) endGame('lost');
  else if (ship.fuel <= 0) {
    mission.outcome = 'lost-fuel';
    mission.outcomeText = 'Tanks dry, adrift between the stars. The Kestrel never came home.';
    endGame('lost');
  } else if (ship.hull <= 0) {
    mission.outcome = 'lost-hull';
    mission.outcomeText = 'The hull gave out in the reef. The Kestrel is a new wreck now.';
    endGame('lost');
  }
}

function renderHud() {
  $('fuel-fill').style.width = `${(ship.fuel / FUEL_MAX) * 100}%`;
  $('fuel-num').textContent = `${Math.round(ship.fuel)} / ${FUEL_MAX}`;
  $('hull-fill').style.width = `${(ship.hull / HULL_MAX) * 100}%`;
  $('hull-num').textContent = `${Math.round(ship.hull)} / ${HULL_MAX}`;
  $('sols-num').textContent = mission.solsLeft.toFixed(1);
  $('cargo-num').textContent = `${mission.cargoUnits} / 60 · ⬡ ${cargoValue(mission)}`;
  $('quota-num').textContent = `${chartedCount(world)}/${QUOTA_SITES} · ${mission.cargoUnits}/${QUOTA_CARGO}`;
  $('speed-num').textContent = `${Math.round(shipSpeed(ship))} m/s`;

  const near = nearestActionSite();
  $('target-num').textContent = ship.target
    ? `⚓ ${siteById(world, ship.target).name}`
    : '—';
  $('site-line').textContent = near ? describeSite(near) : 'No site in range. Click a world to fly there.';

  const inScan = near && near.id !== 'meridian' && !near.charted
    && distance(ship.x, ship.y, near.x, near.y) - near.radius <= SCAN_RANGE;
  const inHarvest = near && near.id !== 'meridian' && near.charted
    && distance(ship.x, ship.y, near.x, near.y) - near.radius <= HARVEST_RANGE;
  const station = siteById(world, 'meridian');
  const inDock = distance(ship.x, ship.y, station.x, station.y) - station.radius <= DOCK_RANGE;
  $('btn-scan').disabled = !inScan;
  $('btn-harvest').disabled = !inHarvest;
  $('btn-dock').disabled = !inDock;

  // Discovery banner.
  if (mission.banner && performance.now() < mission.bannerUntil) {
    $('banner').textContent = `✦ ${mission.banner}`;
    $('banner').classList.add('show');
  } else {
    $('banner').classList.remove('show');
  }

  // Log panel.
  const html = log.entries.map((e) => `<div class="log-${e.kind}">${e.text}</div>`).join('');
  if ($('log').innerHTML !== html) $('log').innerHTML = html;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state === 'title' && (wasPressed(input, 'Enter') || wasPressed(input, 'Space'))) startGame();
  if (state === 'paused' && wasPressed(input, 'KeyP')) {
    state = 'playing';
    $('paused').classList.add('hidden');
  }
  if ((state === 'won' || state === 'lost') && wasPressed(input, 'KeyR')) startGame();

  update(dt);
  // The chart stays visible behind the title briefing and the end screen.
  drawWorld(renderer, world, ship, mission, state === 'playing' ? hoverSite : null, time);
  renderHud();
  endFrame(input);
  requestAnimationFrame(frame);
}

// Buttons do what their keys do.
$('btn-scan').addEventListener('click', () => {
  if (state !== 'playing') return;
  const msg = tryScan(world, ship, mission, log);
  if (msg) say(msg); else beep(740, 0.1, 'sine', 0.06);
});
$('btn-harvest').addEventListener('click', () => {
  if (state !== 'playing') return;
  const msg = tryHarvest(world, ship, mission, log);
  if (msg) say(msg); else beep(520, 0.12, 'triangle', 0.06);
});
$('btn-dock').addEventListener('click', () => {
  if (state !== 'playing') return;
  const msg = tryDock(world, ship, mission, log);
  if (msg) say(msg); else beep(880, 0.12, 'sine', 0.06);
});
$('btn-launch').addEventListener('click', startGame);
$('btn-again').addEventListener('click', startGame);

// Title screen shows the chart behind the briefing.
drawWorld(renderer, world, ship, mission, null, 0);
renderHud();
requestAnimationFrame(frame);

// Test hook: the play-tester drives the real game through this handle.
window.__emberlight = { world, ship, mission, input, state: () => state, startGame };
