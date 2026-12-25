// craft.js — Nusantara craft material language, drawn procedurally on
// canvas at load: woven bamboo (anyaman), teak planks (jati), batik
// kawung cloth and oiled-paper lantern skin. Every texture is light-based
// so instance colours and district palettes still tint through it; the
// craft reads as surface, never as a recolour of the world.

import * as THREE from 'three';

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Anyaman: over-under bamboo strips. Horizontal strips catch the light,
// vertical ones sit in shade, with a darker seam where they cross.
export function wovenBambooTexture(repeatX = 3, repeatY = 3) {
  return canvasTexture(256, (ctx, s) => {
    const cell = s / 8;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const over = (x + y) % 2 === 0;
        const base = over ? [244, 224, 182] : [224, 196, 150];
        ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
        ctx.fillRect(x * cell, y * cell, cell, cell);
        // Fibre grain along the strip direction.
        ctx.strokeStyle = over ? 'rgba(120,88,44,0.35)' : 'rgba(96,68,34,0.4)';
        ctx.lineWidth = 1.4;
        for (let k = 1; k < 4; k++) {
          ctx.beginPath();
          if (over) {
            ctx.moveTo(x * cell, y * cell + (cell / 4) * k);
            ctx.lineTo((x + 1) * cell, y * cell + (cell / 4) * k);
          } else {
            ctx.moveTo(x * cell + (cell / 4) * k, y * cell);
            ctx.lineTo(x * cell + (cell / 4) * k, (y + 1) * cell);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(74,50,24,0.32)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
      }
    }
  }, repeatX, repeatY);
}

// Jati: warm teak planks with long grain streaks and dark seams.
export function teakPlankTexture(repeatX = 2, repeatY = 2) {
  return canvasTexture(256, (ctx, s) => {
    const rows = 4, rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const tone = 196 + ((r * 37) % 3) * 14;
      ctx.fillStyle = `rgb(${tone},${Math.round(tone * 0.68)},${Math.round(tone * 0.42)})`;
      ctx.fillRect(0, r * rh, s, rh);
      for (let g = 0; g < 26; g++) {
        const gy = r * rh + ((g * 53 + r * 29) % rh);
        ctx.strokeStyle = `rgba(92,58,28,${0.12 + (g % 4) * 0.05})`;
        ctx.lineWidth = 1 + (g % 3);
        ctx.beginPath();
        ctx.moveTo(0, gy);
        for (let x = 0; x <= s; x += 32) {
          ctx.lineTo(x, gy + Math.sin((x + g * 40) * 0.05) * 2.2);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(58,36,18,0.8)';
      ctx.fillRect(0, r * rh - 2, s, 4);
    }
  }, repeatX, repeatY);
}

// Batik kawung: four-petal ellipses on a pale cloth ground, drawn in
// indigo and sogan brown so dyed instance colours still show through.
export function batikKawungTexture(repeatX = 2, repeatY = 2) {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#e9dcc2';
    ctx.fillRect(0, 0, s, s);
    const step = s / 4;
    for (let row = -1; row < 5; row++) {
      for (let col = -1; col < 5; col++) {
        const cx = col * step + (row % 2 ? step / 2 : 0);
        const cy = row * step;
        for (const [dx, dy, rot] of [[0, -1, 0], [0, 1, 0], [-1, 0, Math.PI / 2], [1, 0, Math.PI / 2]]) {
          ctx.save();
          ctx.translate(cx + dx * step * 0.26, cy + dy * step * 0.26);
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, step * 0.17, step * 0.30, 0, 0, Math.PI * 2);
          ctx.fillStyle = (row + col) % 2 ? 'rgba(38,52,96,0.78)' : 'rgba(122,72,32,0.78)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(250,240,214,0.9)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, step * 0.07, 0, Math.PI * 2);
        ctx.fillStyle = '#c9a24a';
        ctx.fill();
      }
    }
    // Canting dots between the kawung medallions.
    ctx.fillStyle = 'rgba(38,52,96,0.55)';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        ctx.beginPath();
        ctx.arc(x * (s / 8) + s / 16, y * (s / 8) + s / 16, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, repeatX, repeatY);
}

// Kertas minyak: oiled paper over a bamboo rib cage — warm cream skin,
// vertical ribs, faint horizontal binding rings. Lantern colour tints it.
export function oiledPaperTexture() {
  return canvasTexture(256, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#f6e3ba');
    grad.addColorStop(0.5, '#fdf3d8');
    grad.addColorStop(1, '#f0d9a8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const x = (i * 137) % s, y = (i * 89) % s;
      ctx.fillStyle = `rgba(178,138,80,${0.05 + (i % 5) * 0.02})`;
      ctx.fillRect(x, y, 5, 1.4);
    }
    for (let rib = 0; rib < 12; rib++) {
      const x = (rib / 12) * s;
      ctx.fillStyle = 'rgba(122,84,40,0.5)';
      ctx.fillRect(x - 1.6, 0, 3.2, s);
      ctx.fillStyle = 'rgba(255,250,232,0.55)';
      ctx.fillRect(x + 1.6, 0, 1.6, s);
    }
    for (const y of [0.16, 0.5, 0.84]) {
      ctx.fillStyle = 'rgba(122,84,40,0.34)';
      ctx.fillRect(0, y * s - 1.5, s, 3);
    }
  });
}

// Shared instances so the whole market reuses four small textures.
let shared = null;
export function craftTextures() {
  if (!shared) {
    shared = {
      anyaman: wovenBambooTexture(2, 2),
      anyamanFine: wovenBambooTexture(6, 2),
      jati: teakPlankTexture(2, 2),
      jatiLong: teakPlankTexture(4, 1),
      batik: batikKawungTexture(2, 2),
      kertasMinyak: oiledPaperTexture(),
    };
  }
  return shared;
}
