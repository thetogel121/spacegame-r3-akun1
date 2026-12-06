// Starlight Salvage: glue. Owns the loop, the camera shake, the grapple
// hint flag, and the staged-shot freeze. All mechanics live in the modules.
import { CONFIG } from './config.js';
import { createWorld } from './world.js';
import { createShip, updateShip, nearestWreckInRange } from './ship.js';
import { createRun, doGrapple, doRelease, doScan, applyRules, addLog } from './rules.js';
import { drawWorld } from './render.js';
import { drawHud, drawOverlay } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot, installDebugHook } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();

function newGame(seed) {
  const world = createWorld(seed);
  const ship = createShip(world.mothership.x + 260, world.mothership.y + 40);
  const run = createRun();
  return { world, ship, run };
}

let game = newGame(7);

const hooks = {
  onFirstInput() { audio.unlock(); },
  onGrapple() { doGrapple(game.run, game.ship, game.world, audio); },
  onScan() { doScan(game.run, game.ship, game.world, audio, null); },
  onRelease() { doRelease(game.run, game.ship, audio); },
  onConfirm() {
    if (game.run.phase === 'title') {
      game.run.phase = 'play';
      addLog(game.run, 'Launched. Contract: bank 120 salvage before the storm.');
    } else if (game.run.phase === 'won' || game.run.phase === 'lost') {
      game = newGame(7);
      game.run.phase = 'play';
      addLog(game.run, 'Launched. Contract: bank 120 salvage before the storm.');
      refreshHook();
    }
  },
  onClick(x, y) {
    if (game.run.phase === 'play') {
      // Clicks scan the clicked point of the field.
      const camX = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, game.ship.x - CONFIG.viewW / 2));
      const camY = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, game.ship.y - CONFIG.viewH / 2));
      doScan(game.run, game.ship, game.world, audio, { x: camX + x, y: camY + y });
    } else {
      hooks.onConfirm();
    }
  },
};
game.hooks = hooks;
const input = createInput(canvas, hooks);
game.input = input;
game.audio = audio;

function refreshHook() {
  game.hooks = hooks;
  game.input = input;
  game.audio = audio;
  installDebugHook(game);
}
installDebugHook(game);

function render(time) {
  ctx.save();
  if (game.run.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 8 * game.run.shake, (Math.random() - 0.5) * 8 * game.run.shake);
  }
  drawWorld(ctx, game.run, game.world, game.ship, time);
  drawHud(ctx, game.run, game.world, game.ship, time);
  drawOverlay(ctx, game.run, game.world, game.ship);
  ctx.restore();
}

let last = 0;
function frame(t) {
  const time = t / 1000;
  const dt = Math.min(0.05, last ? time - last : 0.016);
  last = time;
  if (game.run.phase === 'play') {
    for (const w of game.world.wrecks) w.grappleHint = false;
    const near = nearestWreckInRange(game.ship, game.world);
    if (near && !game.ship.tow) near.grappleHint = true;
    updateShip(game.ship, input.input, dt, game.run, game.world);
    applyRules(game.run, game.ship, game.world, dt, audio);
  }
  render(time);
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(shot, game);
  for (const w of game.world.wrecks) w.grappleHint = false;
  const near = nearestWreckInRange(game.ship, game.world);
  if (near && !game.ship.tow && game.run.phase === 'play') near.grappleHint = true;
  render(1.2);
  window.__shotReady = true;
} else {
  addLog(game.run, 'Contract: bank 120 salvage before the storm front.');
  requestAnimationFrame(frame);
}

// Final line: the loop only runs when this module loads without a shot param.
console.log('starlight salvage ready');
