// boat.js — the hero kelotok with its caping-hat driver and bow lantern,
// the walkable ferryman figure for stepping ashore, and the NPC trade boats
// that drift the canals so the market never sits still.

import * as THREE from 'three';
import { glowTexture } from './scene.js';
import { craftTextures } from './craft.js';

const CRAFT = typeof document !== 'undefined' ? craftTextures() : null;

function standard(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}

// A long river hull from a lathe profile, squashed flat and pointed at
// both ends the way a kelotok is, with a terracotta gunwale stripe.
function hullGeometry(length, beam) {
  const profile = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = Math.sin(Math.PI * Math.pow(t, 0.82)) * 0.5 + 0.02;
    profile.push(new THREE.Vector2(Math.max(r, 0.02), (t - 0.5) * length));
  }
  const geo = new THREE.LatheGeometry(profile, 14);
  geo.rotateX(Math.PI / 2);
  geo.scale(beam, 1.55, 1);
  return geo;
}

function wovenCanopy(width, length) {
  const geo = new THREE.CylinderGeometry(width * 0.72, width * 0.72, length, 12, 1, true, 0, Math.PI);
  geo.rotateZ(Math.PI / 2);
  geo.rotateY(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd8b47e, map: CRAFT.anyaman, roughness: 0.95, side: THREE.DoubleSide });
  const canopy = new THREE.Mesh(geo, mat);
  canopy.scale.y = 0.62;
  return canopy;
}

// The ferryman: wide caping hat, indigo shirt, sash, arms to the tiller.
// One figure rides the boat; a twin walks the piers when you step ashore.
export function buildFerrymanFigure() {
  const figure = new THREE.Group();
  figure.name = 'caping-ferryman';
  const skin = standard(0x9a6a44, 0.8);
  const shirt = standard(0x146b7a, 0.92);
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.38, 0.95, 8), standard(0x4a3428));
  legs.position.y = 0.48;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.95, 9), shirt);
  torso.position.y = 1.38;
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.11, 7, 14),
    new THREE.MeshStandardMaterial({ color: 0xe0a37e, map: CRAFT.batik, roughness: 0.92 }));
  sash.position.y = 1.12;
  sash.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), skin);
  head.position.y = 2.12;
  const caping = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.52, 18),
    new THREE.MeshStandardMaterial({ color: 0xf2dcA6, map: CRAFT.anyamanFine, roughness: 0.95 }));
  caping.position.y = 2.44;
  caping.castShadow = true;
  const capingRim = new THREE.Mesh(new THREE.TorusGeometry(1.40, 0.06, 6, 24), standard(0xc2492e));
  capingRim.position.y = 2.22;
  capingRim.rotation.x = Math.PI / 2;
  figure.add(legs, torso, sash, head, caping, capingRim);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.40, 1.72, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.85, 7), shirt);
    upper.position.y = -0.42;
    arm.add(upper);
    arm.rotation.z = side * 0.35;
    arm.rotation.x = -0.55;
    figure.add(arm);
    arms.push(arm);
  }
  // Hand lantern: raised toward the night wall in the cover viewpoint —
  // one ferryman holding light against the dark, our signature gesture.
  const handLantern = new THREE.Group();
  const handOrb = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 9),
    new THREE.MeshBasicMaterial({ color: 0xffd98f, map: CRAFT.kertasMinyak }));
  handOrb.scale.y = 1.18;
  const handGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0.95 }));
  handGlow.scale.setScalar(3.4);
  handLantern.add(handOrb, handGlow);
  handLantern.position.set(0, -1.02, 0);
  handLantern.visible = false;
  arms[1].add(handLantern);
  figure.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: figure, arms, caping, handLantern };
}

