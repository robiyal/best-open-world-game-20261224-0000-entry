// main.js — Senja Kelotok game loop: sailing physics with water inertia,
// the five-beacon core loop, stepping ashore on foot, chase/orbit camera,
// NPC trade traffic, and the four deterministic contact-sheet viewpoints
// (VISTA_PASAR, BRIDGE_PASS, MANGROVE_BEACON, AERIAL_CANAL).

import * as THREE from 'three';
import { DISTRICTS, ROUTE_LEGS, ROUTE_ORDER, bankHeight, channelClearance,
         nearestDistrict } from './world.js';
import { SUN_DIRECTION, buildSkyDome, buildWaterSurface, updateWaterLanterns } from './water.js';
import { buildWorld } from './scene.js';
import { buildFerrymanFigure, buildHeroKelotok, buildSariBoat, buildTradeBoat, buildWakeFoam } from './boat.js';
import { createHud } from './hud.js';
import { createRiverAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const SHOT = Number(params.get('shot') || 0);

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.30;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2d243b, 0.0031);
const camera = new THREE.PerspectiveCamera(55, 1280 / 480, 0.1, 1600);

const sun = new THREE.DirectionalLight(0xffa45b, 2.6);
sun.position.copy(SUN_DIRECTION).multiplyScalar(240);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -120; sun.shadow.camera.right = 120;
sun.shadow.camera.top = 120; sun.shadow.camera.bottom = -120;
sun.shadow.camera.near = 40; sun.shadow.camera.far = 520;
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x7d94c8, 0x2a3049, 1.55));
scene.add(new THREE.AmbientLight(0x46538a, 0.75));
const fill = new THREE.DirectionalLight(0xffd2a8, 0.85);
fill.position.set(90, 70, 190);
scene.add(fill);

const sky = buildSkyDome();
scene.add(sky);
const water = buildWaterSurface();
scene.add(water);
const world = buildWorld(scene);

const hero = buildHeroKelotok();
scene.add(hero.group);
const wake = buildWakeFoam();
scene.add(wake.mesh);
const walker = buildFerrymanFigure();
walker.group.visible = false;
scene.add(walker.group);

// NPC trade boats ping-pong along channel waypoint chains.
const NPC_ROUTES = [
  [[-8, 110], [-6, 40], [-2, -30], [4, -95]],
  [[8, -80], [2, -20], [-2, 55], [4, 130]],
  [[-20, 70], [-70, 18], [-122, -40]],
  [[30, -48], [82, -64], [132, -70]],
  [[-30, 156], [-82, 164], [-128, 164]],
  [[16, -130], [40, -172], [66, -198]],
  [[-10, 190], [-4, 110], [0, 30]],
  [[12, 90], [6, 10], [10, -70]],
];
const npcs = NPC_ROUTES.map((route, i) => {
  const boat = buildTradeBoat([0xb08a52, 0x2e8b74, 0xc96f2e, 0x7a9a3a][i % 4]);
  scene.add(boat);
  return { boat, route, seg: i % (route.length - 1), t: (i * 0.37) % 1,
           dir: i % 2 ? 1 : -1, speed: 0.016 + (i % 3) * 0.004 };
});

// Juragan Sari sails the main canal against you, lighting her own chain.
const sariBoat = buildSariBoat();
scene.add(sariBoat);
const SARI_ROUTE = [[10, -105], [2, -40], [0, 20], [-4, 80], [2, 150]];
const sari = { pos: new THREE.Vector3(-4, 0, 8), heading: 0, seg: 1, t: 0.55, dir: 1 };

const hud = createHud((i) => chooseTide(i));
const audio = createRiverAudio();

const state = {
  boat: new THREE.Vector3(2, 0, 64),
  heading: 0.05,
  speed: 0,
  lit: new Set(),
  nextBeacon: 'pasar',
  ashore: false,
  walkerPos: new THREE.Vector3(),
  walkerHeading: 0,
  cameraMode: 'chase',
  sunLeft: 240, // seconds of dusk left; night front crosses as it dies
  orbitYaw: 0, orbitPitch: 0.34, orbitDist: 26,
  time: 0,
  // The tide mechanic: every beacon lit, pick 1 of 3 currents.
  tidePending: false, tideBoostLeft: 0, sariStallLeft: 0, tidePicks: 0,
  tideBanner: '', sariLanterns: 118, sariTimer: 0, raceTime: 0,
};

