// All world drawing: parallax starfield, nebulae, wrecks, debris, the
// mothership, the tug with its tow cable, and the storm front. Canvas 2D.
import { CONFIG } from './config.js';

function camera(ship) {
  return {
    x: Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, ship.x - CONFIG.viewW / 2)),
    y: Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, ship.y - CONFIG.viewH / 2)),
  };
}

export function drawWorld(ctx, run, world, ship, time) {
  const cam = camera(ship);
  ctx.save();
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);

  // Nebulae: soft color fields, barely moving with the camera.
  for (const n of world.nebulae) {
    const sx = n.x - cam.x * 0.92, sy = n.y - cam.y * 0.92;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, 'rgba(' + n.hue + ',' + n.alpha + ')');
    g.addColorStop(1, 'rgba(' + n.hue + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, n.r, 0, Math.PI * 2); ctx.fill();
  }
  // Parallax stars: far layers drift less than the camera.
  for (const s of world.stars) {
    const par = [0.25, 0.5, 0.8][s.layer];
    const sx = s.x - cam.x * par, sy = s.y - cam.y * par;
    if (sx < -5 || sx > CONFIG.viewW + 5 || sy < -5 || sy > CONFIG.viewH + 5) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
    ctx.fillStyle = 'rgba(' + s.tint + ',' + (tw * (0.5 + s.layer * 0.3)) + ')';
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  // Flare stars: bright points with cross spikes, drifting with the mid layer.
  for (const f of world.flares) {
    const sx = f.x - cam.x * 0.5, sy = f.y - cam.y * 0.5;
    if (sx < -30 || sx > CONFIG.viewW + 30 || sy < -30 || sy > CONFIG.viewH + 30) continue;
    ctx.strokeStyle = 'rgba(235,242,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx - f.len, sy); ctx.lineTo(sx + f.len, sy);
    ctx.moveTo(sx, sy - f.len); ctx.lineTo(sx, sy + f.len);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // Backdrop planets, drifting slightly slower than the world.
  for (const p of world.planets) {
    const px = p.x - cam.x * 0.88, py = p.y - cam.y * 0.88;
    ctx.save();
    ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.clip();
    const g = ctx.createRadialGradient(px - p.r * 0.4, py - p.r * 0.4, p.r * 0.1, px, py, p.r);
    g.addColorStop(0, p.c1); g.addColorStop(1, p.c2);
    ctx.fillStyle = g;
    ctx.fillRect(px - p.r, py - p.r, p.r * 2, p.r * 2);
    ctx.fillStyle = p.band;
    ctx.globalAlpha = 0.35;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(px - p.r, py + i * p.r * 0.34, p.r * 2, p.r * 0.13);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.strokeStyle = 'rgba(200,215,240,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.stroke();
    if (p.ring) {
      ctx.strokeStyle = 'rgba(220,200,160,0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(px, py, p.r * 1.5, p.r * 0.42, -0.4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  ctx.translate(-cam.x, -cam.y);

  // World edge: a faint boundary so the field reads as a place.
  ctx.strokeStyle = 'rgba(90,120,180,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, CONFIG.worldW - 40, CONFIG.worldH - 40);

  // Storm front: a ragged violet wall eating in from the east.
  if (run.wallX !== undefined && run.wallX < CONFIG.worldW + 300) {
    const wx = run.wallX;
    const g = ctx.createLinearGradient(wx - 260, 0, wx + 60, 0);
    g.addColorStop(0, 'rgba(140,60,200,0)');
    g.addColorStop(0.75, 'rgba(150,60,210,0.35)');
    g.addColorStop(1, 'rgba(190,90,255,0.75)');
    ctx.fillStyle = g;
    ctx.fillRect(wx - 260, 0, 320, CONFIG.worldH);
    ctx.strokeStyle = 'rgba(210,130,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let y = 0; y <= CONFIG.worldH; y += 46) {
      const jag = Math.sin(y * 0.05 + time * 2.2) * 14;
      if (y === 0) ctx.moveTo(wx + jag, y); else ctx.lineTo(wx + jag, y);
    }
    ctx.stroke();
  }

  drawMothership(ctx, world, time);
  for (const c of world.caches) drawCache(ctx, c, run, time);
  for (const w of world.wrecks) drawWreck(ctx, w, run, time);
  for (const d of world.debris) drawDebris(ctx, d);
  if (run.scanPulse) {
    const fade = Math.max(0, 0.8 - run.scanPulse.r / CONFIG.scanRadius);
    ctx.strokeStyle = 'rgba(90,220,255,' + fade + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(run.scanPulse.x, run.scanPulse.y, run.scanPulse.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,233,138,' + fade * 0.7 + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(run.scanPulse.x, run.scanPulse.y, run.scanPulse.r * 0.68, 0, Math.PI * 2); ctx.stroke();
    const g = ctx.createRadialGradient(run.scanPulse.x, run.scanPulse.y, 0, run.scanPulse.x, run.scanPulse.y, run.scanPulse.r);
    g.addColorStop(0, 'rgba(90,220,255,' + fade * 0.12 + ')');
    g.addColorStop(1, 'rgba(90,220,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(run.scanPulse.x, run.scanPulse.y, run.scanPulse.r, 0, Math.PI * 2); ctx.fill();
  }
  drawShip(ctx, ship, run, time);
  ctx.restore();

  // Foreground ridges: dark slabs sliding past faster than the world,
  // framing the shot and pushing the field behind the camera plane.
  for (const rg of world.ridges) {
    const sx = rg.x - cam.x * 1.3, sy = rg.y - cam.y * 1.3;
    if (sx < -rg.w || sx > CONFIG.viewW + rg.w || sy < -rg.h || sy > CONFIG.viewH + rg.h) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rg.tilt);
    const g = ctx.createLinearGradient(0, -rg.h / 2, 0, rg.h / 2);
    g.addColorStop(0, 'rgba(4,6,12,0)');
    g.addColorStop(0.5, 'rgba(4,6,12,' + rg.alpha + ')');
    g.addColorStop(1, 'rgba(4,6,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rg.w / 2, -rg.h / 2, rg.w, rg.h);
    ctx.strokeStyle = 'rgba(120,160,220,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-rg.w / 2, -rg.h / 2); ctx.lineTo(rg.w / 2, -rg.h / 2); ctx.stroke();
    ctx.restore();
  }
  return cam;
}

function drawMothership(ctx, world, time) {
  const m = world.mothership;
  ctx.save();
  ctx.translate(m.x, m.y);
  // Docking ring glow.
  ctx.strokeStyle = 'rgba(90,220,160,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, CONFIG.dockRadius, 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(time * 0.08);
  ctx.fillStyle = '#3d4a63';
  ctx.strokeStyle = '#8fa3c8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, m.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#20294a';
  ctx.beginPath(); ctx.arc(0, 0, m.radius - 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.fillStyle = '#aebadd';
    ctx.fillRect(Math.cos(a) * (m.radius - 8) - 5, Math.sin(a) * (m.radius - 8) - 5, 10, 10);
  }
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#233';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MOTHERSHIP', 0, m.radius + 20);
  ctx.restore();
}

function drawCache(ctx, c, run, time) {
  if (!c.revealed || c.found) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 3 + c.pulse);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.strokeStyle = 'rgba(255,220,90,' + pulse + ')';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, c.radius + 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#e8c33c';
  ctx.fillRect(-11, -8, 22, 16);
  ctx.fillStyle = '#7a5c00';
  ctx.fillRect(-11, -2, 22, 3);
  ctx.fillStyle = '#ffe98a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CACHE +' + c.value, 0, -26);
  ctx.restore();
  void run;
}

function drawWreck(ctx, w, run, time) {
  if (w.delivered) return;
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(w.angle);
  ctx.scale(1.18, 1.18);
  const revealed = w.scanned || run.time < w.revealedUntil;
  ctx.fillStyle = w.color;
  ctx.strokeStyle = 'rgba(220,225,235,0.85)';
  ctx.lineWidth = 2;
  if (w.kind === 'hulk') {
    ctx.beginPath();
    ctx.moveTo(-34, -12); ctx.lineTo(20, -16); ctx.lineTo(36, -6);
    ctx.lineTo(28, 12); ctx.lineTo(-22, 14); ctx.lineTo(-36, 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(20,24,36,0.9)';
    ctx.fillRect(-24, -6, 16, 12);
    ctx.fillRect(2, -8, 12, 8);
  } else if (w.kind === 'ring') {
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0a0e1a';
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = w.color;
    ctx.fillRect(-38, -4, 76, 8);
  } else if (w.kind === 'pod') {
    ctx.beginPath();
    ctx.moveTo(-20, 0); ctx.lineTo(-6, -12); ctx.lineTo(14, -10);
    ctx.lineTo(20, 0); ctx.lineTo(10, 12); ctx.lineTo(-10, 11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#dff2ff';
    ctx.beginPath(); ctx.arc(6, -2, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(8, 0); ctx.lineTo(0, 20); ctx.lineTo(-8, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,225,235,0.6)';
    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(20, 0); ctx.stroke();
  }
  ctx.restore();
  // Radiation shimmer on hot wrecks.
  if (w.hot && !w.delivered) {
    const a = 0.25 + 0.2 * Math.sin(time * 4 + w.id);
    ctx.strokeStyle = 'rgba(255,80,120,' + a + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(w.x, w.y, (w.radius + 10) * 1.18, 0, Math.PI * 2); ctx.stroke();
  }
  // Label: value when scanned, "?" when merely revealed, nothing when unknown.
  ctx.textAlign = 'center';
  if (w.scanned) {
    ctx.fillStyle = '#ffe98a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(w.name + '  +' + w.value, w.x, w.y - w.radius * 1.18 - 12);
  } else if (run.time < w.revealedUntil) {
    ctx.fillStyle = '#9adcff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(w.name + '  ?', w.x, w.y - w.radius * 1.18 - 12);
  }
  // Grapple target hint.
  if (w.grappleHint) {
    ctx.strokeStyle = 'rgba(120,255,170,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(w.x, w.y, w.radius * 1.18 + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawDebris(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.angle);
  ctx.fillStyle = 'rgba(120,128,150,' + d.shade + ')';
  ctx.strokeStyle = 'rgba(200,208,224,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < d.sides; i++) {
    const a = (i / d.sides) * Math.PI * 2;
    const r = d.radius * (0.75 + 0.25 * Math.sin(i * 2.3));
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, ship, run, time) {
  // Tow cable first, under the ship.
  if (ship.tow) {
    const w = ship.tow;
    ctx.strokeStyle = 'rgba(200,220,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    const mx = (ship.x + w.x) / 2, my = (ship.y + w.y) / 2 + 18;
    ctx.quadraticCurveTo(mx, my, w.x, w.y);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.scale(1.3, 1.3);
  // Engine flame.
  if (ship.thrusting) {
    const fl = 16 + 8 * Math.sin(time * 31) + Math.random() * 4;
    const g = ctx.createLinearGradient(0, 14, 0, 14 + fl + 14);
    g.addColorStop(0, 'rgba(255,220,120,0.95)');
    g.addColorStop(0.5, 'rgba(255,140,50,0.7)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-7, 14); ctx.lineTo(0, 14 + fl + 12); ctx.lineTo(7, 14);
    ctx.closePath(); ctx.fill();
  }
  // Tug silhouette: hull, cockpit, side pods, grapple arm.
  // Hull with chromatic rim light: cyan and magenta ghosts offset each way.
  for (const [ox, col] of [[-2, 'rgba(0,229,255,0.4)'], [2, 'rgba(255,80,180,0.4)']]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, -22);
    ctx.lineTo(9 + ox, -4); ctx.lineTo(12 + ox, 14); ctx.lineTo(-12 + ox, 14); ctx.lineTo(-9 + ox, -4);
    ctx.closePath(); ctx.stroke();
  }
  ctx.fillStyle = '#d8b13c';
  ctx.strokeStyle = '#3a2f10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -22); ctx.lineTo(9, -4); ctx.lineTo(12, 14); ctx.lineTo(-12, 14); ctx.lineTo(-9, -4);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7fb7d8';
  ctx.beginPath(); ctx.arc(0, -8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8f9bb0';
  ctx.fillRect(-20, 2, 8, 12);
  ctx.fillRect(12, 2, 8, 12);
  ctx.strokeStyle = '#e8ecf4';
  ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, 26); ctx.stroke();
  ctx.fillStyle = '#e8ecf4';
  ctx.beginPath(); ctx.arc(0, 28, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Shield blink while invulnerable after a hit.
  if (run.time < ship.invulnUntil && run.phase === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2); ctx.stroke();
  }
}
