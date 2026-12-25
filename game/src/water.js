// water.js — dusk sky dome and the canal surface: a light Fresnel shader
// with a sunset glitter band and warm pools under the nearest lit lanterns.
// The sky carries Megamendung scallop cloud bands and the water a batik
// ring motif, so the craft language lives in the light itself.
// No reflection render target; the whole effect is one fragment program.

import * as THREE from 'three';

export const SUN_DIRECTION = new THREE.Vector3(-0.86, 0.17, -0.48).normalize();

const SKY_VERTEX = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w;
}`;

const SKY_FRAGMENT = `
varying vec3 vDir;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uNight;
uniform float uFlat;
float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
void main() {
  float h = clamp(vDir.y, -0.08, 1.0);
  float sunAmount = max(dot(normalize(vec3(vDir.x, 0.0, vDir.z)),
                            normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
  vec3 zenith  = mix(vec3(0.36, 0.23, 0.44), vec3(0.03, 0.045, 0.12), uNight);
  vec3 mid     = mix(vec3(0.36, 0.23, 0.44), vec3(0.03, 0.045, 0.12), uNight);
  vec3 horizonWarm = mix(vec3(1.12, 0.62, 0.30), vec3(0.58, 0.24, 0.18), uNight);
  vec3 horizonCool = mix(vec3(0.43, 0.30, 0.52), vec3(0.10, 0.11, 0.24), uNight);
  // uFlat (cover viewpoint): the cool sky settles to one indigo field so
  // the consequence plaque reads against calm negative space.
  horizonCool = mix(horizonCool, zenith, uFlat);
  vec3 horizon = mix(horizonCool, horizonWarm, pow(sunAmount, 2.2));
  vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));
  col = mix(col, zenith, smoothstep(0.18, 0.72, h));
  // Megamendung: stacked scallop cloud bands, indigo grading to violet,
  // each band a row of overlapping arcs like the Cirebon batik sky.
  float azimuth = atan(vDir.z, vDir.x);
  for (int band = 0; band < 3; band++) {
    float fb = float(band);
    float bandBase = 0.10 + fb * 0.115;
    float wave = sin(azimuth * (7.0 + fb * 1.5) + fb * 1.7);
    float scallop = wave * wave * 0.05;
    float inside = smoothstep(bandBase + scallop, bandBase + scallop + 0.018, h)
                 * (1.0 - smoothstep(bandBase + 0.085, bandBase + 0.115, h));
    float rim = smoothstep(0.012, 0.0, abs(h - (bandBase + scallop + 0.016)));
    vec3 bandCol = mix(vec3(0.27, 0.18, 0.42), vec3(0.36, 0.23, 0.47), fb / 2.0);
    bandCol = mix(bandCol, vec3(0.85, 0.42, 0.24), pow(sunAmount, 3.0) * (0.55 - fb * 0.1));
    col = mix(col, bandCol, inside * 0.10 * (1.0 - uNight * 0.75) * (1.0 - uFlat * 0.7));
    col += vec3(0.95, 0.62, 0.34) * rim * 0.06 * pow(sunAmount, 2.0) * (1.0 - uNight * 0.7);
  }
  // The night front: darkness eats the sky from the east, opposite the sun.
  float east = clamp(dot(normalize(vec3(vDir.x, 0.0, vDir.z)), vec3(0.86, 0.0, 0.48)) * 0.5 + 0.5, 0.0, 1.0);
  col = mix(col, vec3(0.04, 0.05, 0.13), uNight * smoothstep(0.35, 1.0, east) * 0.55 * (1.0 - uFlat * 0.8));
  col += vec3(1.0, 0.45, 0.16) * pow(sunAmount, 5.0) * exp(-max(h, 0.0) * 6.5) * 0.85 * (1.0 - uNight * 0.7) * (1.0 - uFlat * 0.22);
  float disc = smoothstep(0.9993, 0.9997, dot(vDir, uSunDir));
  col += vec3(1.0, 0.62, 0.30) * disc * 1.6 * (1.0 - uNight);
  float glow = pow(max(dot(vDir, uSunDir), 0.0), 90.0);
  col += vec3(1.0, 0.5, 0.22) * glow * 0.55;
  vec3 cell = floor(vDir * 220.0);
  float star = step(0.994 - uNight * 0.004, hash(cell)) * smoothstep(0.12, 0.55, h);
  col += vec3(0.85, 0.9, 1.0) * star * (1.0 - uFlat * 0.85) * (0.3 + uNight * 0.9 + 0.3 * sin(uTime * 2.0 + hash(cell + 7.0) * 40.0));
  // Cover viewpoint: upper sky settles to one calm indigo field —
  // negative space the eye rests on, subjects below carry the frame.
  col = mix(col, vec3(0.115, 0.085, 0.235), uFlat * smoothstep(0.06, 0.30, h) * 0.92);
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildSkyDome() {
  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    uniforms: {
      uSunDir: { value: SUN_DIRECTION },
      uTime: { value: 0 },
      uNight: { value: 0 },
      uFlat: { value: 0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(880, 32, 18), material);
  dome.name = 'dusk-sky-dome';
  dome.renderOrder = -10;
  return dome;
}

const WATER_VERTEX = `
varying vec3 vWorld;
varying float vCrest;
uniform float uTime;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float wave = sin(world.x * 0.32 + uTime * 1.15) * 0.055
             + sin(world.z * 0.41 - uTime * 0.9) * 0.045
             + sin((world.x + world.z) * 0.13 + uTime * 0.55) * 0.06;
  world.y += wave;
  vCrest = wave;
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const WATER_FRAGMENT = `
varying vec3 vWorld;
varying float vCrest;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uCameraPos;
uniform vec3 uLanterns[10];
uniform int uLanternCount;
float ripple(vec2 p, float t) {
  return sin(p.x * 2.9 + t * 1.6) * 0.5
       + sin(p.y * 3.7 - t * 1.25) * 0.35
       + sin((p.x + p.y) * 1.6 + t * 0.8) * 0.45;
}
void main() {
  vec2 p = vWorld.xz;
  float e = 0.55;
  float h  = ripple(p, uTime);
  float hx = ripple(p + vec2(e, 0.0), uTime);
  float hz = ripple(p + vec2(0.0, e), uTime);
  vec3 normal = normalize(vec3((h - hx) * 0.05, 1.0, (h - hz) * 0.05));
  vec3 viewDir = normalize(uCameraPos - vWorld);
  float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
  vec3 deep = vec3(0.022, 0.062, 0.130);
  vec3 skyTint = vec3(0.20, 0.15, 0.32);
  vec3 col = mix(deep, skyTint, 0.18 + fresnel * 0.62);
  vec3 reflectDir = reflect(-viewDir, normal);
  float sunSpec = pow(max(dot(reflectDir, uSunDir), 0.0), 240.0);
  float sunBand = pow(max(dot(reflectDir, uSunDir), 0.0), 24.0);
  col += vec3(1.0, 0.52, 0.20) * sunSpec * 1.25;
  col += vec3(0.95, 0.42, 0.16) * sunBand * 0.16;
  float glint = smoothstep(0.72, 1.0, sin(p.x * 5.3 + uTime * 2.2) * sin(p.y * 4.6 - uTime * 1.7));
  col += vec3(1.0, 0.62, 0.30) * glint * sunBand * 0.4;
  // Batik ring motif on the canal skin: concentric canting rings around a
  // staggered lattice, indigo in shadow and gold where the sunset hits.
  vec2 lattice = vec2(9.0, 7.5);
  vec2 cellId = floor(p / lattice);
  vec2 cellUv = fract(p / lattice) - 0.5;
  if (mod(cellId.y, 2.0) > 0.5) cellUv.x = fract(p.x / lattice.x + 0.5) - 0.5;
  float ringDist = length(cellUv * vec2(1.25, 1.0)) * lattice.x;
  float rings = smoothstep(0.16, 0.05, abs(sin(ringDist * 1.55 - uTime * 0.55)));
  float ringFade = exp(-distance(uCameraPos, vWorld) * 0.006);
  col += mix(vec3(0.10, 0.16, 0.38), vec3(0.95, 0.58, 0.22), sunBand * 1.6)
       * rings * 0.028 * ringFade;
  col += vec3(0.10, 0.16, 0.24) * smoothstep(0.10, 0.16, vCrest);
  for (int i = 0; i < 10; i++) {
    if (i >= uLanternCount) break;
    vec3 lp = uLanterns[i];
    float d = distance(vWorld.xz, lp.xz);
    float pool = exp(-d * d / 60.0);
    float shimmer = 0.75 + 0.45 * sin(uTime * 3.1 + d * 2.6 + float(i) * 1.7);
    col += vec3(1.0, 0.58, 0.20) * pool * shimmer * 0.21;
  }
  float dist = distance(uCameraPos, vWorld);
  float fogMix = 1.0 - exp(-dist * dist * 0.0000125);
  col = mix(col, vec3(0.16, 0.13, 0.24), clamp(fogMix, 0.0, 0.92));
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildWaterSurface() {
  const lanternSlots = [];
  for (let i = 0; i < 10; i++) lanternSlots.push(new THREE.Vector3(0, -50, 0));
  const material = new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX,
    fragmentShader: WATER_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIRECTION },
      uCameraPos: { value: new THREE.Vector3() },
      uLanterns: { value: lanternSlots },
      uLanternCount: { value: 0 },
    },
  });
  const geometry = new THREE.PlaneGeometry(620, 620, 72, 72);
  geometry.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(geometry, material);
  water.name = 'canal-water-fresnel';
  water.position.y = 0;
  return water;
}

// Feed the shader the lit lanterns nearest the boat so their gold pools
// travel with the player instead of lighting the whole river at once.
export function updateWaterLanterns(water, litPoints, focus, camera, time) {
  const uniforms = water.material.uniforms;
  uniforms.uTime.value = time;
  uniforms.uCameraPos.value.copy(camera.position);
  const sorted = litPoints
    .map((p) => ({ p, d: (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 10);
  sorted.forEach((entry, i) => uniforms.uLanterns.value[i].copy(entry.p));
  uniforms.uLanternCount.value = sorted.length;
}
