// The rules: grapple and deliver, scan to reveal, radiation, collisions,
// the incoming storm front, and the win/lose calls. Pure logic, no drawing.
import { CONFIG } from './config.js';
import { dist } from './random.js';
import { nearestWreckInRange } from './ship.js';

export function createRun() {
  return {
    phase: 'title', // title | play | won | lost
    time: 0,
    stormLeft: CONFIG.stormSeconds,
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    banked: 0,
    delivered: 0,
    scannedCount: 0,
    cachesFound: 0,
    log: [],
    scanUntil: 0,
    scanCooldownUntil: 0,
    scanPulse: null,
    loseReason: '',
    shake: 0,
    stats: { grapples: 0, scans: 0, hits: 0 },
    endAt: 0,
  };
}

export function addLog(run, text) {
  run.log.unshift({ t: run.time, text });
  if (run.log.length > 7) run.log.pop();
}

export function doGrapple(run, ship, world, audio) {
  if (run.phase !== 'play') return;
  if (ship.tow) {
    addLog(run, 'Released tow: ' + ship.tow.name);
    audio.release();
    ship.tow = null;
    return;
  }
  const w = nearestWreckInRange(ship, world);
  if (!w) { addLog(run, 'No wreck in grapple range.'); return; }
  ship.tow = w;
  w.vx = ship.vx * 0.6; w.vy = ship.vy * 0.6;
  run.stats.grapples++;
  addLog(run, 'Grappled ' + w.name + ' (' + w.label + ', ' + (w.scanned ? w.value + ' salvage' : 'value unknown') + '). Tow it home.');
  audio.grapple();
}

export function doRelease(run, ship, audio) {
  if (run.phase === 'play' && ship.tow) {
    addLog(run, 'Released tow: ' + ship.tow.name);
    audio.release();
    ship.tow = null;
  }
}

export function doScan(run, ship, world, audio, at) {
  if (run.phase !== 'play') return;
  if (run.time < run.scanCooldownUntil) return;
  const cx = at ? at.x : ship.x;
  const cy = at ? at.y : ship.y;
  run.scanCooldownUntil = run.time + CONFIG.scanCooldown;
  run.scanUntil = run.time + CONFIG.revealTime;
  run.scanPulse = { x: cx, y: cy, r: 0 };
  run.stats.scans++;
  audio.scan();
  let fresh = 0;
  for (const w of world.wrecks) {
    if (w.delivered) continue;
    if (dist(cx, cy, w.x, w.y) < CONFIG.scanRadius) {
      w.revealedUntil = run.time + CONFIG.revealTime;
      if (!w.scanned) {
        w.scanned = true;
        run.scannedCount++;
        fresh++;
        addLog(run, 'Scanned ' + w.name + ': ' + w.value + ' salvage' + (w.hot ? ' — HOT, radiation!' : '.'));
        if (w.hasCache) {
          let best = null, bestD = 1e9;
          for (const c of world.caches) {
            if (c.found || c.revealed) continue;
            const d = dist(w.x, w.y, c.x, c.y);
            if (d < bestD) { best = c; bestD = d; }
          }
          if (best) {
            best.revealed = true;
            addLog(run, 'Cache signal found! A supply cache glints nearby.');
          }
        }
      }
    }
  }
  if (fresh === 0) addLog(run, 'Scan pulse out — nothing new in range.');
}

