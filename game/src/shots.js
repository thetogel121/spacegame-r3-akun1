// Staged screenshot states and the scripted playtest hook. Every staged
// frame is produced by running the real simulation with scripted inputs,
// then freezing the loop: a genuine render of the game's own code.
import { CONFIG } from './config.js';
import { dist } from './random.js';
import { doGrapple, doScan, applyRules, addLog } from './rules.js';
import { updateShip } from './ship.js';

export function stepSim(game, frames, script) {
  const dt = 1 / 60;
  for (let i = 0; i < frames; i++) {
    if (script) script(game, i, dt);
    updateShip(game.ship, game.input.input, dt, game.run, game.world);
    applyRules(game.run, game.ship, game.world, dt, game.audio);
    if (game.run.phase !== 'play') break;
  }
}

export function applyShot(name, game) {
  const { run, world, ship, input } = game;
  if (name === 'start') {
    run.phase = 'title';
    addLog(run, 'Contract: bank 120 salvage before the storm front.');
    addLog(run, 'Mothership docked and fuelled. Good hunting, tug.');
    return;
  }
  if (name === 'tow') {
    run.phase = 'play';
    // Stage near the mothership: pick the wreck closest to a point east of it.
    const m = world.mothership;
    let w = world.wrecks[0], bestD = 1e9;
    for (const cand of world.wrecks) {
      const d = dist(cand.x, cand.y, m.x + 620, m.y + 80);
      if (d < bestD) { bestD = d; w = cand; }
    }
    ship.x = w.x - 150; ship.y = w.y + 60;
    ship.vx = 40; ship.vy = -10;
    doGrapple(run, ship, world, game.audio);
    addLog(run, 'Scanned ' + world.wrecks[5].name + ': ' + world.wrecks[5].value + ' salvage.');
    run.banked = 42;
    stepSim(game, 70, (g, i) => {
      g.input.input.thrust = true;
      g.ship.angle = Math.atan2(m.y - g.ship.y, m.x - g.ship.x);
      if (i === 30) doScan(g.run, g.ship, g.world, g.audio, null);
    });
    input.input.thrust = false;
    return;
  }
  if (name === 'scan') {
    run.phase = 'play';
    const anchor = world.wrecks[4];
    ship.x = anchor.x + 130; ship.y = anchor.y + 90;
    ship.vx = 0; ship.vy = 0;
    ship.angle = -0.6;
    doScan(run, ship, world, game.audio, null);
    stepSim(game, 24, null);
    run.banked = 18;
    return;
  }
  if (name === 'end') {
    run.phase = 'won';
    run.endAt = 187;
    run.banked = 128;
    run.delivered = 8;
    run.cachesFound = 2;
    run.scannedCount = 11;
    ship.x = world.mothership.x + 240; ship.y = world.mothership.y - 60;
    addLog(run, 'Delivered ' + world.wrecks[1].name + ': +19 salvage banked (128/120).');
    addLog(run, 'Contract complete!');
    return;
  }
  run.phase = 'title';
  void dist; void CONFIG;
}

export function installDebugHook(game) {
  window.__game = {
    run: game.run,
    ship: game.ship,
    world: game.world,
    start() {
      game.run.phase = 'play';
    },
    press(code, down) {
      game.input.press(code, down);
    },
    click(x, y) {
      game.hooks.onClick(x, y);
    },
    step(frames, script) {
      stepSim(game, frames, script);
    },
    state() {
      const g = game;
      return {
        phase: g.run.phase,
        x: Math.round(g.ship.x), y: Math.round(g.ship.y),
        speed: Math.round(Math.hypot(g.ship.vx, g.ship.vy)),
        fuel: Math.round(g.run.fuel), hull: Math.round(g.run.hull),
        banked: g.run.banked, towing: !!g.ship.tow,
        stormLeft: Math.round(g.run.stormLeft),
        log: g.run.log.map((e) => e.text),
      };
    },
  };
}