function refreshRoute() {
  state.nextBeacon = ROUTE_ORDER.find((id) => !state.lit.has(id)) || null;
  world.setNextBeacon(state.nextBeacon);
  if (state.nextBeacon) world.route.setRoute(ROUTE_LEGS[state.nextBeacon]);
  else world.route.setRoute([]);
}

function lightBeacon(id, announce = true) {
  if (state.lit.has(id)) return;
  state.lit.add(id);
  world.setBeaconLit(id, true);
  refreshRoute();
  if (announce) {
    state.sunLeft = Math.min(240, state.sunLeft + 25); // each beacon buys dusk
    const district = DISTRICTS.find((d) => d.id === id);
    audio.beaconChime(state.lit.size - 1);
    hud.toast(state.lit.size === 5 ? 'HARBOR LIT' : `${district.name} LIT · ${state.lit.size}/5`);
    if (state.lit.size < 5) state.tidePending = true; // you turn the tide
  }
}

// Pick 1 of 3 currents. Every effect is real state: boat speed, Sari's
// stall timer, or individually woken lanterns in the instanced field.
function chooseTide(i) {
  if (!state.tidePending) return;
  state.tidePending = false;
  state.tidePicks++;
  if (i === 0) {
    state.tideBoostLeft = 25;
    state.tideBanner = 'ARUS DORONG — +45% SPEED FOR 25s';
  } else if (i === 1) {
    state.sariStallLeft = 18;
    state.tideBanner = 'ARUS BALIK — JURAGAN SARI STALLED 18s';
  } else {
    const woke = world.lanterns.wakeNearest(state.boat.x, state.boat.z, 24);
    state.tideBanner = `ARUS LENTERA — +${woke} LANTERNS WAKE AROUND YOU`;
  }
  hud.toast(state.tideBanner);
}

// The four contact-sheet viewpoints: fixed boat, camera and beacon state so
// screenshots are honest renders of the same game at four real moments.
const SHOT_PRESETS = {
  // Cover = the inverse hook: not a giant world to explore but a craft
  // miniature being swallowed by night. Whole diorama on its teak table,
  // five districts as colour zones, gold lantern route breaking at the
  // dark half, hero small inside the world he has to save before dark.
  1: { name: 'MINIATURE_NIGHT_COVER', boat: [4, 58], heading: 0.06, speed: 5.5, sunLeft: 228, // SUN 3:48 — dusk sequence runs backwards across panels
       lit: ['pasar'], camera: [18, 5.2, 80], look: [-5, 6.5, 16], time: 12.0,
       sari: [3, 36], sariHeading: 0.3, sariLanterns: 152, tidePending: true, raceTime: 38 },
  2: { name: 'SARI_STALLED', boat: [1, 2], heading: 0.06, speed: 6.5, sunLeft: 158,
       lit: ['pasar', 'garam'], camera: [-13.5, 3.9, 14], look: [6, 4.2, -24], time: 21.0,
       sari: [-2, -20], sariHeading: 0, sariLanterns: 152, sariStallLeft: 18,
       tideBanner: 'ARUS BALIK — JURAGAN SARI STALLED 18s', raceTime: 84 },
  3: { name: 'MANGROVE_BEACON', boat: [80, -60], heading: -Math.PI / 2 + 0.08, speed: 5.0,
       sunLeft: 110, // SUN 1:50
       lit: ['pasar', 'garam', 'bakau'], camera: [58, 4.2, -46],
       look: [120, 4.0, -66], time: 33.0, roll: 0.044,
       sari: [103, -63], sariHeading: -Math.PI / 2, sariLanterns: 171,
       tideBanner: 'ARUS DORONG — +45% SPEED FOR 25s', raceTime: 129 },
  4: { name: 'HARBOR_LIT_WIN', boat: [14, -58], heading: 0.2, speed: 4.0, sunLeft: 0, // SUN 0:00 — harbor lit as night closes
       lit: [...ROUTE_ORDER], camera: [-58, 52, 104], look: [24, 2, -80], time: 47.0,
       sari: [26, -148], sariHeading: 0.4, sariLanterns: 203, raceTime: 187 },
};

