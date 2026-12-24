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
];

export const DISTRICTS = [
  { id: 'pasar',    name: 'PASAR UTAMA',     x: 0,    z: 46,   beacon: [-15, 28],   hue: 0xffb45e },
  { id: 'garam',    name: 'DERMAGA GARAM',   x: -142, z: -58,  beacon: [-132, -48], hue: 0xffd9a0 },
  { id: 'bakau',    name: 'HUTAN BAKAU',     x: 128,  z: -72,  beacon: [118, -64],  hue: 0xff8a3c },
  { id: 'lonceng',  name: 'JEMBATAN LONCENG', x: -98, z: 168,  beacon: [-88, 160],  hue: 0xffc46b },
  { id: 'muara',    name: 'MERCUSUAR MUARA', x: 96,   z: -196, beacon: [72, -188],  hue: 0xffe08a },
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
