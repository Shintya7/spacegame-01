// Emberlight — the Vela Reach itself.
// One job: build the star system from config.js (sites, starfield, reef
// rocks) and answer questions about it: nearest site, what is in range.

import {
  SITES, REEF_ROCK_COUNT, VIEW_W, VIEW_H,
} from './config.js';
import { mulberry32, range } from './random.js';

export const WORLD_SEED = 20261204;

export function buildWorld() {
  const rng = mulberry32(WORLD_SEED);
  const sites = SITES.map((s) => ({
    ...s,
    yieldLeft: { ...s.yield },
    charted: false,
    harvested: false,
    discovered: false,
    revealed: !s.hidden,
    // Seeded decoration: craters / surface marks, fixed per site.
    marks: Array.from({ length: 9 }, () => ({
      a: rng() * Math.PI * 2,
      d: rng() * 0.62,
      r: range(rng, 2, 6),
    })),
  }));

  // Three parallax star layers across the whole view.
  const stars = [0.25, 0.5, 1].map((depth, layer) => {
    const count = 70 + layer * 55;
    return Array.from({ length: count }, () => ({
      x: rng() * VIEW_W,
      y: rng() * VIEW_H,
      r: range(rng, 0.5, 1.1 + layer * 0.6),
      tw: range(rng, 0, Math.PI * 2),
      depth,
    }));
  });

  // Nebula blobs: soft colour washes behind the map.
  const nebulae = [
    { x: 260, y: 640, r: 260, color: '64, 80, 160' },
    { x: 980, y: 140, r: 240, color: '140, 70, 120' },
    { x: 640, y: 380, r: 300, color: '40, 90, 110' },
  ];

  // Rocks drifting inside the Gallowglass Reef.
  const reef = sites.find((s) => s.id === 'reef');
  const rocks = Array.from({ length: REEF_ROCK_COUNT }, (_, i) => {
    const a = (i / REEF_ROCK_COUNT) * Math.PI * 2 + rng() * 0.5;
    const d = range(rng, 18, reef.radius + 26);
    return {
      x: reef.x + Math.cos(a) * d,
      y: reef.y + Math.sin(a) * d,
      r: range(rng, 5, 11),
      vx: range(rng, -6, 6),
      vy: range(rng, -5, 5),
      rot: rng() * Math.PI * 2,
      vr: range(rng, -0.3, 0.3),
    };
  });

  return { sites, stars, nebulae, rocks };
}

export function siteById(world, id) {
  return world.sites.find((s) => s.id === id);
}

export function visibleSites(world) {
  return world.sites.filter((s) => s.revealed);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Nearest revealed site to a point, within maxDist (px) of its edge.
export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestD = Infinity;
  for (const s of visibleSites(world)) {
    const d = distance(x, y, s.x, s.y) - s.radius;
    if (d < maxDist && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

export function chartedCount(world) {
  return world.sites.filter((s) => s.charted && s.id !== 'meridian').length;
}

export function totalYield(site) {
  return Object.values(site.yieldLeft).reduce((a, b) => a + b, 0);
}