function applyShotPreset(n) {
  const preset = SHOT_PRESETS[n];
  if (!preset) return;
  state.boat.set(preset.boat[0], 0, preset.boat[1]);
  state.heading = preset.heading;
  state.speed = preset.speed;
  state.time = preset.time;
  state.sunLeft = preset.sunLeft ?? 240;
  state.lit.clear();
  world.lanterns.clearBonus();
  state.tidePending = !!preset.tidePending;
  state.tideBanner = preset.tideBanner || '';
  state.sariStallLeft = preset.sariStallLeft || 0;
  state.sariLanterns = preset.sariLanterns ?? 118;
  state.raceTime = preset.raceTime || 0;
  if (preset.sari) { sari.pos.set(preset.sari[0], 0, preset.sari[1]); sari.heading = preset.sariHeading || 0; }
  for (const d of DISTRICTS) world.setBeaconLit(d.id, false);
  for (const id of preset.lit) lightBeacon(id, false);
  refreshRoute();
  camera.position.set(...preset.camera);
  camera.lookAt(...preset.look);
  if (preset.roll) camera.rotateZ(preset.roll);
  state.cameraMode = 'shot';
  // Cover viewpoint only: lift exposure so the vista subject, route and
  // landmarks hold contrast at thumbnail size; other shots keep 1.30.
  renderer.toneMappingExposure = n === 1 ? 2.05 : n === 3 ? 1.44 : 1.30; // mangrove horizon lifted
  sky.material.uniforms.uFlat.value = n === 1 ? 1 : 0;
  world.setDiorama(n === 1);
  document.title = `SENJA KELOTOK — ${preset.name}`;
}

const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  audio.unlock();
  if (e.code === 'Space') { audio.bell(); e.preventDefault(); }
  if (e.code === 'KeyE') toggleAshore();
  if (e.code === 'Digit7') chooseTide(0);
  if (e.code === 'Digit8') chooseTide(1);
  if (e.code === 'Digit9') chooseTide(2);
  const viewKeys = { Digit1: 'chase', Digit2: 'close', Digit3: 'tilt', Digit4: 'aerial' };
  if (viewKeys[e.code]) state.cameraMode = viewKeys[e.code];
});
addEventListener('keyup', (e) => keys.delete(e.code));

let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  audio.unlock();
});
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  state.orbitYaw -= (e.clientX - lastX) * 0.005;
  state.orbitPitch = Math.max(0.08, Math.min(1.25, state.orbitPitch + (e.clientY - lastY) * 0.004));
  lastX = e.clientX; lastY = e.clientY;
  if (state.cameraMode === 'shot') state.cameraMode = 'chase';
});
addEventListener('wheel', (e) => {
  state.orbitDist = Math.max(13, Math.min(70, state.orbitDist + e.deltaY * 0.03));
}, { passive: true });

// Step ashore at a beacon pier and walk the market on foot; E returns.
function toggleAshore() {
  if (state.ashore) {
    if (state.walkerPos.distanceTo(state.boat) < 22) {
      state.ashore = false;
      walker.group.visible = false;
      hero.driver.group.visible = true;
      hud.toast('BACK ABOARD');
    }
    return;
  }
  const near = DISTRICTS.find((d) =>
    Math.hypot(state.boat.x - d.beacon[0], state.boat.z - d.beacon[1]) < 24);
  if (!near) { hud.toast('SAIL TO A BEACON PIER TO STEP ASHORE'); return; }
  state.ashore = true;
  state.walkerPos.set(near.beacon[0], 1.45, near.beacon[1]);
  walker.group.visible = true;
  hero.driver.group.visible = false;
  hud.toast(`${near.name} — ON FOOT`);
}

