// HUD and overlays, drawn on top of the world: resources, storm clock,
// the salvage log, the minimap, and the title / win / lose screens.
import { CONFIG } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,10,22,0.72)';
  ctx.strokeStyle = 'rgba(120,150,210,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.fillStyle = '#e8ecf4';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 11);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x + 52, y, w - 52, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x + 52, y, (w - 52) * Math.max(0, Math.min(1, frac)), 12);
}

export function drawHud(ctx, run, world, ship, time) {
  // Top-left resources.
  panel(ctx, 12, 12, 300, 86);
  bar(ctx, 24, 22, 276, 'FUEL', run.fuel / CONFIG.fuelMax, run.fuel < 25 ? '#ff5a4a' : '#e8a83c');
  bar(ctx, 24, 44, 276, 'HULL', run.hull / CONFIG.hullMax, run.hull < 30 ? '#ff5a4a' : '#7fd08a');
  ctx.fillStyle = '#ffe98a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SALVAGE  ' + run.banked + ' / ' + CONFIG.winSalvage, 24, 88);
  if (ship.tow) {
    ctx.fillStyle = '#9adcff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('TOWING ' + ship.tow.name + '  (+' + ship.tow.value + ')', 170, 88);
  }

  // Top-center storm clock.
  const warn = run.stormLeft < CONFIG.stormWarnAt && run.phase === 'play';
  panel(ctx, CONFIG.viewW / 2 - 130, 12, 260, 34);
  ctx.textAlign = 'center';
  ctx.fillStyle = warn ? '#ff7a6a' : '#e8ecf4';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const mm = Math.floor(run.stormLeft / 60), ss = Math.floor(run.stormLeft % 60);
  ctx.fillText((warn ? 'STORM IN ' : 'STORM FRONT IN ') + mm + ':' + String(ss).padStart(2, '0'), CONFIG.viewW / 2, 35);

  // Tow + dock hint line under the clock.
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#c8d4ec';
  let hint = '';
  if (run.phase === 'play') {
    if (ship.tow) hint = 'Tow the wreck into the green mothership ring  •  R release  •  Q scan';
    else if (ship.docked) hint = 'Docked — refuelling  •  E grapple nearest wreck  •  Q scan';
    else hint = 'WASD fly  •  E grapple  •  Q / click scan  •  R release tow';
  }
  if (hint) ctx.fillText(hint, CONFIG.viewW / 2, 64);

  // Bottom-left salvage log.
  panel(ctx, 12, CONFIG.viewH - 172, 430, 160);
  ctx.fillStyle = '#8fa3c8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP LOG', 24, CONFIG.viewH - 152);
  ctx.font = '13px system-ui, sans-serif';
  run.log.slice(0, 6).forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#f2f5fb' : '#9aa8c4';
    const t = Math.floor(entry.t);
    ctx.fillText('[' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '] ' + entry.text, 24, CONFIG.viewH - 130 + i * 22);
  });

  // Bottom-right minimap.
  const mw = 210, mh = 150, mx = CONFIG.viewW - mw - 12, my = CONFIG.viewH - mh - 12;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / CONFIG.worldW, sy = mh / CONFIG.worldH;
  ctx.fillStyle = '#3d4a63';
  ctx.beginPath(); ctx.arc(mx + world.mothership.x * sx, my + world.mothership.y * sy, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7fd08a';
  ctx.beginPath(); ctx.arc(mx + world.mothership.x * sx, my + world.mothership.y * sy, 11, 0, Math.PI * 2); ctx.stroke();
  for (const w of world.wrecks) {
    if (w.delivered) continue;
    ctx.fillStyle = w.scanned ? '#ffe98a' : '#8a93a8';
    ctx.fillRect(mx + w.x * sx - 2, my + w.y * sy - 2, 4, 4);
  }
  for (const c of world.caches) {
    if (c.revealed && !c.found) {
      ctx.fillStyle = '#e8c33c';
      ctx.fillRect(mx + c.x * sx - 2, my + c.y * sy - 2, 4, 4);
    }
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(mx + ship.x * sx, my + ship.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.strokeRect(mx + 0.5, my + 0.5, mw - 1, mh - 1);
  ctx.fillStyle = '#8fa3c8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FIELD MAP', mx + 8, my + 14);
  void time;
}

export function drawOverlay(ctx, run, world, ship) {
  if (run.phase === 'title') {
    ctx.fillStyle = 'rgba(3,5,12,0.62)';
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe98a';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('STARLIGHT SALVAGE', CONFIG.viewW / 2, 168);
    ctx.fillStyle = '#c8d4ec';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('The debris field of the Kestrel Reach is coming apart. Fly the tug,', CONFIG.viewW / 2, 210);
    ctx.fillText('grapple the wrecks, and bank 120 salvage before the storm front hits.', CONFIG.viewW / 2, 236);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#f2f5fb';
    ctx.fillText('WASD / arrows — fly      E / Space — grapple & release      Q / click — scan pulse', CONFIG.viewW / 2, 300);
    ctx.fillText('R — release tow      Hot wrecks burn your hull: grab them fast.      Dock to refuel.', CONFIG.viewW / 2, 326);
    ctx.fillStyle = '#7fd08a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to launch', CONFIG.viewW / 2, 392);
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('A complete game: 14 wrecks, 4 hidden caches, drifting debris, one storm.', CONFIG.viewW / 2, 432);
  } else if (run.phase === 'won' || run.phase === 'lost') {
    ctx.fillStyle = 'rgba(3,5,12,0.66)';
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    ctx.textAlign = 'center';
    const won = run.phase === 'won';
    ctx.fillStyle = won ? '#7fd08a' : '#ff7a6a';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(won ? 'CONTRACT COMPLETE' : 'TUG LOST', CONFIG.viewW / 2, 220);
    ctx.fillStyle = '#e8ecf4';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(won ? 'The mothership takes your haul aboard. The field keeps the rest.'
      : run.loseReason, CONFIG.viewW / 2, 262);
    ctx.font = 'bold 16px system-ui, sans-serif';
    const mins = Math.floor(run.endAt / 60), secs = Math.floor(run.endAt % 60);
    ctx.fillText('Salvage banked: ' + run.banked + '   •   Wrecks delivered: ' + run.delivered +
      '   •   Caches: ' + run.cachesFound + '   •   Time: ' + mins + ':' + String(secs).padStart(2, '0'),
      CONFIG.viewW / 2, 312);
    ctx.fillStyle = '#7fd08a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to fly again', CONFIG.viewW / 2, 368);
  }
  void world; void ship;
}
