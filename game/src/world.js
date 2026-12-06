// World generation: wrecks worth towing, drifting debris, hidden caches,
// and the mothership you haul everything back to. All placed from one seed.
import { CONFIG } from './config.js';
import { makeRng, range, pick, dist } from './random.js';

const WRECK_KINDS = [
  { kind: 'hulk', label: 'Freighter hulk', min: 14, max: 22, mass: 3, color: '#8a7f6a' },
  { kind: 'pod', label: 'Escape pod', min: 6, max: 10, mass: 1, color: '#7fa3b8' },
  { kind: 'ring', label: 'Ring fragment', min: 16, max: 26, mass: 4, color: '#a08a6a' },
  { kind: 'probe', label: 'Survey probe', min: 8, max: 13, mass: 1, color: '#9ab87f' },
];

const WRECK_NAMES = [
  'ISV Merrow', 'Kestrel-9', 'SS Tamsin', 'Barge Orla', ' surveyor Lumen'.trim(),
  'Hauler Brigg', 'Tender Wren', 'Ark Vela', 'Skiff Plover', 'Tug Anselm',
  'Lighter Fable', 'Barge Corin', 'Packet Sable', 'Tender Ilex',
];

export function createWorld(seed) {
  const rng = makeRng(seed);
  const mothership = { x: 620, y: 1500, radius: 70 };
  const wrecks = [];
  for (let i = 0; i < CONFIG.wreckCount; i++) {
    const spec = pick(rng, WRECK_KINDS);
    let x = 0, y = 0, tries = 0;
    do {
      x = range(rng, 300, CONFIG.worldW - 300);
      y = range(rng, 300, CONFIG.worldH - 300);
      tries++;
    } while (dist(x, y, mothership.x, mothership.y) < 700 && tries < 40);
    const hot = rng() < 0.3;
    wrecks.push({
      id: i,
      kind: spec.kind,
      label: spec.label,
      name: WRECK_NAMES[i % WRECK_NAMES.length],
      x, y,
      angle: rng() * Math.PI * 2,
      spin: range(rng, -0.25, 0.25),
      radius: spec.kind === 'ring' ? 42 : spec.kind === 'hulk' ? 36 : 22,
      value: Math.round(range(rng, spec.min, spec.max)),
      mass: spec.mass,
      color: spec.color,
      hot,
      scanned: false,
      revealedUntil: 0,
      hasCache: false,
      delivered: false,
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
    });
  }
  // Some wrecks hide a cache clue: scanning one reveals the nearest cache.
  const clueIdx = new Set();
  while (clueIdx.size < 5) clueIdx.add(Math.floor(rng() * wrecks.length));
  for (const i of clueIdx) wrecks[i].hasCache = true;

  const debris = [];
  for (let i = 0; i < 55; i++) {
    debris.push({
      x: range(rng, 150, CONFIG.worldW - 150),
      y: range(rng, 150, CONFIG.worldH - 150),
      vx: range(rng, -22, 22),
      vy: range(rng, -22, 22),
      angle: rng() * Math.PI * 2,
      spin: range(rng, -0.8, 0.8),
      radius: range(rng, 9, 20),
      sides: 5 + Math.floor(rng() * 4),
      shade: 0.5 + rng() * 0.4,
    });
  }

  const caches = [];
  for (let i = 0; i < CONFIG.cacheCount; i++) {
    let x = 0, y = 0, tries = 0;
    do {
      x = range(rng, 400, CONFIG.worldW - 400);
      y = range(rng, 400, CONFIG.worldH - 400);
      tries++;
    } while (dist(x, y, mothership.x, mothership.y) < 900 && tries < 40);
    caches.push({
      id: i, x, y, radius: 18, value: Math.round(range(rng, 10, 18)),
      found: false, revealed: false, pulse: rng() * Math.PI * 2,
    });
  }

  // Star layers for parallax: three depths, fixed positions in world space.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 170, 110][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * CONFIG.worldW,
        y: rng() * CONFIG.worldH,
        layer,
        size: [1.4, 2, 3][layer],
        tw: rng() * Math.PI * 2,
        tint: pick(rng, ['235,240,255', '235,240,255', '255,230,180', '180,220,255']),
      });
    }
  }
  const nebulae = [];
  for (let i = 0; i < 12; i++) {
    nebulae.push({
      x: rng() * CONFIG.worldW,
      y: rng() * CONFIG.worldH,
      r: range(rng, 320, 680),
      hue: pick(rng, ['38, 90, 160', '120, 60, 150', '20, 110, 110', '150, 70, 90']),
      alpha: range(rng, 0.16, 0.3),
    });
  }
  // Backdrop planets: big banded worlds that make the field read as places.
  const planets = [
    { x: 950, y: 620, r: 170, c1: '#2c4a7a', c2: '#101c33', band: '#4a6a9a', ring: false },
    { x: 3450, y: 2350, r: 210, c1: '#7a4a2c', c2: '#331a0e', band: '#a06a3a', ring: true },
    { x: 2700, y: 480, r: 120, c1: '#2c6a5a', c2: '#0e2c24', band: '#4a9a7a', ring: false },
  ];
  // Depth dressing (variant D): foreground ridge slabs that slide past
  // faster than the field, and bright flare stars with cross spikes.
  const ridges = [];
  for (let i = 0; i < 6; i++) {
    ridges.push({
      x: rng() * CONFIG.worldW * 1.4,
      y: rng() * CONFIG.worldH * 1.4,
      w: range(rng, 300, 700),
      h: range(rng, 120, 300),
      tilt: range(rng, -0.5, 0.5),
      alpha: range(rng, 0.5, 0.75),
    });
  }
  const flares = [];
  for (let i = 0; i < 10; i++) {
    flares.push({
      x: rng() * CONFIG.worldW,
      y: rng() * CONFIG.worldH,
      len: range(rng, 14, 26),
    });
  }
  return { mothership, wrecks, debris, caches, stars, nebulae, planets, ridges, flares, seed };
}