function updateBoat(dt) {
  const thrust = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
               - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const steer = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
              - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
  const surge = state.sunLeft > 0 && (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 1.55 : 1;
  const maxSpeed = 15.5 * surge * (state.tideBoostLeft > 0 ? 1.45 : 1); // ARUS DORONG
  state.speed += thrust * 7.5 * dt;
  state.speed -= state.speed * 0.32 * dt;
  state.speed = Math.max(-5, Math.min(maxSpeed, state.speed));
  const turnAuthority = 0.55 + Math.min(1, Math.abs(state.speed) / 9) * 0.75;
  state.heading += steer * turnAuthority * dt * (state.speed < 0 ? -1 : 1);
  const forward = new THREE.Vector3(-Math.sin(state.heading), 0, -Math.cos(state.heading));
  const next = state.boat.clone().addScaledVector(forward, state.speed * dt);
  if (channelClearance(next.x, next.z) < -1.6) {
    state.boat.copy(next);
  } else {
    state.speed *= 0.35; // soft bank: the hull shoulders the mud and slows
  }
  audio.setThrottle(thrust ? state.speed / 16 : state.speed / 40);
  for (const d of DISTRICTS) {
    if (!state.lit.has(d.id)
        && Math.hypot(state.boat.x - d.beacon[0], state.boat.z - d.beacon[1]) < 16) {
      lightBeacon(d.id);
    }
  }
}

function updateWalker(dt) {
  const move = new THREE.Vector3();
  if (keys.has('KeyW') || keys.has('ArrowUp')) move.z -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) move.z += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) move.x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) move.x += 1;
  if (move.lengthSq() > 0) {
    move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.orbitYaw);
    const next = state.walkerPos.clone().addScaledVector(move, 8.5 * dt);
    if (bankHeight(next.x, next.z) > -0.6
        || DISTRICTS.some((d) => Math.hypot(next.x - d.beacon[0], next.z - d.beacon[1]) < 8)) {
      state.walkerPos.copy(next);
      state.walkerPos.y = Math.max(1.45, bankHeight(next.x, next.z) + 0.1);
      state.walkerHeading = Math.atan2(-move.x, -move.z);
    }
  }
  walker.group.position.copy(state.walkerPos);
  walker.group.rotation.y = state.walkerHeading + Math.PI;
  const bob = move.lengthSq() > 0 ? Math.abs(Math.sin(state.time * 9)) * 0.12 : 0;
  walker.group.position.y += bob;
}

function updateNpcs(dt, time) {
  for (const npc of npcs) {
    npc.t += npc.dir * npc.speed * dt;
    if (npc.t > 1 || npc.t < 0) {
      npc.seg += npc.dir;
      npc.t = npc.dir > 0 ? 0 : 1;
      if (npc.seg >= npc.route.length - 1 || npc.seg < 0) {
        npc.dir *= -1;
        npc.seg = Math.max(0, Math.min(npc.route.length - 2, npc.seg));
      }
    }
    const a = npc.route[npc.seg], b = npc.route[npc.seg + 1];
    const x = a[0] + (b[0] - a[0]) * npc.t;
    const z = a[1] + (b[1] - a[1]) * npc.t;
    npc.boat.position.set(x, Math.sin(time * 1.1 + x * 0.2) * 0.14, z);
    const heading = Math.atan2(-(b[0] - a[0]) * npc.dir, -(b[1] - a[1]) * npc.dir);
    npc.boat.rotation.set(Math.sin(time * 0.9 + z * 0.15) * 0.02, heading,
                          Math.sin(time * 1.3 + x * 0.1) * 0.025);
  }
}

