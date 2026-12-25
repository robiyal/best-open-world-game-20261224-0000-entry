// scene.js — building the floating market: terrain from the channel field,
// stilt houses and market stalls, lantern strings, the arched bamboo bridge,
// salt pyramids, mangrove roots, bell gates and the Muara lighthouse.
// Repeated things are InstancedMesh; every district owns a lantern chain
// that wakes when its beacon is lit.

import * as THREE from 'three';
import { CHANNELS, DISTRICTS, bankHeight, channelClearance, nearestDistrict,
         seededRandom, smoothstep, valueNoise } from './world.js';
import { craftTextures } from './craft.js';

const CRAFT = typeof document !== 'undefined' ? craftTextures() : null;

const rand = seededRandom(20261224);
const pick = (arr) => arr[Math.floor(rand() * arr.length) % arr.length];
const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();

export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,220,160,1)');
  g.addColorStop(0.35, 'rgba(255,170,80,0.55)');
  g.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const GLOW = typeof document !== 'undefined' ? glowTexture() : null;

function standard(color, roughness = 0.92) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.0 });
}

// A gabled roof prism, ridge along +z, base 1x1, height 1.
function roofPrismGeometry() {
  const v = [
    -0.5, 0, -0.5,  0.5, 0, -0.5,  0, 1, -0.5,
    0.5, 0, 0.5,   -0.5, 0, 0.5,   0, 1, 0.5,
  ];
  const faces = [
    0, 1, 2,  3, 4, 5,          // gable ends
    0, 2, 5,  0, 5, 4,          // left slope
    2, 1, 3,  2, 3, 5,          // right slope
    0, 4, 3,  0, 3, 1,          // underside
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(
    [0,0, 1,0, 0.5,1, 1,1, 0,1, 0.5,0], 2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

function buildTerrain() {
  const size = 580, seg = 150;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const mud = new THREE.Color(0x3d3428), sand = new THREE.Color(0x8a7350);
  const grass = new THREE.Color(0x27503e), deepGrass = new THREE.Color(0x17382f);
  const hill = new THREE.Color(0x22364a), bed = new THREE.Color(0x14202e);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = bankHeight(x, z);
    pos.setY(i, y);
    const n = valueNoise(x * 0.09 + 40, z * 0.09);
    let c;
    if (y < -0.4) c = bed.clone();
    else if (y < 0.55) c = mud.clone().lerp(sand, smoothstep(-0.4, 0.55, y));
    else if (y < 5.5) c = grass.clone().lerp(deepGrass, n);
    else c = deepGrass.clone().lerp(hill, smoothstep(5.5, 15, y));
    // Zone contrast in the ground itself: salt-pale west, mangrove-dark
    // east, bell-red earth north-west, blue-grey rock at the delta.
    if (y > 0.55) {
      const d = nearestDistrict(x, z);
      const dist = Math.hypot(x - d.x, z - d.z);
      c.lerp(new THREE.Color(d.ground), 0.55 * smoothstep(150, 55, dist));
    }
    c.offsetHSL(0, 0, (n - 0.5) * 0.035);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1.0, metalness: 0 }));
  terrain.name = 'riverbanks-from-channel-field';
  terrain.receiveShadow = true;
  return terrain;
}

// Sample house plots along every canal: both banks, facing the water.
function housePlots() {
  const plots = [];
  for (const ch of CHANNELS) {
    if (ch.name === 'pasar-cut') continue; // shortcut stays wild, no plots
    const pts = ch.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.floor(len / 12.5);
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const cx = a[0] + (b[0] - a[0]) * t, cz = a[1] + (b[1] - a[1]) * t;
        const half = a[2] + (b[2] - a[2]) * t;
        const dirx = (b[0] - a[0]) / len, dirz = (b[1] - a[1]) / len;
        for (const side of [-1, 1]) {
          const density = ch.name === 'main-canal' ? 0.86
            : ch.name === 'pasar-cut' ? 0
            : ch.name === 'mangrove-cut' ? 0.22 : 0.55;
          if (rand() > density) continue;
          const off = half + 10.5 + rand() * 8;
          const x = cx + (-dirz) * side * off + (rand() - 0.5) * 3;
          const z = cz + dirx * side * off + (rand() - 0.5) * 3;
          if (Math.abs(z + 10) < 9 && Math.abs(x) < 34) continue; // bridge clearing
          plots.push({ x, z, face: Math.atan2(cx - x, cz - z),
                       w: 5.6 + rand() * 2.8, d: 4.8 + rand() * 2.2,
                       h: 3.0 + rand() * 1.4, district: nearestDistrict(x, z).id });
        }
      }
    }
  }
  return plots;
}

const DISTRICT_BY_ID = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));