export function buildHeroKelotok() {
  const boat = new THREE.Group();
  boat.name = 'hero-kelotok';
  boat.scale.setScalar(1.28); // hero is the poster subject, largest in frame
  const hull = new THREE.Mesh(hullGeometry(11.5, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x8a5f36, map: CRAFT.jatiLong, roughness: 0.85 }));
  hull.position.y = 0.55;
  hull.castShadow = true;
  boat.add(hull);
  const stripe = new THREE.Mesh(hullGeometry(11.7, 2.56), standard(0xb5502e, 0.85));
  stripe.position.y = 1.02;
  stripe.scale.y = 0.34;
  boat.add(stripe);
  const tealStripe = new THREE.Mesh(hullGeometry(11.7, 2.58), standard(0x177e89, 0.8));
  tealStripe.position.y = 0.72;
  tealStripe.scale.y = 0.22;
  boat.add(tealStripe);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 8.6),
    new THREE.MeshStandardMaterial({ color: 0xc49a62, map: CRAFT.jatiLong, roughness: 0.9 }));
  deck.position.y = 1.18;
  deck.receiveShadow = true;
  boat.add(deck);
  const canopy = wovenCanopy(3.4, 4.3);
  canopy.position.set(0, 2.05, 0.1);
  canopy.castShadow = true;
  boat.add(canopy);
  for (const [x, z] of [[-1.45, -1.6], [1.45, -1.6], [-1.45, 3.0], [1.45, 3.0]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.9, 6), standard(0x5a3d24));
    post.position.set(x, 2.0, z);
    boat.add(post);
  }
  const driver = buildFerrymanFigure();
  driver.group.scale.setScalar(1.34);
  driver.group.position.set(0, 1.28, 3.85);
  driver.group.rotation.y = Math.PI;
  boat.add(driver.group);
  const tiller = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), standard(0x3c2817));
  tiller.position.set(0.3, 1.9, 4.9);
  tiller.rotation.x = 1.05;
  boat.add(tiller);
  const crateColors = [0xc96f2e, 0x2e8b74, 0xd9a441];
  crateColors.forEach((color, i) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05),
      new THREE.MeshStandardMaterial({ color, map: CRAFT.jati, roughness: 0.92 }));
    crate.position.set(i % 2 ? 0.72 : -0.72, 1.82, -1.9 - Math.floor(i / 2) * 1.2);
    crate.rotation.y = i * 0.4;
    crate.castShadow = true;
    boat.add(crate);
  });
  const sacks = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), standard(0xcbb894, 1));
  sacks.position.set(0.4, 1.7, -3.6);
  sacks.scale.set(1, 0.78, 1.25);
  boat.add(sacks);
  // The bow lantern: gold orb, glow sprite and the boat's own warm light.
  const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.5, 6), standard(0x3c2817));
  lanternPost.position.set(0, 2.3, -5.15);
  boat.add(lanternPost);
  const bowOrb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 11),
    new THREE.MeshBasicMaterial({ color: 0xffcf7a, map: CRAFT.kertasMinyak }));
  bowOrb.position.set(0, 3.75, -5.15);
  bowOrb.scale.y = 1.18;
  boat.add(bowOrb);
  const bowGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0.95 }));
  bowGlow.scale.setScalar(7.0);
  bowGlow.position.copy(bowOrb.position);
  boat.add(bowGlow);
  const bowLight = new THREE.PointLight(0xffa95e, 60, 34, 1.9);
  bowLight.position.copy(bowOrb.position);
  boat.add(bowLight);
  const sternOrb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9),
    new THREE.MeshBasicMaterial({ color: 0xffb95e }));
  sternOrb.position.set(0, 3.35, 4.6);
  boat.add(sternOrb);
  return { group: boat, driver, bowOrb, bowGlow, bowLight };
}

// Simpler trade boats: hull, canopy, crates, a seated figure, one lantern.
export function buildTradeBoat(tint) {
  const boat = new THREE.Group();
  boat.name = 'npc-trade-boat';
  const hull = new THREE.Mesh(hullGeometry(8.6, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x96693c, map: CRAFT.jatiLong, roughness: 0.88 }));
  hull.position.y = 0.5;
  hull.castShadow = true;
  boat.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 6.4), standard(0x7d5836));
  deck.position.y = 1.05;
  boat.add(deck);
  const canopy = wovenCanopy(2.8, 3.8);
  canopy.position.set(0, 1.85, 0.4);
  canopy.material = canopy.material.clone();
  canopy.material.color.setHex(tint);
  boat.add(canopy);
  const figure = buildFerrymanFigure();
  figure.group.scale.setScalar(0.92);
  figure.group.position.set(0, 1.12, 2.7);
  figure.group.rotation.y = Math.PI;
  boat.add(figure.group);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 9),
    new THREE.MeshBasicMaterial({ color: 0xffc06a }));
  orb.position.set(0, 2.9, -3.9);
  boat.add(orb);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0.8 }));
  glow.scale.setScalar(4.6);
  glow.position.copy(orb.position);
  boat.add(glow);
  return boat;
}

