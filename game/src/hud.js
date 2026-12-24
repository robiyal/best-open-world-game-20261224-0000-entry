// hud.js — the thin HUD strip and the carved wooden river map. The map is
// drawn from the same channel centrelines the world is built from, so the
// gold route, the five beacon dots and the boat arrow always match the
// water outside. State shown is real game state, never decoration.

import { CHANNELS, DISTRICTS } from './world.js';

const MAP_RANGE = 245;

export function createHud() {
  const dotsEl = document.getElementById('beacon-dots');
  const countEl = document.getElementById('beacon-count');
  const districtEl = document.getElementById('district-name');
  const clockEl = document.getElementById('clock-label');
  const speedEl = document.getElementById('speed-label');
  const taskEl = document.getElementById('hud-task');
  const posterBig = document.getElementById('poster-big');
  const posterLabel = document.getElementById('poster-label');
  const toastEl = document.getElementById('toast');
  const mapCanvas = document.getElementById('map-canvas');
  const ctx = mapCanvas.getContext('2d');
  let toastTimer = 0;

  function toMap(x, z) {
    const w = mapCanvas.width, h = mapCanvas.height;
    return [w / 2 + (x / MAP_RANGE) * (w / 2 - 14),
            h / 2 + (z / MAP_RANGE) * (h / 2 - 12)];
  }

  function drawMap(state) {
    const w = mapCanvas.width, h = mapCanvas.height;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b2a44');
    bg.addColorStop(1, '#101c30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // Land wash: soft dark-green blobs behind the canal network.
    ctx.fillStyle = 'rgba(38,84,62,0.55)';
    for (const [x, z, r] of [[-120, 40, 120], [120, 30, 125], [-90, -130, 110],
                              [40, 190, 130], [-190, -40, 90], [185, -120, 95]]) {
      const [mx, mz] = toMap(x, z);
      ctx.beginPath();
      ctx.arc(mx, mz, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    // Canals as pale water ribbons.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const ch of CHANNELS) {
      ctx.strokeStyle = 'rgba(126,178,214,0.9)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ch.pts.forEach(([x, z], i) => {
        const [mx, mz] = toMap(x, z);
        i === 0 ? ctx.moveTo(mx, mz) : ctx.lineTo(mx, mz);
      });
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210,235,250,0.85)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    // The gold route to the next dark beacon.
    if (state.route && state.route.length > 1) {
      ctx.strokeStyle = '#ffc95e';
      ctx.lineWidth = 4.5;
      ctx.setLineDash([11, 8]);
      ctx.shadowColor = 'rgba(255,170,60,0.9)';
      ctx.shadowBlur = 7;
      ctx.beginPath();
      const [sx, sz] = toMap(state.boat.x, state.boat.z);
      ctx.moveTo(sx, sz);
      for (const [x, z] of state.route) {
        const [mx, mz] = toMap(x, z);
        ctx.lineTo(mx, mz);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
    }
    // Beacon dots: gold once lit, slate while dark, ringed when next.
    for (const d of DISTRICTS) {
      const [mx, mz] = toMap(d.beacon[0], d.beacon[1]);
      const lit = state.lit.has(d.id);
      ctx.beginPath();
      ctx.arc(mx, mz, lit ? 8 : 7, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#ffc95e' : '#5d7296';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = state.nextBeacon === d.id ? '#ffe9b0' : 'rgba(10,16,30,0.8)';
      ctx.stroke();
      if (state.nextBeacon === d.id) {
        ctx.beginPath();
        ctx.arc(mx, mz, 13 + Math.sin(state.time * 4) * 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,201,94,0.75)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
    // District initials beside their beacons.
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = 'rgba(255,233,196,0.92)';
    ctx.textAlign = 'center';
    const initials = { pasar: 'PASAR', garam: 'GARAM', bakau: 'BAKAU',
                       lonceng: 'LONCENG', muara: 'MUARA' };
    for (const d of DISTRICTS) {
      const [mx, mz] = toMap(d.beacon[0], d.beacon[1]);
      ctx.fillText(initials[d.id], mx, mz - 15);
    }
    // The kelotok arrow.
    const [bx, bz] = toMap(state.boat.x, state.boat.z);
    ctx.save();
    ctx.translate(bx, bz);
    ctx.rotate(Math.atan2(-Math.sin(state.heading), Math.cos(state.heading)) + Math.PI);
    ctx.fillStyle = '#fff3d6';
    ctx.strokeStyle = '#8a4d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(8, 10);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,214,150,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  }

  return {
    update(state) {
      const litCount = state.lit.size;
      dotsEl.innerHTML = DISTRICTS.map((d) =>
        `<span class="dot${state.lit.has(d.id) ? ' lit' : ''}">●</span>`).join(' ');
      countEl.textContent = `${litCount}/5`;
      districtEl.textContent = state.districtName;
      const sun = Math.max(0, Math.ceil(state.sunLeft ?? 240));
      clockEl.textContent = litCount === 5 ? 'HARBOR LIT'
        : sun > 0 ? `SUN ${Math.floor(sun / 60)}:${String(sun % 60).padStart(2, '0')}` : 'NIGHTFALL';
      if (litCount === 5) {
        posterBig.textContent = '5/5';
        posterLabel.textContent = `HARBOR LIT · ${state.lanternsLit}/${state.lanternsTotal} LANTERNS`;
      } else {
        posterBig.textContent = `${state.nextDist} M`;
        posterLabel.textContent = `TO ${state.nextName} · BEACONS ${litCount}/5`;
      }
      speedEl.textContent = litCount === 5 && state.shot === 4
        ? '5/5 LIT' : `${Math.abs(Math.round(state.speed * 1.9))} KTS`;
      taskEl.textContent = litCount === 5
        ? 'HARBOR LIT — every district lantern burns gold. Sail free, ferryman.'
        : `${state.lanternsLit}/${state.lanternsTotal} lanterns lit · next ${state.nextName} ${state.nextDist} m · beacon = +25s dusk`;
      drawMap(state);
    },
    toast(text) {
      toastEl.textContent = text;
      toastEl.style.opacity = '1';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2600);
    },
  };
}