function buildStiltHouses(plots, lanternSink) {
  const group = new THREE.Group();
  group.name = 'stilt-houses';
  const n = plots.length;
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: CRAFT.anyaman, roughness: 0.95 }), n);
  const roofs = new THREE.InstancedMesh(roofPrismGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: CRAFT.anyamanFine, roughness: 0.92 }), n);
  const stilts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.2, 1, 5),
    new THREE.MeshStandardMaterial({ color: 0x8a6a44, map: CRAFT.jati, roughness: 0.95 }), n * 4);
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 1.05),
    new THREE.MeshBasicMaterial({ color: 0xffc06a }), n * 2);
  walls.castShadow = roofs.castShadow = true;
  walls.receiveShadow = true;
  let si = 0, wi = 0;
  plots.forEach((p, i) => {
    const ground = bankHeight(p.x, p.z);
    const floorY = Math.max(ground, 0.4) + 1.5 + rand() * 0.8;
    dummy.position.set(p.x, floorY + p.h / 2, p.z);
    dummy.rotation.set(0, p.face, 0);
    dummy.scale.set(p.w, p.h, p.d);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
    walls.setColorAt(i, tmpColor.setHex(pick(DISTRICT_BY_ID[p.district].walls)));
    dummy.position.y = floorY + p.h;
    dummy.rotation.z = (rand() - 0.5) * 0.05;
    dummy.scale.set(p.w * (1.1 + rand() * 0.22), 1.35 + rand() * 1.15, p.d * (1.12 + rand() * 0.2));
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
    roofs.setColorAt(i, tmpColor.setHex(pick(DISTRICT_BY_ID[p.district].roofs)));
    const cos = Math.cos(p.face), sin = Math.sin(p.face);
    for (const [lx, lz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
      const wx = p.x + (lx * p.w) * cos + (lz * p.d) * sin;
      const wz = p.z - (lx * p.w) * sin + (lz * p.d) * cos;
      const top = floorY + 0.2, bottom = Math.min(bankHeight(wx, wz), 0) - 0.6;
      dummy.position.set(wx, (top + bottom) / 2, wz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, top - bottom, 1);
      dummy.updateMatrix();
      stilts.setMatrixAt(si++, dummy.matrix);
    }
    for (const lx of [-0.24, 0.24]) {
      const wx = p.x + (lx * p.w) * cos + (p.d / 2 + 0.03) * sin;
      const wz = p.z - (lx * p.w) * sin + (p.d / 2 + 0.03) * cos;
      dummy.position.set(wx, floorY + p.h * 0.55, wz);
      dummy.rotation.set(0, p.face, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      windows.setMatrixAt(wi, dummy.matrix);
      windows.setColorAt(wi, tmpColor.setHex(rand() < 0.78 ? 0xffbe62 : 0x2a3550));
      wi++;
    }
    if (rand() < 0.55) {
      lanternSink.push({ x: p.x + sin * (p.d / 2 + 1.1), y: floorY + p.h * 0.82,
                         z: p.z + cos * (p.d / 2 + 1.1), district: p.district, size: 0.34 });
    }
  });
  group.add(walls, roofs, stilts, windows);
  return group;
}

// Crates, barrels and striped stall canopies along the market piers.
function buildMarketDressing(lanternSink) {
  const group = new THREE.Group();
  group.name = 'market-stalls-and-crates';
  const crateColors = [0xc96f2e, 0x2e8b74, 0xd9a441, 0xa83e32, 0x3f6ea5, 0x7a9a3a, 0xc23a7a, 0x2e9ab0, 0xe06a3a, 0x6a4ac2];
  const crates = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.1, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: CRAFT.jati, roughness: 0.92 }), 130);
  const barrels = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.55, 0.62, 1.25, 9),
    new THREE.MeshStandardMaterial({ color: 0xa87c4e, map: CRAFT.jatiLong, roughness: 0.92 }), 60);
  const canopies = new THREE.InstancedMesh(roofPrismGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: CRAFT.batik, roughness: 0.9 }), 26);
  let ci = 0, bi = 0, ki = 0;
  for (let z = 96; z > -84 && ki < 26; z -= 7.5) {
    for (const side of [-1, 1]) {
      if (rand() < 0.3 || ki >= 26) continue;
      const x = side * (25 + rand() * 2.5);
      const y = Math.max(bankHeight(x, z), 0.3);
      dummy.position.set(x, y + 2.6, z);
      dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
      dummy.scale.set(5.2, 1.5, 4.4);
      dummy.updateMatrix();
      canopies.setMatrixAt(ki, dummy.matrix);
      canopies.setColorAt(ki, tmpColor.setHex(pick(crateColors)));
      ki++;
      for (let k = 0; k < 4 && ci < 130; k++) {
        dummy.position.set(x + (rand() - 0.5) * 3.4, y + 0.55 + (k > 2 ? 1.1 : 0),
                           z + (rand() - 0.5) * 3.4);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.setScalar(0.8 + rand() * 0.5);
        dummy.updateMatrix();
        crates.setMatrixAt(ci, dummy.matrix);
        crates.setColorAt(ci, tmpColor.setHex(pick(crateColors)));
        ci++;
      }
      if (bi < 60) {
        dummy.position.set(x - side * 2.6, y + 0.62, z + 1.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        barrels.setMatrixAt(bi++, dummy.matrix);
      }
      lanternSink.push({ x: x - side * 2.2, y: y + 3.1, z, district: 'pasar', size: 0.4 });
    }
  }
  crates.count = ci; barrels.count = bi; canopies.count = ki;
  crates.castShadow = canopies.castShadow = true;
  group.add(crates, barrels, canopies);
  return group;
}

// Catenary lantern strings across the water: the gold ceiling of the market.
const stringLinePoints = [];
function lanternString(lanternSink, ax, az, bx, bz, height, count, district) {
  let prev = null;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const sag = Math.sin(t * Math.PI) * 2.6;
    const point = {
      x: ax + (bx - ax) * t, y: height - sag, z: az + (bz - az) * t,
      district, size: 0.30 + (i % 2) * 0.07,
    };
    lanternSink.push(point);
    if (prev) stringLinePoints.push(prev.x, prev.y + 0.42, prev.z, point.x, point.y + 0.42, point.z);
    prev = point;
  }
}

function buildLanternStrings(lanternSink) {
  for (const z of [84, 62, 40, 16, -34, -58, -84]) {
    lanternString(lanternSink, -23, z, 23, z + 3, 10.5, 11, 'pasar');
  }
  lanternString(lanternSink, -70, 6, -38, 44, 9.5, 9, 'garam');
  lanternString(lanternSink, -128, -34, -104, -6, 9.5, 9, 'garam');
  lanternString(lanternSink, 34, -44, 66, -76, 9, 9, 'bakau');
  lanternString(lanternSink, 96, -52, 124, -88, 8.6, 9, 'bakau');
  lanternString(lanternSink, -70, 148, -44, 178, 9.5, 9, 'lonceng');
  lanternString(lanternSink, -122, 152, -96, 182, 9.5, 9, 'lonceng');
  lanternString(lanternSink, 8, -132, 44, -176, 10, 9, 'muara');
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(stringLinePoints, 3));
  const lines = new THREE.LineSegments(lineGeo,
    new THREE.LineBasicMaterial({ color: 0x2a1c12, transparent: true, opacity: 0.85 }));
  lines.name = 'lantern-string-cords';
  return lines;
}

// One instanced mesh for every hanging lantern, plus additive glow points.
// District chains start dim slate and wake gold when their beacon lights.
function buildLanternField(sink) {
  const n = sink.length;
  const orbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, map: CRAFT.kertasMinyak }), n);
  orbs.name = 'district-lantern-chains';
  const glowPos = new Float32Array(n * 3);
  const glowCol = new Float32Array(n * 3);
  sink.forEach((l, i) => {
    dummy.position.set(l.x, l.y, l.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(l.size, l.size * 1.18, l.size);
    dummy.updateMatrix();
    orbs.setMatrixAt(i, dummy.matrix);
    glowPos.set([l.x, l.y, l.z], i * 3);
  });
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
  const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({
    size: 1.8, map: GLOW, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: true,
  }));
  glow.name = 'lantern-glow-points';
  const lit = new Set();
  const bonus = new Set(); // lanterns woken early by the ARUS LENTERA tide
  const dim = new THREE.Color(0x46587a), warm = new THREE.Color(0xff9a3c);
  const warm2 = new THREE.Color(0xff7d26);
  function refresh() {
    sink.forEach((l, i) => {
      const on = lit.has(l.district) || bonus.has(i);
      const palette = DISTRICT_BY_ID[l.district].lanterns;
      const c = on ? new THREE.Color(palette[i % palette.length]) : dim;
      orbs.setColorAt(i, c);
      const g = on ? 0.5 : 0.04;
      glowCol[i * 3] = g; glowCol[i * 3 + 1] = g * 0.62; glowCol[i * 3 + 2] = g * 0.26;
    });
    orbs.instanceColor.needsUpdate = true;
    glowGeo.attributes.color.needsUpdate = true;
  }
  refresh();
  return {
    group: (() => { const g = new THREE.Group(); g.add(orbs, glow); return g; })(),
    setDistrictLit(id, on) { on ? lit.add(id) : lit.delete(id); refresh(); },
    // ARUS LENTERA: wake the n nearest still-dark lanterns around the boat.
    wakeNearest(x, z, n) {
      const dark = sink.map((l, i) => ({ i, d: (l.x - x) ** 2 + (l.z - z) ** 2 }))
        .filter((e) => !lit.has(sink[e.i].district) && !bonus.has(e.i))
        .sort((a, b) => a.d - b.d).slice(0, n);
      dark.forEach((e) => bonus.add(e.i));
      refresh();
      return dark.length;
    },
    clearBonus() { bonus.clear(); refresh(); },
    litPoints() {
      return sink.filter((l, i) => lit.has(l.district) || bonus.has(i))
        .map((l) => new THREE.Vector3(l.x, l.y, l.z));
    },
    count: n,
    litCount() { return sink.filter((l, i) => lit.has(l.district) || bonus.has(i)).length; },
  };
}

