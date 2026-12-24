// world.js — the river chart of Senja Kelotok: five districts, the canal
// network as centreline polylines, one signed-distance field that terrain,
// houses, collision and the wooden map all agree on, and the beacon route.

export const WORLD_HALF = 270;

// Canal centrelines. Each point carries the half-width of open water there,
// so the main market canal is broad and the mangrove cut is a narrow throat.
export const CHANNELS = [
  { name: 'main-canal', pts: [[0, 225, 17], [2, 150, 18], [-4, 80, 19], [0, 20, 19],
      [2, -40, 18], [10, -105, 17], [26, -160, 22], [58, -198, 34], [96, -222, 46]] },
  { name: 'salt-branch', pts: [[-4, 60, 15], [-52, 28, 14], [-104, -18, 14],
      [-142, -58, 16], [-168, -92, 20]] },
  { name: 'mangrove-cut', pts: [[2, -40, 14], [54, -58, 12], [108, -72, 10],
      [150, -70, 11], [186, -58, 15]] },
  { name: 'bell-branch', pts: [[2, 150, 14], [-48, 162, 13], [-98, 168, 13],
      [-144, 166, 15], [-180, 158, 19]] },
  // The pasar cut: a narrow shortcut from the main canal into the salt
  // branch. The gold route never uses it — finding it is the player's own
  // agency, trading a tight throat against the long way round.
  { name: 'pasar-cut', pts: [[0, 20, 9], [-26, 36, 8], [-52, 28, 10]] },
];

// Each district owns a visual identity — wall/roof/lantern palettes and a
// ground tint — so crossing a zone boundary reads before any label does:
// pasar festival colour, garam salt-white, bakau deep green, lonceng
// bell-red, muara blue-grey rock.
export const DISTRICTS = [
  { id: 'pasar',    name: 'PASAR UTAMA',     x: 0,    z: 46,   beacon: [-15, 28],   hue: 0xffb45e,
    walls: [0xb07a4a, 0xc96f2e, 0x4e8d84, 0xb55a6e, 0xd9b878, 0x5a7ab0],
    roofs: [0xd06336, 0x3d857c, 0xc23a5e, 0xe09a2e, 0x2e6e8e],
    lanterns: [0xff9a3c, 0xffc95e, 0xff6e8a, 0x6ed9c9], ground: 0x2c5a42 },
  { id: 'garam',    name: 'DERMAGA GARAM',   x: -142, z: -58,  beacon: [-132, -48], hue: 0xffd9a0,
    walls: [0xe3d7bd, 0xd8c9a8, 0xcbb894, 0xefe6d0, 0xbfae8e],
    roofs: [0x8a6a4a, 0x6e7a86, 0x9c8464, 0x5d6b7a],
    lanterns: [0xffe6b8, 0xffd9a0, 0xfff3d6], ground: 0x8a7c58 },
  { id: 'bakau',    name: 'HUTAN BAKAU',     x: 128,  z: -72,  beacon: [118, -64],  hue: 0xff8a3c,
    walls: [0x4a5a3e, 0x5d4a32, 0x3e5648, 0x6b5a3a],
    roofs: [0x2e4a34, 0x3d5c2e, 0x54402a],
    lanterns: [0xb8e06e, 0xffc95e, 0x7dd9a0], ground: 0x14382a },
  { id: 'lonceng',  name: 'JEMBATAN LONCENG', x: -98, z: 168,  beacon: [-88, 160],  hue: 0xffc46b,
    walls: [0xc8b090, 0xa84a34, 0xd9c4a0, 0x8c4a3a],
    roofs: [0x9c3226, 0x7a2a20, 0xb5502e],
    lanterns: [0xff5a3c, 0xffc46b, 0xff8a5e], ground: 0x4a4438 },
  { id: 'muara',    name: 'MERCUSUAR MUARA', x: 96,   z: -196, beacon: [72, -188],  hue: 0xffe08a,
    walls: [0x9aa8b4, 0xc4ccd2, 0x7d8fa0, 0xe0e4e6],
    roofs: [0x365a7a, 0xb5502e, 0x2e4a66],
    lanterns: [0xffe08a, 0xbfe0f2, 0xfff3d6], ground: 0x2c3e4c },
];

// The order the gold lantern route visits the beacons from the spawn dock.
export const ROUTE_ORDER = ['pasar', 'garam', 'bakau', 'lonceng', 'muara'];

// Waypoint chains along the water, used for the map's gold route line and
// for the floating route lanterns that point to the next dark beacon.
export const ROUTE_LEGS = {
  pasar:   [[0, 66], [-6, 46], [-14, 30]],
  garam:   [[0, 46], [-4, 60], [-52, 28], [-104, -18], [-130, -46]],
  bakau:   [[-132, -48], [-104, -18], [-52, 28], [-4, 60], [0, 20], [2, -40],
            [54, -58], [108, -72], [117, -65]],
  lonceng: [[118, -64], [54, -58], [2, -40], [0, 20], [-4, 80], [2, 150],
            [-48, 162], [-87, 161]],
  muara:   [[-88, 160], [-48, 162], [2, 150], [-4, 80], [0, 20], [2, -40],
            [10, -105], [26, -160], [58, -188], [71, -187]],
};

function segmentDistance(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cz = az + dz * t;
  return { d: Math.hypot(px - cx, pz - cz), t, cx, cz };
}

// Signed clearance from open water: negative inside a canal, positive on land.
export function channelClearance(x, z) {
  let best = Infinity;
  for (const ch of CHANNELS) {
    const pts = ch.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const s = segmentDistance(x, z, a[0], a[1], b[0], b[1]);
      const half = a[2] + (b[2] - a[2]) * s.t;
      const clearance = s.d - half;
      if (clearance < best) best = clearance;
    }
  }
  return best;
}

export function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Deterministic value noise so every run grows the same banks and rooftops.
export function hashNoise(ix, iz) {
  let h = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hashNoise(ix, iz), b = hashNoise(ix + 1, iz);
  const c = hashNoise(ix, iz + 1), d = hashNoise(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// Bank height above the water plane (y = 0). Canal beds sit below zero,
// market banks rise gently, and the far shore climbs into dusk hills.
export function bankHeight(x, z) {
  const clear = channelClearance(x, z);
  const rise = smoothstep(-6, 34, clear);
  const hills = smoothstep(60, 190, clear) * 16;
  const detail = (valueNoise(x * 0.045, z * 0.045) - 0.5) * 3.2
               + (valueNoise(x * 0.16, z * 0.16) - 0.5) * 0.9;
  return -2.4 + rise * (5.8 + detail) + hills * (0.55 + valueNoise(x * 0.02, z * 0.02));
}

export function waterDepthAt(x, z) {
  return Math.max(0, -bankHeight(x, z));
}

export function nearestDistrict(x, z) {
  let best = DISTRICTS[0], bestD = Infinity;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return best;
}

// A seeded stream for set dressing: same market stalls on every load.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