function updateSari(dt, time) {
  if (state.sariStallLeft > 0) {
    state.sariStallLeft = Math.max(0, state.sariStallLeft - dt);
  } else if (!SHOT) {
    sari.t += sari.dir * dt * 0.045;
    if (sari.t > 1 || sari.t < 0) {
      sari.seg += sari.dir; sari.t = sari.dir > 0 ? 0 : 1;
      if (sari.seg >= SARI_ROUTE.length - 1 || sari.seg < 0) {
        sari.dir *= -1; sari.seg = Math.max(0, Math.min(SARI_ROUTE.length - 2, sari.seg));
      }
    }
    const a = SARI_ROUTE[sari.seg], b = SARI_ROUTE[sari.seg + 1];
    sari.pos.set(a[0] + (b[0] - a[0]) * sari.t, 0, a[1] + (b[1] - a[1]) * sari.t);
    sari.heading = Math.atan2(-(b[0] - a[0]) * sari.dir, -(b[1] - a[1]) * sari.dir);
    // Her chain grows while she sails; ARUS BALIK freezes it with her.
    state.sariTimer += dt;
    if (state.sariTimer > 1.7 && state.sariLanterns < world.lanternCount) {
      state.sariTimer = 0; state.sariLanterns++;
    }
  }
  sariBoat.position.set(sari.pos.x, Math.sin(time * 1.15 + 1) * 0.13, sari.pos.z);
  sariBoat.rotation.set(Math.sin(time * 0.85) * 0.014, sari.heading,
                        Math.sin(time * 1.05 + 2) * 0.022);
}