// The arched bamboo bridge that gates the market canal.
function buildArchedBridge(lanternSink) {
  const group = new THREE.Group();
  group.name = 'arched-bamboo-bridge';
  const wood = new THREE.MeshStandardMaterial({ color: 0xb08254, map: CRAFT.jatiLong, roughness: 0.92 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x7d5a38, map: CRAFT.jati, roughness: 0.95 });
  const span = 27, peak = 11.5, zc = -10;
  const deckY = (x) => 2.2 + peak * (1 - (x / span) ** 2);
  for (let x = -span; x <= span; x += 2.2) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 7.4), wood);
    plank.position.set(x, deckY(x), zc);
    plank.rotation.z = Math.atan2(deckY(x + 1) - deckY(x - 1), 2);
    plank.castShadow = plank.receiveShadow = true;
    group.add(plank);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.7, 6), darkWood);
      post.position.set(x, deckY(x) + 0.9, zc + side * 3.5);
      group.add(post);
    }
  }
  for (const side of [-1, 1]) {
    for (let x = -span; x < span; x += 4.4) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.7, 6), darkWood);
      rail.position.set(x + 2.2, (deckY(x) + deckY(x + 4.4)) / 2 + 1.75, zc + side * 3.5);
      rail.rotation.z = Math.PI / 2 - Math.atan2(deckY(x + 4.4) - deckY(x), 4.4);
      group.add(rail);
    }
  }
  for (const x of [-24, -15, 15, 24]) {
    for (const side of [-1, 1]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, deckY(x) + 3, 7), darkWood);
      pile.position.set(x, (deckY(x) - 3) / 2, zc + side * 3.1);
      group.add(pile);
    }
  }
  for (const side of [-1, 1]) {
    const gatePost = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 15, 8), darkWood);
    gatePost.position.set(side * 24.5, 6.4, zc);
    gatePost.castShadow = true;
    group.add(gatePost);
    lanternSink.push({ x: side * 24.5, y: 14.6, z: zc, district: 'pasar', size: 0.85 });
  }
  for (let x = -18; x <= 18; x += 6) {
    lanternSink.push({ x, y: deckY(x) - 1.6, z: zc, district: 'pasar', size: 0.5 });
  }
  return group;
}

// Palms on the banks, layered mangrove canopy in the east cut, hill trees.
function buildVegetation() {
  const group = new THREE.Group();
  group.name = 'palms-mangroves-and-hill-trees';
  const palmSpots = [], mangroveSpots = [], hillSpots = [];
  for (let i = 0; i < 900 && palmSpots.length < 90; i++) {
    const x = (rand() - 0.5) * 460, z = (rand() - 0.5) * 460;
    const clear = channelClearance(x, z), y = bankHeight(x, z);
    if (clear > 1 && clear < 26 && y > 0.2 && y < 6) palmSpots.push({ x, z, y });
  }
  for (let i = 0; i < 500 && mangroveSpots.length < 64; i++) {
    const x = 55 + rand() * 150, z = -118 + rand() * 95;
    const clear = channelClearance(x, z), y = bankHeight(x, z);
    if (clear > 5 && clear < 20 && y > -1.2) mangroveSpots.push({ x, z, y: Math.max(y, -0.4) });
  }
  for (let i = 0; i < 900 && hillSpots.length < 130; i++) {
    const x = (rand() - 0.5) * 520, z = (rand() - 0.5) * 520;
    const clear = channelClearance(x, z), y = bankHeight(x, z);
    if (clear > 34 && y > 3) hillSpots.push({ x, z, y });
  }
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.38, 1, 6), standard(0x5a4230), palmSpots.length + hillSpots.length);
  const fronds = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.5, 4.6, 4), standard(0x2c6e4a, 0.95), palmSpots.length * 7);
  const canopy = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1), standard(0xffffff, 0.98),
    mangroveSpots.length * 3 + hillSpots.length * 2);
  const roots = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.1, 0.16, 1, 5), standard(0x4c3a2c), mangroveSpots.length * 5);
  let ti = 0, fi = 0, ci = 0, ri = 0;
  for (const p of palmSpots) {
    const h = 6.5 + rand() * 3.5, lean = (rand() - 0.5) * 0.35;
    dummy.position.set(p.x, p.y + h / 2, p.z);
    dummy.rotation.set(lean, rand() * Math.PI, lean * 0.6);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti++, dummy.matrix);
    const topX = p.x + Math.sin(lean) * h * 0.4, topY = p.y + h, topZ = p.z;
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rand() * 0.4;
      dummy.position.set(topX + Math.cos(a) * 1.7, topY + 0.55 + (rand() - 0.5) * 0.5, topZ + Math.sin(a) * 1.7);
      dummy.rotation.set(Math.sin(a) * (0.95 + rand() * 0.45), 0, -Math.cos(a) * (0.95 + rand() * 0.45));
      dummy.scale.set(0.45 + rand() * 0.3, 0.8 + rand() * 0.5, 1.3 + rand() * 0.7);
      dummy.updateMatrix();
      fronds.setMatrixAt(fi++, dummy.matrix);
    }
  }
  for (const p of hillSpots) {
    const h = 3.5 + rand() * 2.5;
    dummy.position.set(p.x, p.y + h / 2, p.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(1.4, h, 1.4);
    dummy.updateMatrix();
    trunks.setMatrixAt(ti++, dummy.matrix);
    for (let k = 0; k < 2; k++) {
      dummy.position.set(p.x + (rand() - 0.5) * 3.4, p.y + h + 1.0 + k * (1.0 + rand()), p.z + (rand() - 0.5) * 3.4);
      dummy.rotation.set(rand() * 0.7, rand() * Math.PI, rand() * 0.7);
      dummy.scale.set(2.2 + rand() * 2.4, 1.2 + rand() * 1.3, 2.2 + rand() * 2.4);
      dummy.updateMatrix();
      canopy.setMatrixAt(ci, dummy.matrix);
      canopy.setColorAt(ci, tmpColor.setHex(pick([0x1e4d3a, 0x265c40, 0x173f33])));
      ci++;
    }
  }
  for (const p of mangroveSpots) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rand();
      dummy.position.set(p.x + Math.cos(a) * 1.1, p.y + 1.1, p.z + Math.sin(a) * 1.1);
      dummy.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
      dummy.scale.set(1, 3.2, 1);
      dummy.updateMatrix();
      roots.setMatrixAt(ri++, dummy.matrix);
    }
    for (let k = 0; k < 3; k++) {
      dummy.position.set(p.x + (rand() - 0.5) * 4.4, p.y + 4.0 + rand() * 2.4, p.z + (rand() - 0.5) * 4.4);
      dummy.rotation.set(rand() * 0.65, rand() * Math.PI, rand() * 0.65);
      dummy.scale.set(1.9 + rand() * 2.0, 1.0 + rand() * 1.0, 1.9 + rand() * 2.0);
      dummy.updateMatrix();
      canopy.setMatrixAt(ci, dummy.matrix);
      canopy.setColorAt(ci, tmpColor.setHex(pick([0x1d5c46, 0x27694c, 0x17493a])));
      ci++;
    }
  }
  trunks.count = ti; fronds.count = fi; canopy.count = ci; roots.count = ri;
  canopy.castShadow = true;
  group.add(trunks, fronds, canopy, roots);
  return group;
}

