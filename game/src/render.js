// Emberlight — everything the eye sees.
// One job: draw the world on the canvas — starfield, nebulae, sites, the
// ship, range rings, target line and tooltips. HUD text lives in the DOM.

import { VIEW_W, VIEW_H, SCAN_RANGE, HARVEST_RANGE } from './config.js';
import { visibleSites } from './world.js';
import { shipSpeed } from './ship.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Pre-render the static background once: gradient + nebulae + stars.
  const bg = document.createElement('canvas');
  bg.width = VIEW_W;
  bg.height = VIEW_H;
  paintBackground(bg.getContext('2d'));
  return { ctx, bg };
}

function paintBackground(b) {
  const g = b.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.55, '#0a1024');
  g.addColorStop(1, '#120a24');
  b.fillStyle = g;
  b.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawWorld(r, world, ship, mission, hoverSite, time) {
  const { ctx, bg } = r;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.drawImage(bg, 0, 0);

  // Nebula washes.
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, `rgba(${n.color}, 0.20)`);
    g.addColorStop(1, `rgba(${n.color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }

  // Stars, twinkling with parallax depth.
  for (const layer of world.stars) {
    for (const s of layer) {
      const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time * 0.9 + s.tw));
      ctx.globalAlpha = a * s.depth;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Sites, farthest first so the ship draws over them.
  for (const site of visibleSites(world)) drawSite(ctx, site, ship, time);

  // Reef rocks.
  for (const rock of world.rocks) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#8d8471';
    ctx.strokeStyle = '#5d5546';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = rock.r * (0.75 + 0.25 * Math.sin(i * 2.7));
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawTargetLine(ctx, world, ship);
  drawShip(ctx, ship, time);
  if (hoverSite) drawTooltip(ctx, hoverSite, ship);
}

function drawSite(ctx, site, ship, time) {
  const [base, dark, light] = site.palette;
  const pulse = site.charted ? 0 : 0.5 + 0.5 * Math.sin(time * 2.2);

  // Halo for uncharted sites: something here is worth a look.
  if (!site.charted && site.id !== 'meridian') {
    ctx.save();
    ctx.globalAlpha = 0.10 + 0.08 * pulse;
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 12 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const g = ctx.createRadialGradient(
    site.x - site.radius * 0.35, site.y - site.radius * 0.4, site.radius * 0.1,
    site.x, site.y, site.radius,
  );
  g.addColorStop(0, light);
  g.addColorStop(0.55, base);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.fill();

  // Surface marks (seeded craters / bands).
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const m of site.marks) {
    ctx.beginPath();
    ctx.arc(
      site.x + Math.cos(m.a) * m.d * site.radius,
      site.y + Math.sin(m.a) * m.d * site.radius,
      m.r, 0, Math.PI * 2,
    );
    ctx.fill();
  }

  if (site.kind === 'giant') {
    // Ring + bands for the gas giant.
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 215, 142, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(site.x, site.y, site.radius * 1.55, site.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(site.x - site.radius, site.y - 6, site.radius * 2, 4);
    ctx.fillRect(site.x - site.radius, site.y + 10, site.radius * 2, 3);
  }
  if (site.kind === 'station') {
    // Rotating docking ring.
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#d9e8f5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, site.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.fillStyle = '#d9e8f5';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * site.radius * 0.72, Math.sin(a) * site.radius * 0.72, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (site.kind === 'anomaly') {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 3);
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(site.x, site.y, site.radius + 6 + i * 7, time + i, time + i + 2.1);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (site.kind === 'comet') {
    const tail = ctx.createLinearGradient(site.x, site.y, site.x - 90, site.y - 46);
    tail.addColorStop(0, 'rgba(168, 236, 223, 0.55)');
    tail.addColorStop(1, 'rgba(168, 236, 223, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(site.x, site.y - 8);
    ctx.lineTo(site.x - 95, site.y - 52);
    ctx.lineTo(site.x - 88, site.y + 30);
    ctx.closePath();
    ctx.fill();
  }
  if (site.kind === 'wreck') {
    // Broken hull: two hull plates adrift.
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#7d8894';
    ctx.fillRect(-14, -4, 26, 7);
    ctx.fillStyle = '#4a545f';
    ctx.fillRect(-4, 5, 16, 5);
    ctx.restore();
  }

  // Name label under every site; charted sites get a tick.
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = site.charted ? '#9fe8b0' : '#e8eef7';
  const label = site.charted && site.id !== 'meridian' ? `✓ ${site.name}` : site.name;
  ctx.fillText(label, site.x, site.y + site.radius + 18);
  if (!site.charted && site.id !== 'meridian') {
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText('UNCHARTED', site.x, site.y + site.radius + 33);
  }
}

function drawTargetLine(ctx, world, ship) {
  if (!ship.target) return;
  const site = world.sites.find((s) => s.id === ship.target);
  if (!site) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(159, 216, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Range ring at the target: scan radius in green, harvest in amber.
  ctx.strokeStyle = 'rgba(159, 232, 176, 0.6)';
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + SCAN_RANGE - 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  // Engine wake.
  if (ship.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 190, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.trail[0].x, ship.trail[0].y);
    for (const p of ship.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
    const fg = ctx.createLinearGradient(-10, 0, -10 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 210, 120, 0.95)');
    fg.addColorStop(1, 'rgba(255, 110, 60, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a dart hull with swept wings and a lit canopy.
  ctx.fillStyle = '#dfe8f2';
  ctx.strokeStyle = '#5a7086';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-13, -4);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-13, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Speed readout tick above the ship.
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(223, 233, 255, 0.75)';
  ctx.fillText(`${Math.round(shipSpeed(ship))} m/s`, ship.x, ship.y - 20);
}

function drawTooltip(ctx, site, ship) {
  const d = Math.round(Math.hypot(site.x - ship.x, site.y - ship.y));
  const lines = [site.name, site.blurb, `${d} km — click to set course`];
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
  // Default: right of the site; if that runs under the survey-log panel
  // (top-right), put it left of the site instead.
  let x = site.x + 16;
  let y = site.y - 50;
  if (x + w > 948 && y < 366) x = site.x - w - 16;
  x = Math.max(8, Math.min(x, VIEW_W - w - 8));
  y = Math.max(48, Math.min(y, VIEW_H - 66));
  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 26, 0.92)';
  ctx.strokeStyle = 'rgba(159, 216, 255, 0.5)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 58, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8eef7';
  ctx.textAlign = 'left';
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(lines[0], x + 10, y + 16);
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#b9c8dc';
  ctx.fillText(lines[1], x + 10, y + 33);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(lines[2], x + 10, y + 50);
  ctx.restore();
}

export { HARVEST_RANGE };