export function applyRules(run, ship, world, dt, audio) {
  if (run.phase !== 'play') return;
  run.time += dt;
  run.stormLeft = Math.max(0, CONFIG.stormSeconds - run.time);

  // Free wrecks drift slowly.
  for (const w of world.wrecks) {
    if (w.delivered || w === ship.tow) continue;
    w.x += w.vx * dt; w.y += w.vy * dt;
    w.angle += w.spin * dt;
    if (w.x < 60 || w.x > CONFIG.worldW - 60) w.vx *= -1;
    if (w.y < 60 || w.y > CONFIG.worldH - 60) w.vy *= -1;
  }
  for (const d of world.debris) {
    d.x += d.vx * dt; d.y += d.vy * dt;
    d.angle += d.spin * dt;
    if (d.x < 40 || d.x > CONFIG.worldW - 40) d.vx *= -1;
    if (d.y < 40 || d.y > CONFIG.worldH - 40) d.vy *= -1;
  }
  if (run.scanPulse) {
    run.scanPulse.r += 900 * dt;
    if (run.scanPulse.r > CONFIG.scanRadius) run.scanPulse = null;
  }

  // Radiation: hot wrecks burn the hull while you linger close.
  for (const w of world.wrecks) {
    if (w.delivered || !w.hot) continue;
    if (dist(ship.x, ship.y, w.x, w.y) < CONFIG.radiationRadius) {
      run.hull = Math.max(0, run.hull - CONFIG.radiationDrain * dt);
      if (!w.warned) { w.warned = true; addLog(run, 'Radiation! Hull dropping near ' + w.name + '.'); audio.warn(); }
    } else if (dist(ship.x, ship.y, w.x, w.y) > CONFIG.radiationRadius + 60) {
      w.warned = false;
    }
  }

  // Collisions with debris: fast hits hurt, slow bumps bounce.
  for (const d of world.debris) {
    const dd = dist(ship.x, ship.y, d.x, d.y);
    if (dd < d.radius + CONFIG.shipRadius && run.time > ship.invulnUntil) {
      const rel = Math.hypot(ship.vx - d.vx, ship.vy - d.vy);
      const nx = (ship.x - d.x) / (dd || 1), ny = (ship.y - d.y) / (dd || 1);
      ship.vx = nx * Math.max(60, rel * 0.5); ship.vy = ny * Math.max(60, rel * 0.5);
      if (rel > CONFIG.collideSpeed) {
        const dmg = Math.round((rel - CONFIG.collideSpeed) / 9);
        run.hull = Math.max(0, run.hull - dmg);
        run.stats.hits++;
        run.shake = 0.35;
        addLog(run, 'Hull hit! -' + dmg + ' hull on debris.');
        audio.hit();
        ship.invulnUntil = run.time + 0.8;
      }
    }
  }

  // Storm wall: once the warning starts, the front eats the field from the east.
  const wallX = run.stormLeft < CONFIG.stormWarnAt
    ? CONFIG.worldW - ((CONFIG.stormWarnAt - run.stormLeft) / CONFIG.stormWarnAt) * (CONFIG.worldW - 700)
    : CONFIG.worldW + 400;
  run.wallX = wallX;
  if (ship.x > wallX - 20) {
    run.hull = Math.max(0, run.hull - 8 * dt);
    if (!run.stormWarned) { run.stormWarned = true; addLog(run, 'Storm front! Get clear of the eastern field!'); audio.warn(); }
  }

  // Deliver: tow a wreck into the mothership ring and its value is banked.
  if (ship.tow) {
    const w = ship.tow;
    if (dist(w.x, w.y, world.mothership.x, world.mothership.y) < CONFIG.dockRadius) {
      w.delivered = true;
      run.banked += w.value;
      run.delivered++;
      addLog(run, 'Delivered ' + w.name + ': +' + w.value + ' salvage banked (' + run.banked + '/' + CONFIG.winSalvage + ').');
      audio.deliver();
      ship.tow = null;
    }
  }
  // Cache pickup: fly over a revealed cache to collect it.
  for (const c of world.caches) {
    if (c.found || !c.revealed) continue;
    if (dist(ship.x, ship.y, c.x, c.y) < 60) {
      c.found = true;
      run.banked += c.value;
      run.cachesFound++;
      addLog(run, 'Supply cache recovered: +' + c.value + ' salvage.');
      audio.deliver();
    }
  }

  // Win and lose calls.
  if (run.banked >= CONFIG.winSalvage) {
    run.phase = 'won'; run.endAt = run.time; audio.win();
    addLog(run, 'Contract complete!');
  } else if (run.hull <= 0) {
    run.phase = 'lost'; run.loseReason = 'Hull destroyed in the debris field.'; run.endAt = run.time; audio.lose();
  } else if (run.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 5 && !ship.docked) {
    run.phase = 'lost'; run.loseReason = 'Out of fuel, adrift in the dark.'; run.endAt = run.time; audio.lose();
  } else if (run.stormLeft <= 0) {
    run.phase = 'lost'; run.loseReason = 'The storm front swallowed the field.'; run.endAt = run.time; audio.lose();
  }
  run.shake = Math.max(0, run.shake - dt);
}