// Salt pyramids, pale warehouses and the slow waterwheel of Dermaga Garam.
function buildSaltYard() {
  const group = new THREE.Group();
  group.name = 'salt-yard';
  const salt = standard(0xe8e2d2, 1.0);
  const spots = [[-162, -78, 9], [-150, -88, 7], [-172, -64, 6], [-138, -96, 8], [-158, -44, 5.5]];
  for (const [x, z, s] of spots) {
    const pile = new THREE.Mesh(new THREE.ConeGeometry(s, s * 0.52, 4), salt);
    pile.position.set(x, Math.max(bankHeight(x, z), 0.4) + s * 0.26, z);
    pile.rotation.y = Math.PI / 4 + rand() * 0.4;
    pile.castShadow = pile.receiveShadow = true;
    group.add(pile);
  }
  for (const [x, z, ry] of [[-126, -84, 0.5], [-146, -30, -0.4], [-118, -66, 0.9]]) {
    const y = Math.max(bankHeight(x, z), 0.4);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(15, 6, 10), standard(0xcbb894));
    hall.position.set(x, y + 3, z);
    hall.rotation.y = ry;
    hall.castShadow = hall.receiveShadow = true;
    const roof = new THREE.Mesh(roofPrismGeometry(), standard(0x8a6a4a, 0.9));
    roof.scale.set(16.4, 3.4, 11.4);
    roof.position.set(x, y + 6, z);
    roof.rotation.y = ry;
    roof.castShadow = true;
    group.add(hall, roof);
  }
  const wheel = new THREE.Group();
  wheel.name = 'salt-waterwheel';
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.32, 8, 22), standard(0x6d4a2a));
  wheel.add(rim);
  for (let k = 0; k < 8; k++) {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.35, 9.2, 1.7), standard(0x7d5836));
    paddle.rotation.z = (k / 8) * Math.PI;
    wheel.add(paddle);
  }
  wheel.position.set(-124, 4.4, -40);
  wheel.rotation.y = 0.7;
  group.add(wheel);
  group.userData.wheel = wheel;
  return group;
}

// Three tiered bell gates guiding the south-west branch home.
function buildBellGates(lanternSink) {
  const group = new THREE.Group();
  group.name = 'bell-gates';
  const wood = standard(0x6e3b2a), dark = standard(0x472a1e);
  const gates = [[-62, 166, 15], [-98, 168, 17], [-132, 166, 19]];
  gates.forEach(([x, z, h], gi) => {
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, h, 8), wood);
      post.position.set(x, h / 2 - 1, z + side * 11);
      post.castShadow = true;
      group.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 27), dark);
    beam.position.set(x, h - 0.6, z);
    beam.castShadow = true;
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 23), wood);
    beam2.position.set(x, h - 3.1, z);
    group.add(beam, beam2);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.25, 1.9, 10),
      new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.45, metalness: 0.65 }));
    bell.position.set(x, h - 4.6, z);
    group.add(bell);
    lanternSink.push({ x, y: h - 1.9, z: z - 7, district: 'lonceng', size: 0.55 });
    lanternSink.push({ x, y: h - 1.9, z: z + 7, district: 'lonceng', size: 0.55 });
    void gi;
  });
  return group;
}

// Mercusuar Muara: the vertical landmark visible from the spawn dock,
// striped tower, lamp room and a slow volumetric beam over the delta.
function buildLighthouse() {
  const group = new THREE.Group();
  group.name = 'mercusuar-muara-lighthouse';
  const x = 104, z = -198;
  const baseY = Math.max(bankHeight(x, z), 0.5);
  for (let i = 0; i < 7; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4 + rand() * 3.4, 0),
      standard(0x3c4658, 1.0));
    const a = rand() * Math.PI * 2;
    rock.position.set(x + Math.cos(a) * (6 + rand() * 5), 0.4, z + Math.sin(a) * (6 + rand() * 5));
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.castShadow = true;
    group.add(rock);
  }
  const stripes = [0xe8ddc8, 0xb5502e, 0xe8ddc8, 0xb5502e, 0xe8ddc8, 0xb5502e];
  let y = baseY;
  stripes.forEach((color, i) => {
    const h = 6.4;
    const rBottom = 4.6 - i * 0.42, rTop = 4.6 - (i + 1) * 0.42;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 14), standard(color, 0.85));
    band.position.set(x, y + h / 2, z);
    band.castShadow = true;
    group.add(band);
    y += h;
  });
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.7, 14), standard(0x3a2c20));
  gallery.position.set(x, y + 0.35, z);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 3.0, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  lamp.position.set(x, y + 2.2, z);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 3.4, 12), standard(0x8c3b2a, 0.85));
  cap.position.set(x, y + 5.4, z);
  cap.castShadow = true;
  group.add(gallery, lamp, cap);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: GLOW, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0.95 }));
  glow.scale.setScalar(38);
  glow.position.set(x, y + 2.2, z);
  group.add(glow);
  const beamGeo = new THREE.ConeGeometry(7, 72, 18, 1, true);
  beamGeo.translate(0, -36, 0);
  beamGeo.rotateX(-Math.PI / 2 - 0.10);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, opacity: 0.07, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  beam.position.set(x, y + 2.2, z);
  beam.name = 'lighthouse-beam';
  group.add(beam);
  group.userData.beam = beam;
  group.userData.lampPoint = new THREE.Vector3(x, y + 2.2, z);
  return group;
}