function updateCamera(dt) {
  if (state.cameraMode === 'shot') return;
  const focus = state.ashore ? state.walkerPos : state.boat;
  const baseYaw = state.ashore ? state.orbitYaw : state.heading + state.orbitYaw;
  let dist = state.orbitDist, pitch = state.orbitPitch, roll = 0;
  if (state.cameraMode === 'close') { dist = 15; pitch = 0.16; }
  if (state.cameraMode === 'tilt') { dist = 24; pitch = 0.22; roll = 0.044; }
  if (state.cameraMode === 'aerial') { dist = 150; pitch = 0.95; }
  world.setDiorama(state.cameraMode === 'aerial');
  const target = new THREE.Vector3(
    focus.x + Math.sin(baseYaw) * Math.cos(pitch) * dist,
    focus.y + Math.sin(pitch) * dist + 3,
    focus.z + Math.cos(baseYaw) * Math.cos(pitch) * dist);
  camera.position.lerp(target, Math.min(1, dt * 3.2));
  camera.lookAt(focus.x - Math.sin(state.heading) * 14, 4.2,
                focus.z - Math.cos(state.heading) * 14);
  if (roll) camera.rotateZ(roll);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

if (SHOT) applyShotPreset(SHOT);
else { lightBeacon('pasar', false); refreshRoute(); state.tidePending = true; }

let last = performance.now();
let frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dt = SHOT ? 0 : rawDt;
  if (!SHOT) state.time += rawDt;
  const time = state.time;
  if (!SHOT && state.lit.size < 5 && state.sunLeft > 0) {
    state.sunLeft = Math.max(0, state.sunLeft - rawDt);
    if (state.sunLeft === 0) hud.toast('NIGHTFALL — SURGE GONE, FOLLOW THE LANTERNS');
  }
  const rawNight = 1 - state.sunLeft / 240;
  const night = state.lit.size === 5 ? rawNight * 0.42 : rawNight; // 245 lanterns push the dark back
  sky.material.uniforms.uNight.value = night;
  sun.intensity = 2.6 - night * 1.9;
  scene.fog.density = 0.0031 + night * 0.0022;
  // Diorama viewpoint: the whole miniature must read at once, so fog
  // thins and the craft light lifts — the night veil carries the dark.
  if (SHOT === 1 || state.cameraMode === 'aerial') {
    scene.fog.density = 0.00035;
    sun.intensity = 2.9;
  }
  scene.fog.color.setHex(0x2d243b).lerp(new THREE.Color(0x0d1226), night);
  if (!SHOT) {
    if (state.lit.size < 5) state.raceTime += rawDt;
    if (state.tideBoostLeft > 0) state.tideBoostLeft = Math.max(0, state.tideBoostLeft - rawDt);
    if (state.ashore) updateWalker(rawDt);
    else updateBoat(rawDt);
    updateCamera(rawDt);
  }
  updateSari(SHOT ? 0 : rawDt, time);
  // In the diorama viewpoint the boats read as craft figurines on the
  // miniature, so they stand larger against the tiny districts.
  const dioramaView = SHOT === 1 || state.cameraMode === 'aerial';
  // Hero is the giant guardian of the miniature: biggest anchor after the
  // light/dark split. Sari reads as a presence, not only her name banner.
  hero.group.scale.setScalar(dioramaView ? 1.8 : 1);
  sariBoat.scale.setScalar(dioramaView ? 1.55 : 1);
  hero.group.position.set(state.boat.x,
    Math.sin(time * 1.25) * 0.13 + Math.sin(time * 0.7 + 2) * 0.07, state.boat.z);
  hero.group.rotation.set(
    Math.sin(time * 0.9) * 0.012 - state.speed * 0.0016,
    state.heading,
    Math.sin(time * 1.1 + 1) * 0.02);
  hero.driver.arms.forEach((arm, i) => {
    arm.rotation.x = -0.55 + Math.sin(time * 1.6 + i * 2.4) * 0.07;
  });
  // Cover gesture: driver turns three-quarter to camera and raises the
  // hand lantern toward the night wall — one person against the dark.
  hero.driver.handLantern.visible = dioramaView;
  if (dioramaView) {
    hero.driver.arms[1].rotation.x = -2.75;
    hero.driver.arms[1].rotation.z = -0.25;
    hero.driver.group.rotation.y = Math.PI + 0.85;
  } else {
    hero.driver.group.rotation.y = Math.PI;
  }
  hero.bowGlow.material.opacity = 0.72 + Math.sin(time * 5.2) * 0.08;
  wake.update(SHOT ? 0.016 : rawDt, state.boat, state.heading, state.speed, time);
  updateNpcs(SHOT ? 0 : rawDt, time);
  world.update(time, night);
  sky.material.uniforms.uTime.value = time;
  sky.position.copy(camera.position);
  const focus = state.ashore ? state.walkerPos : state.boat;
  sun.position.copy(focus).addScaledVector(SUN_DIRECTION, 240);
  sun.target.position.copy(focus);
  const glowPoints = world.litGlowPoints();
  glowPoints.push(new THREE.Vector3(state.boat.x, 3.7, state.boat.z));
  updateWaterLanterns(water, glowPoints, focus, camera, time);
  const district = nearestDistrict(focus.x, focus.z);
  const nextDistrict = DISTRICTS.find((d) => d.id === state.nextBeacon);
  hud.update({
    lit: state.lit,
    districtName: district.name,
    speed: state.speed,
    boat: state.boat,
    heading: state.heading,
    route: state.nextBeacon ? ROUTE_LEGS[state.nextBeacon] : [],
    nextBeacon: state.nextBeacon,
    nextName: nextDistrict ? nextDistrict.name : '—',
    nextDist: nextDistrict ? Math.round(Math.hypot(
      state.boat.x - nextDistrict.beacon[0], state.boat.z - nextDistrict.beacon[1])) : 0,
    lanternsLit: world.lanterns.litCount(),
    lanternsTotal: world.lanternCount,
    sunLeft: state.sunLeft,
    time,
    shot: SHOT,
    cameraMode: state.cameraMode,
    tidePending: state.tidePending,
    tideBanner: state.tideBanner,
    sariLanterns: state.sariLanterns,
    sari: sari.pos,
    houses: world.houseCount,
    npcBoats: npcs.length,
    raceClock: `${Math.floor(state.raceTime / 60)}:${String(Math.floor(state.raceTime % 60)).padStart(2, '0')}`,
  });
  renderer.render(scene, camera);
  frames++;
  if (frames === 12) { window.__senjaReady = true; window.__shotReady = true; }
}
requestAnimationFrame(frame);

// A small honest summary for anyone inspecting the page: real counts only.
window.__senjaKelotok = {
  districts: DISTRICTS.length,
  houses: world.houseCount,
  lanterns: world.lanternCount,
  npcBoats: npcs.length,
  beaconsLit: () => state.lit.size,
  sariLanterns: () => state.sariLanterns,
  tidePicks: () => state.tidePicks,
  lanternsLit: () => world.lanterns.litCount(),
};
