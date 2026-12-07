// Emberlight — tuning constants and the fiction's fixed data.
// One job: every number and name the rest of the game reads.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Mission clock: 12 sols, one sol drains every 25 real seconds.
export const MISSION_SOLS = 12;
export const SOL_SECONDS = 25;

// Ship.
export const SHIP_THRUST = 260; // px/s^2
export const SHIP_DRAG = 0.22; // 1/s
export const SHIP_MAX_SPEED = 430;
export const SHIP_RADIUS = 11;
export const FUEL_MAX = 100;
export const FUEL_BURN_PER_SEC = 2.2; // while thrusting
export const HULL_MAX = 100;
export const ASTEROID_HIT_DAMAGE = 8;

// Interaction ranges (px from site centre).
export const SCAN_RANGE = 110;
export const HARVEST_RANGE = 78;
export const DOCK_RANGE = 84;

// Action costs, in sols.
export const COST_SCAN = 0.35;
export const COST_HARVEST = 0.7;
export const COST_REFUEL = 0.5;

export const CARGO_MAX = 60;
export const QUOTA_SITES = 6; // sites to chart
export const QUOTA_CARGO = 40; // cargo units to haul home

// Cargo values (score per unit) and colours.
export const RESOURCES = {
  ice: { name: 'Water Ice', value: 1, color: '#9fd8ff' },
  titanium: { name: 'Titanium', value: 2, color: '#c8ccd4' },
  helium: { name: 'Helium-3', value: 3, color: '#ffe08a' },
  xeno: { name: 'Xenocrystals', value: 5, color: '#c78bfa' },
  relic: { name: 'Relic', value: 20, color: '#ff9d6b' },
};

// The Vela Reach: every site the survey can visit. Positions are fixed so a
// playthrough is reproducible; yields are the site's full harvestable stock.
export const SITES = [
  {
    id: 'meridian', name: 'Port Meridian', kind: 'station',
    x: 140, y: 400, radius: 34,
    blurb: 'Home station. Dock to refuel and end the survey.',
    palette: ['#8fb7d9', '#3d6a8c', '#d9e8f5'],
    yield: {}, discovery: null,
  },
  {
    id: 'thessaly', name: 'Thessaly', kind: 'moon',
    x: 330, y: 175, radius: 30,
    blurb: 'A bright ice moon, cracked like old porcelain.',
    palette: ['#cfe9ff', '#7fb2d9', '#ffffff'],
    yield: { ice: 8, xeno: 2 }, discovery: null,
  },
  {
    id: 'cinder', name: 'Cinder Hollow', kind: 'planet',
    x: 520, y: 625, radius: 42,
    blurb: 'A volcanic world, still cooling from its birth.',
    palette: ['#ff7a3c', '#8c2f12', '#ffb27a'],
    yield: { titanium: 9, helium: 3 }, discovery: null,
  },
  {
    id: 'reef', name: 'Gallowglass Reef', kind: 'reef',
    x: 715, y: 195, radius: 46,
    blurb: 'A drifting asteroid reef. Fly slow — the rocks bite.',
    palette: ['#a89f8d', '#6b6252', '#d8cfba'],
    yield: { titanium: 6, ice: 4 }, discovery: null,
  },
  {
    id: 'emberlight', name: 'Emberlight Prime', kind: 'giant',
    x: 905, y: 520, radius: 48,
    blurb: 'A banded gas giant, fat with Helium-3.',
    palette: ['#e8b34b', '#a35d1f', '#f5d78e'],
    yield: { helium: 12 }, discovery: null,
  },
  {
    id: 'sable', name: 'Sable Garden', kind: 'ruin',
    x: 905, y: 185, radius: 36,
    blurb: 'Ruined terraces under black sand. Something built here.',
    palette: ['#7d9b6a', '#3d5230', '#b7cfa0'],
    yield: { xeno: 5, relic: 1 },
    discovery: 'ANCIENT BEACON — a dead transmitter wakes and points at a comet the charts never held: The Long Silence.',
  },
  {
    id: 'halcyon', name: 'Wreck of the Halcyon', kind: 'wreck',
    x: 1120, y: 645, radius: 30,
    blurb: 'A survey ship that never came home. Her tanks are intact.',
    palette: ['#b9c0c9', '#5c6672', '#e8edf2'],
    yield: { titanium: 4 },
    discovery: 'FUEL CACHE — the Halcyon’s reserve tanks still hold fuel. +30 fuel siphoned.',
  },
  {
    id: 'choir', name: 'Pale Choir', kind: 'anomaly',
    x: 640, y: 415, radius: 32,
    blurb: 'A light that sings on no frequency. It watches back.',
    palette: ['#c9a7ff', '#6b3fa0', '#efe6ff'],
    yield: { xeno: 8 },
    discovery: 'THE CHOIR ANSWERS — the anomaly folds open a nav lane to a comet the charts never held: The Long Silence.',
  },
  {
    id: 'silence', name: 'The Long Silence', kind: 'comet', hidden: true,
    x: 1200, y: 430, radius: 26,
    blurb: 'A comet out past the charts, trailing crystal dust.',
    palette: ['#a8ecdf', '#3f7d74', '#e2fff8'],
    yield: { xeno: 10, relic: 1 }, discovery: null,
  },
];

// Asteroids drifting inside the reef (seeded positions, see world.js).
export const REEF_ROCK_COUNT = 11;

// Score bonuses.
export const SCORE_PER_SITE = 25;
export const SCORE_PER_RELIC = 50;
export const SCORE_PER_SOL_LEFT = 10;