// A beacon dock: plank pier, twin posts, ring and the great suar orb.
function buildBeaconDock(district) {
  const [x, z] = district.beacon;
  const group = new THREE.Group();
  group.name = `beacon-dock-${district.id}`;
  const wood = standard(0x6d4a2a), dark = standard(0x472f1c);
  const pier = new THREE.Mesh(new THREE.BoxGeometry(13, 0.55, 6.5), wood);
  pier.position.set(x, 1.15, z);
  pier.rotation.y = Math.atan2(district.x - x, district.z - z) + Math.PI / 2;
  pier.castShadow = pier.receiveShadow = true;
  group.add(pier);
  for (const [dx, dz] of [[-5.6, -2.6], [5.6, -2.6], [-5.6, 2.6], [5.6, 2.6]]) {
    const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 3.4, 7), dark);
    const c = Math.cos(pier.rotation.y), s = Math.sin(pier.rotation.y);
    pile.position.set(x + dx * c + dz * s, 0, z - dx * s + dz * c);
    group.add(pile);
  }
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 8.6, 8), dark);
    post.position.set(x + side * 2.5, 5.2, z);
    post.castShadow = true;
    group.add(post);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.55, 0.55), wood);
  cross.position.set(x, 9.2, z);
  group.add(cross);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.16, 8, 26),
    new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.4, metalness: 0.6 }));
  ring.position.set(x, 7.0, z);
  group.add(ring);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0x46587a, map: CRAFT.kertasMinyak });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.35, 18, 14), orbMat);
  orb.position.set(x, 7.0, z);
  orb.scale.y = 1.16;
  group.add(orb);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: GLOW, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0 }));
  glow.scale.setScalar(12.5);
  glow.position.copy(orb.position);
  group.add(glow);
  // Sightline column: lantern light breathing up through the dusk mist
  // over the NEXT dark beacon only — see it from across the river, then go
  // there. A fresnel-soft shader column (bright core, edges dissolving
  // into fog, warm district tint) so it reads as beacon glow in wet air,
  // never a hard futuristic beam.
  const warm = new THREE.Color(district.hue).lerp(new THREE.Color(0xffa64d), 0.45);
  const pillarMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, fog: false,
    uniforms: {
      uColor: { value: warm }, uOpacity: { value: 0 }, uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalMatrix * normal;
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float core = pow(facing, 1.8);
        float vertical = smoothstep(0.0, 0.22, vUv.y)
          * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float breathe = 0.88 + 0.12 * sin(uTime * 1.4 + vUv.y * 5.0);
        float a = uOpacity * core * vertical * breathe;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 6.8, 68, 24, 1, true), pillarMat);
  pillar.position.set(x, 40, z);
  pillar.name = `sightline-pillar-${district.id}`;
  group.add(pillar);
  // Mist pool where the column meets the water — lantern haze, not a base plate.
  const mistMat = new THREE.SpriteMaterial({
    map: GLOW, color: warm, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0 });
  const mist = new THREE.Sprite(mistMat);
  mist.scale.set(26, 13, 1);
  mist.position.set(x, 8.5, z);
  group.add(mist);
  return { group, orbMat, glow, pillar, mistMat, point: new THREE.Vector3(x, 7.0, z), pierY: 1.45 };
}

// Dusk cloud silhouettes and low mist sheets over the mangrove cut.
function buildAtmosphere() {
  const group = new THREE.Group();
  group.name = 'dusk-clouds-and-mangrove-mist';
  const cloudMats = [0x4a3560, 0x6b4258, 0x3c2f55].map((c) =>
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, fog: false }));
  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Group();
    const mat = pick(cloudMats);
    const puffs = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < puffs; k++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat);
      puff.position.set(k * 16 - puffs * 8 + rand() * 8, rand() * 3.5, rand() * 7);
      puff.scale.set(17 + rand() * 15, 3.2 + rand() * 1.8, 6 + rand() * 4);
      cloud.add(puff);
    }
    const a = rand() * Math.PI * 2, r = 380 + rand() * 240;
    cloud.position.set(Math.cos(a) * r, 86 + rand() * 70, Math.sin(a) * r);
    cloud.lookAt(0, cloud.position.y, 0);
    group.add(cloud);
  }
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0x9fb6c9, transparent: true, opacity: 0.055, depthWrite: false,
    side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(56, 9), mistMat);
    mist.position.set(58 + rand() * 110, 3.2 + rand() * 2.4, -96 + rand() * 52);
    mist.rotation.y = rand() * Math.PI;
    group.add(mist);
  }
  return group;
}

// Floating gold lanterns on the water marking the route to the next beacon.
function buildRouteLanterns() {
  const group = new THREE.Group();
  group.name = 'gold-route-lanterns';
  const orbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa63e, map: CRAFT.kertasMinyak }), 42);
  const glowPos = new Float32Array(42 * 3);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({
    size: 5.2, map: GLOW, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffb95e, sizeAttenuation: true }));
  group.add(orbs, glow);
  // Gold lifeline ribbon along the route: the strongest diagonal in the
  // cover frame, guiding the eye hero -> beacon at the dark edge.
  const ribbonMat = new THREE.MeshBasicMaterial({ color: 0xffc95e,
    transparent: true, opacity: 0.92, depthWrite: false });
  let ribbon = null;
  let bold = 1; // diorama viewpoint: route = thick gold lifeline, breaks at dark
  let points = [];
  function setRoute(waypoints) {
    points = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const [ax, az] = waypoints[i], [bx, bz] = waypoints[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.floor(len / 13));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        points.push([ax + (bx - ax) * t, az + (bz - az) * t]);
      }
    }
    points = points.slice(0, 42);
    if (ribbon) { group.remove(ribbon); ribbon.geometry.dispose(); ribbon = null; }
    if (waypoints.length > 1) {
      const curve = new THREE.CatmullRomCurve3(
        waypoints.map(([x, z]) => new THREE.Vector3(x, 1.15, z)));
      ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.34, 6), ribbonMat);
      ribbon.name = 'gold-route-ribbon';
      ribbon.visible = bold > 1;
      group.add(ribbon);
    }
    orbs.count = points.length;
    glowGeo.setDrawRange(0, points.length);
  }
  function update(time) {
    points.forEach(([x, z], i) => {
      const y = 0.85 + Math.sin(time * 1.7 + i * 1.3) * 0.16;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      const pulse = (1 + Math.sin(time * 2.6 - i * 0.85) * 0.16) * bold;
      dummy.scale.set(pulse, pulse * 1.18, pulse);
      dummy.updateMatrix();
      orbs.setMatrixAt(i, dummy.matrix);
      glowPos.set([x, y, z], i * 3);
    });
    orbs.instanceMatrix.needsUpdate = true;
    glowGeo.attributes.position.needsUpdate = true;
  }
  return { group, setRoute, update,
    setBold(on) { bold = on ? 4.6 : 1; glow.material.size = on ? 20 : 5.2;
      if (ribbon) ribbon.visible = !!on; },
    points: () => points.map(([x, z]) => new THREE.Vector3(x, 1, z)) };
}