// Juragan Sari: the rival merchant queen. Magenta hull and canopy, a tall
// name banner and three pink lanterns so she reads as the antagonist from
// any thumbnail. She races her own lantern chain against yours.
export function buildSariBoat() {
  const boat = new THREE.Group();
  boat.name = 'juragan-sari-rival';
  boat.scale.setScalar(1.22);
  const hull = new THREE.Mesh(hullGeometry(11.0, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xa83a68, map: CRAFT.jatiLong, roughness: 0.82 }));
  hull.position.y = 0.55; hull.castShadow = true; boat.add(hull);
  const stripe = new THREE.Mesh(hullGeometry(11.2, 2.66), standard(0xff2e88, 0.75));
  stripe.position.y = 1.0; stripe.scale.y = 0.36; boat.add(stripe);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 8.2), standard(0x5c2a3a));
  deck.position.y = 1.16; boat.add(deck);
  const canopy = wovenCanopy(3.5, 4.4);
  canopy.material = canopy.material.clone();
  canopy.material.color.setHex(0xd81b74);
  canopy.position.set(0, 2.05, 0.2); canopy.castShadow = true; boat.add(canopy);
  const figure = buildFerrymanFigure();
  figure.group.scale.setScalar(1.3);
  figure.group.position.set(0, 1.26, 3.7);
  figure.group.rotation.y = Math.PI;
  boat.add(figure.group);
  for (const [x, z, y] of [[0, -5.0, 3.9], [-1.3, -2.2, 3.3], [1.3, -2.2, 3.3]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.4, 6), standard(0x3c2817));
    post.position.set(x, y - 1.2, z); boat.add(post);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 11),
      new THREE.MeshBasicMaterial({ color: 0xff5fa8, map: CRAFT.kertasMinyak }));
    orb.position.set(x, y, z); orb.scale.y = 1.18; boat.add(orb);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.85, color: 0xff5fa8 }));
    glow.scale.setScalar(5.6); glow.position.copy(orb.position); boat.add(glow);
  }
  // Name banner: a canvas nameplate that always faces the camera.
  const cnv = document.createElement('canvas'); cnv.width = 512; cnv.height = 96;
  const g = cnv.getContext('2d');
  g.fillStyle = 'rgba(74,20,44,0.95)';
  g.beginPath(); g.roundRect(6, 10, 500, 76, 30); g.fill();
  for (let plank = 0; plank < 3; plank++) {
    g.fillStyle = plank % 2 ? 'rgba(255,190,215,0.08)' : 'rgba(0,0,0,0.14)';
    g.fillRect(14, 14 + plank * 24, 484, 24);
  }
  for (const stripY of [20, 76]) {
    for (let x = 34; x < 512; x += 36) {
      g.save(); g.translate(x, stripY); g.rotate(Math.PI / 4);
      g.fillStyle = '#ffb3d4'; g.globalAlpha = 0.8;
      g.fillRect(-5, -5, 10, 10); g.restore(); g.globalAlpha = 1;
    }
  }
  g.strokeStyle = '#c9a24a'; g.lineWidth = 6;
  g.beginPath(); g.roundRect(8, 12, 496, 72, 28); g.stroke();
  g.strokeStyle = '#ffb3d4'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(16, 19, 480, 58, 22); g.stroke();
  g.font = 'bold 52px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffe3f0'; g.fillText('JURAGAN SARI', 256, 50);
  const plate = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(cnv), transparent: true, depthWrite: false }));
  plate.scale.set(11.5, 2.16, 1); plate.position.set(0, 6.4, 0);
  boat.add(plate);
  return boat;
}

// Wake foam: a ring buffer of fading flat discs trailing the stern.
export function buildWakeFoam(count = 90) {
  const geo = new THREE.CircleGeometry(1, 12);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xcfe0ee, transparent: true, opacity: 0.4, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'wake-foam';
  mesh.frustumCulled = false;
  const puffs = Array.from({ length: count }, () => ({ x: 0, z: 0, age: 99, size: 1 }));
  let cursor = 0, emitTimer = 0;
  const dummy = new THREE.Object3D();
  return {
    mesh,
    update(dt, boatPos, heading, speed, time) {
      emitTimer -= dt;
      if (speed > 2.2 && emitTimer <= 0) {
        emitTimer = 0.09;
        const back = 5.4;
        puffs[cursor] = {
          x: boatPos.x + Math.sin(heading) * back + (Math.random() - 0.5) * 1.6,
          z: boatPos.z + Math.cos(heading) * back + (Math.random() - 0.5) * 1.6,
          age: 0, size: 0.9 + speed * 0.07,
        };
        cursor = (cursor + 1) % count;
      }
      puffs.forEach((p, i) => {
        p.age += dt;
        const life = Math.max(0, 1 - p.age / 2.6);
        dummy.position.set(p.x, 0.07 + Math.sin(time * 2 + i) * 0.02, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.001, p.size * (1.6 - life * 0.9) * (life > 0 ? 1 : 0.001)));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