// Festival bunting: hundreds of small dyed flags strung over the market
// canal — the colour noise of a real floating market at dusk.
function buildBunting() {
  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.55, 0, 0, 0.55, 0, 0, 0, -1.25, 0], 3));
  flagGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
  flagGeo.computeVertexNormals();
  const hues = [0xd94f3d, 0xe09a2e, 0x2e9ab0, 0x3d9a5a, 0xc23a7a, 0x6a4ac2,
                0xf2d13d, 0x2e6ee0, 0xe06a3a, 0x1abc9c, 0xf27bb5, 0x8ac23a];
  const rows = [];
  for (const z of [72, 52, 30, 6, -20, -46, -70]) rows.push([-24, z, 24, z + 4, 11.6]);
  rows.push([-66, 2, -34, 48, 10.6], [30, -40, 70, -80, 10.2], [-74, 144, -40, 182, 10.6]);
  const per = 17, total = rows.length * per;
  const flags = new THREE.InstancedMesh(flagGeo,
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: CRAFT.batik }), total);
  flags.name = 'festival-bunting-flags';
  let fi = 0;
  for (const [ax, az, bx, bz, h] of rows) {
    for (let i = 0; i < per; i++) {
      const t = i / (per - 1);
      dummy.position.set(ax + (bx - ax) * t, h - Math.sin(t * Math.PI) * 2.4, az + (bz - az) * t);
      dummy.rotation.set(0, Math.atan2(bx - ax, bz - az) + Math.PI / 2, Math.sin(fi * 1.7) * 0.18);
      dummy.scale.setScalar(0.92);
      dummy.updateMatrix();
      flags.setMatrixAt(fi, dummy.matrix);
      flags.setColorAt(fi, tmpColor.setHex(hues[fi % hues.length]));
      fi++;
    }
  }
  return flags;
}

// The antagonist: a wall of night cloud rolling in from the east. Its
// position is driven by the real sun countdown in main.js — as the timer
// falls, the front crosses the river and eats the dusk.
function buildNightFront() {
  const group = new THREE.Group();
  group.name = 'night-front-antagonist';
  const mats = [0x141c38, 0x1c2447, 0x0e1428].map((c) =>
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.88, fog: false }));
  for (let i = 0; i < 26; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mats[i % 3]);
    const along = (i / 25 - 0.5) * 560;
    puff.position.set(along * 0.48, 52 + (i % 5) * 11 + Math.sin(i * 2.3) * 6, along * -0.86);
    puff.scale.set(44 + (i % 4) * 13, 13 + (i % 3) * 5, 26);
    group.add(puff);
  }
  const rain = new THREE.Mesh(new THREE.PlaneGeometry(620, 46),
    new THREE.MeshBasicMaterial({ color: 0x101830, transparent: true, opacity: 0.34,
      side: THREE.DoubleSide, depthWrite: false, fog: false }));
  rain.position.y = 16;
  rain.name = 'night-front-rain-veil';
  group.add(rain);
  group.rotation.y = Math.atan2(0.86, 0.48);
  return group;
}

// Diegetic carved signboards: the district name on wood at its beacon pier
// and at the canal junctions, so zones announce themselves in-world.
function signTexture(text, accent) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a2f18'; ctx.fillRect(0, 0, 512, 96);
  for (let plank = 0; plank < 3; plank++) {
    ctx.fillStyle = plank % 2 ? 'rgba(255,214,150,0.07)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, plank * 32, 512, 32);
  }
  ctx.fillStyle = 'rgba(20,12,6,0.65)';
  ctx.fillRect(0, 30, 512, 3); ctx.fillRect(0, 62, 512, 3);
  // Batik kawung strips along both long edges of the carved board.
  for (const stripY of [10, 86]) {
    for (let x = 18; x < 512; x += 34) {
      ctx.save(); ctx.translate(x, stripY); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = accent; ctx.globalAlpha = 0.85;
      ctx.fillRect(-6, -6, 12, 12); ctx.restore(); ctx.globalAlpha = 1;
    }
  }
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 7; ctx.strokeRect(5, 5, 502, 86);
  ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.strokeRect(13, 13, 486, 70);
  ctx.fillStyle = '#e8c87e';
  for (const [cx, cy] of [[16, 16], [496, 16], [16, 80], [496, 80]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(text, 256, 50);
  return new THREE.CanvasTexture(c);
}

function buildSign(text, x, z, faceAngle, accent = '#ffc95e', scale = 1) {
  const group = new THREE.Group();
  const wood = standard(0x54371e);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 5.6 * scale, 7), wood);
    post.position.set(side * 3.4 * scale, 2.8 * scale, 0);
    post.castShadow = true;
    group.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(8.6 * scale, 1.6 * scale, 0.28),
    new THREE.MeshStandardMaterial({ map: signTexture(text, accent), roughness: 0.9 }));
  board.position.y = 5.2 * scale;
  board.castShadow = true;
  group.add(board);
  group.position.set(x, Math.max(bankHeight(x, z), 0.2), z);
  group.rotation.y = faceAngle;
  return group;
}

function buildDistrictSigns() {
  const group = new THREE.Group();
  group.name = 'district-signboards';
  const accents = { pasar: '#ff9a3c', garam: '#fff3d6', bakau: '#7dd9a0',
                    lonceng: '#ff5a3c', muara: '#bfe0f2' };
  for (const d of DISTRICTS) {
    const [bx, bz] = d.beacon;
    const dx = d.x - bx, dz = d.z - bz, len = Math.hypot(dx, dz) || 1;
    group.add(buildSign(d.name, bx + (dx / len) * 9, bz + (dz / len) * 9,
      Math.atan2(-dx, -dz), accents[d.id], d.id === 'pasar' ? 1.15 : 1));
  }
  // Junction signs: the shortcut is discoverable in-world, not on the route.
  // The salt-cut sign stands on piles at the mouth of the cut, facing boats
  // coming up the main canal — readable from the hero's sightline, with the
  // branch itself opening behind it to the left.
  group.add(buildSign('JALAN PINTAS GARAM', -12, 34, 0.85, '#fff3d6', 1.5));
  group.add(buildSign('HUTAN BAKAU', 16, -30, Math.PI, '#7dd9a0', 0.9));
  group.add(buildSign('JEMBATAN LONCENG', -16, 146, 0.5, '#ff5a3c', 0.9));
  return group;
}

// Zone props and living detail: fireflies over the mangrove cut, stone
// lanterns and red banners at the bell gates, channel buoys at the delta,
// market figures working the piers, birds crossing the dusk. None of it
// waits for the player.
function buildDistrictLife() {
  const group = new THREE.Group();
  group.name = 'district-life-and-props';
  const lifeRand = seededRandom(777001);
  const animated = { fireflies: null, buoys: [], figures: [], birds: null };

  // Bakau fireflies: green-gold points drifting over the roots.
  const ffCount = 130;
  const ffPos = new Float32Array(ffCount * 3);
  const ffBase = [];
  for (let i = 0; i < ffCount; i++) {
    const x = 40 + lifeRand() * 150, z = -105 + lifeRand() * 70, y = 1.2 + lifeRand() * 4.5;
    ffBase.push([x, y, z, lifeRand() * Math.PI * 2]);
    ffPos.set([x, y, z], i * 3);
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({
    size: 0.85, map: GLOW, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xb8e06e, sizeAttenuation: true }));
  fireflies.name = 'bakau-fireflies';
  group.add(fireflies);
  animated.fireflies = { geo: ffGeo, base: ffBase };

  // Lonceng stone lanterns + hanging red banners along the bell branch.
  const stone = standard(0x6b7280, 1.0);
  const bannerMat = new THREE.MeshBasicMaterial({ color: 0xb53024, side: THREE.DoubleSide });
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const x = -30 - t * 120, z = 158 + Math.sin(t * 3) * 4 + (i % 2 ? 15 : -15);
    const y = Math.max(bankHeight(x, z), 0.3);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.6, 7), stone);
    post.position.set(x, y + 1.3, z);
    const capStone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.8, 4), stone);
    capStone.position.set(x, y + 3.1, z);
    capStone.rotation.y = Math.PI / 4;
    const glowBox = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72),
      new THREE.MeshBasicMaterial({ color: 0xff8a5e }));
    glowBox.position.set(x, y + 2.55, z);
    group.add(post, capStone, glowBox);
    if (i % 2 === 0) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 4.6), bannerMat);
      banner.position.set(x + 2.2, y + 4.6, z);
      banner.rotation.y = lifeRand() * Math.PI;
      group.add(banner);
    }
  }

  // Muara channel buoys bobbing on the delta water.
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = 18 + t * 62 + (i % 2 ? 9 : -9), z = -118 - t * 74;
    const buoy = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 9),
      standard(i % 2 ? 0xb5502e : 0xe8ddc8, 0.8));
    body.position.y = 0.7;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe08a }));
    tip.position.y = 2.0;
    buoy.add(body, tip);
    buoy.position.set(x, 0, z);
    group.add(buoy);
    animated.buoys.push({ buoy, phase: lifeRand() * Math.PI * 2 });
  }

  // Garam salt sacks stacked by the pier; a beached hollow hull in bakau —
  // small environmental stories, not labels.
  const sackMat = standard(0xe8e2d2, 1.0);
  for (let i = 0; i < 14; i++) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.85, 9, 7), sackMat);
    const x = -120 + lifeRand() * 22, z = -38 - lifeRand() * 16;
    sack.position.set(x, Math.max(bankHeight(x, z), 0.4) + 0.45 + (i > 9 ? 0.85 : 0), z);
    sack.scale.set(1, 0.62, 0.8);
    sack.castShadow = true;
    group.add(sack);
  }
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.7, 11, 9, 1, true),
    standard(0x4c3a2c, 1.0));
  hull.position.set(96, 0.9, -88);
  hull.rotation.set(0.35, 0.8, Math.PI / 2 - 0.18);
  group.add(hull);

  // Market figures working the piers — the world is inhabited.
  const shirtColors = [0xc96f2e, 0x2e8b74, 0xb55a6e, 0xd9a441, 0x5a7ab0, 0x7a9a3a];
  const figureSpots = [];
  for (let z = 84; z > -64; z -= 11) {
    figureSpots.push([-(21.5 + lifeRand() * 2), z + lifeRand() * 4]);
    figureSpots.push([21.5 + lifeRand() * 2, z - 5 + lifeRand() * 4]);
  }
  figureSpots.push([-122, -42], [-116, -52], [-70, 156], [-104, 172], [64, -180]);
  figureSpots.forEach(([x, z], i) => {
    const fig = new THREE.Group();
    const y = Math.max(bankHeight(x, z), 0.35);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1.25, 8),
      standard(shirtColors[i % shirtColors.length], 0.95));
    body.position.y = 1.05;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), standard(0xc98a5e, 0.9));
    head.position.y = 1.95;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.42, 12), standard(0xd9b878, 0.95));
    hat.position.y = 2.22;
    fig.add(body, head, hat);
    // East-pier figures near the market mouth sit close to the cover
    // camera; shrink and tuck them to the bank edge so they read as pier
    // life, never as rivals to the hero kelotok.
    const nearMouth = x > 18 && z > 38;
    if (nearMouth) fig.scale.setScalar(0.72);
    const fx = nearMouth ? x + 4.5 : x, fz = nearMouth ? z - 5 : z;
    fig.position.set(fx, Math.max(bankHeight(fx, fz), 0.35), fz);
    fig.rotation.y = lifeRand() * Math.PI * 2;
    group.add(fig);
    animated.figures.push({ fig, baseY: fig.position.y, phase: lifeRand() * Math.PI * 2 });
  });

  // A bird flock crossing the dusk on its own schedule.
  const birdCount = 26;
  const birdPos = new Float32Array(birdCount * 3);
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.BufferAttribute(birdPos, 3));
  const birds = new THREE.Points(birdGeo, new THREE.PointsMaterial({
    size: 1.15, color: 0x1c2438, sizeAttenuation: true }));
  birds.name = 'dusk-bird-flock';
  group.add(birds);
  animated.birds = { geo: birdGeo, count: birdCount };

  function update(time) {
    const ff = animated.fireflies;
    ff.base.forEach(([x, y, z, ph], i) => {
      ff.geo.attributes.position.setXYZ(i,
        x + Math.sin(time * 0.7 + ph) * 2.4,
        y + Math.sin(time * 1.3 + ph * 2) * 0.7,
        z + Math.cos(time * 0.55 + ph) * 2.4);
    });
    ff.geo.attributes.position.needsUpdate = true;
    for (const { buoy, phase } of animated.buoys) {
      buoy.position.y = Math.sin(time * 1.4 + phase) * 0.22;
      buoy.rotation.z = Math.sin(time * 1.1 + phase) * 0.09;
    }
    for (const { fig, baseY, phase } of animated.figures) {
      fig.position.y = baseY + Math.abs(Math.sin(time * 2.1 + phase)) * 0.07;
      fig.rotation.y += Math.sin(time * 0.6 + phase) * 0.0009;
    }
    const birds2 = animated.birds;
    const cx = -190 + ((time * 7) % 420), cy = 58 + Math.sin(time * 0.4) * 5;
    for (let i = 0; i < birds2.count; i++) {
      const row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
      birds2.geo.attributes.position.setXYZ(i,
        cx - row * 3.4, cy + Math.sin(time * 3 + i) * 0.8, -60 + side * row * 2.6);
    }
    birds2.geo.attributes.position.needsUpdate = true;
  }
  return { group, update };
}

// The inverse hook: the world is a craft miniature on a teak table, not a
// vista to conquer. The carved frame and tabletop only read from the high
// diorama/aerial viewpoint; at water level the market stays a place.
function buildDioramaTable() {
  const group = new THREE.Group();
  group.name = 'craft-diorama-table';
  const topMat = new THREE.MeshStandardMaterial({
    color: 0x6e4a2a, map: CRAFT.jatiLong, roughness: 0.9 });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x8a5f34, map: CRAFT.jati, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a24a, roughness: 0.45, metalness: 0.55 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(760, 14, 760), topMat);
  top.position.y = -16;
  top.name = 'diorama-tabletop';
  group.add(top);
  // Carved frame beams hugging the terrain edge (580 wide) so the world's
  // boundary is visible in one frame: five districts, one miniature.
  for (const [x, z, w, d] of [[0, -298, 624, 18], [0, 298, 624, 18],
                              [-298, 0, 18, 624], [298, 0, 18, 624]]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w, 16, d), frameMat);
    beam.position.set(x, -6, z);
    group.add(beam);
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w === 18 ? 4 : w, 3, d === 18 ? 4 : d), brassMat);
    trim.position.set(x, 3.5, z);
    group.add(trim);
  }
  for (const [x, z] of [[-330, -330], [330, -330], [-330, 330], [330, 330]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(34, 90, 34), frameMat);
    leg.position.set(x, -66, z);
    group.add(leg);
  }
  // Foreground table edge: the carved teak beam + brass trim the miniature
  // sits behind, close enough to read at thumbnail size as proof of craft.
  const edge = new THREE.Mesh(new THREE.BoxGeometry(430, 13, 22), frameMat);
  edge.position.set(-10, -3, 126);
  group.add(edge);
  const edgeTrim = new THREE.Mesh(new THREE.BoxGeometry(430, 3.2, 5), brassMat);
  edgeTrim.position.set(-10, 4.6, 118);
  group.add(edgeTrim);
  for (const sx of [-218, 198]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(20, 30, 20), frameMat);
    post.position.set(sx, 4, 126);
    group.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 10), brassMat);
    knob.position.set(sx, 22, 126);
    group.add(knob);
  }
  // Five district colour zones glowing on the miniature ground, so the
  // whole world reads as five territories in one frame.
  const zoneColors = { pasar: 0xff8a2e, garam: 0xfff0c8, bakau: 0x2eff8a,
                       lonceng: 0xff3b30, muara: 0x35c8ff };
  for (const d of DISTRICTS) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(46, 36),
      new THREE.MeshBasicMaterial({ color: zoneColors[d.id], transparent: true,
        opacity: 0.26, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(d.x, 5.5, d.z);
    group.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(43, 46.5, 36),
      new THREE.MeshBasicMaterial({ color: zoneColors[d.id], transparent: true,
        opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(d.x, 5.8, d.z);
    group.add(ring);
  }
  // Night wall: ONE clean indigo silhouette with a sharp diagonal edge
  // towering over the lit half — the light/dark split reads as a single
  // picture in half a second, not as textured cloud clutter.
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-40, -10);
  wallShape.lineTo(330, -10);
  wallShape.lineTo(330, 190);
  wallShape.lineTo(120, 150);
  wallShape.lineTo(-40, 62);
  wallShape.closePath();
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(wallShape),
    new THREE.MeshBasicMaterial({ color: 0x12163a, fog: false }));
  wall.name = 'night-wall-silhouette';
  wall.position.set(0, 0, -215);
  group.add(wall);
  group.visible = false;
  return group;
}

export function buildWorld(scene) {
  const lanternSink = [];
  const plots = housePlots();
  const diorama = buildDioramaTable();
  scene.add(diorama);
  scene.add(buildTerrain());
  scene.add(buildStiltHouses(plots, lanternSink));
  scene.add(buildMarketDressing(lanternSink));
  scene.add(buildArchedBridge(lanternSink));
  scene.add(buildVegetation());
  const saltYard = buildSaltYard();
  scene.add(saltYard);
  scene.add(buildBellGates(lanternSink));
  const lighthouse = buildLighthouse();
  scene.add(lighthouse);
  scene.add(buildAtmosphere());
  scene.add(buildLanternStrings(lanternSink));
  const bunting = buildBunting();
  scene.add(bunting);
  const nightFront = buildNightFront();
  scene.add(nightFront);
  const lanterns = buildLanternField(lanternSink);
  scene.add(lanterns.group);
  const beacons = new Map();
  for (const district of DISTRICTS) {
    const dock = buildBeaconDock(district);
    scene.add(dock.group);
    beacons.set(district.id, { ...dock, district, lit: false });
  }
  const route = buildRouteLanterns();
  scene.add(route.group);
  scene.add(buildDistrictSigns());
  const life = buildDistrictLife();
  scene.add(life.group);
  let nextBeaconId = null;
  return {
    lanterns, beacons, route,
    setDiorama(on) { diorama.visible = !!on; route.setBold(!!on);
      // Background dressing steps back in the cover view so hero + Sari
      // are the two largest elements after the consequence numbers.
      bunting.material.color.setScalar(on ? 0.85 : 1); },
    setNextBeacon(id) { nextBeaconId = id; },
    houseCount: plots.length,
    lanternCount: lanterns.count,
    setBeaconLit(id, on) {
      const b = beacons.get(id);
      if (!b) return;
      b.lit = on;
      b.orbMat.color.setHex(on ? 0xff9a3c : 0x46587a);
      b.glow.material.opacity = on ? 0.72 : 0;
      lanterns.setDistrictLit(id, on);
    },
    litGlowPoints() {
      const pts = lanterns.litPoints();
      for (const b of beacons.values()) if (b.lit) pts.push(b.point);
      pts.push(lighthouse.userData.lampPoint, ...route.points());
      return pts;
    },
    update(time, night = 0) {
      // Front starts 430m east, crosses overhead as the sun timer dies.
      const dist = 460 - night * 230;
      nightFront.position.set(dist * 0.86, 0, dist * 0.48);
      nightFront.visible = night > 0.04;
      lighthouse.userData.beam.rotation.y = time * 0.22;
      saltYard.userData.wheel.rotation.z = time * 0.35;
      route.update(time);
      life.update(time);
      for (const b of beacons.values()) {
        const target = b.district.id === nextBeaconId && !b.lit
          ? 0.42 + Math.sin(time * 1.4) * 0.07 : 0;
        const u = b.pillar.material.uniforms;
        u.uOpacity.value += (target - u.uOpacity.value) * 0.12;
        u.uTime.value = time;
        b.mistMat.opacity = u.uOpacity.value * 0.38;
      }
    },
  };
}

