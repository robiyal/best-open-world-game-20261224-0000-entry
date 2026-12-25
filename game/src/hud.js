// hud.js — the thin HUD strip and the carved wooden river map. The map is
// drawn from the same channel centrelines the world is built from, so the
// gold route, the five beacon dots and the boat arrow always match the
// water outside. State shown is real game state, never decoration.

import { CHANNELS, DISTRICTS } from './world.js';

const MAP_RANGE = 245;

export function createHud(onTide) {
  const dotsEl = document.getElementById('beacon-dots');
  const countEl = document.getElementById('beacon-count');
  const districtEl = document.getElementById('district-name');
  const clockEl = document.getElementById('clock-label');
  const speedEl = document.getElementById('speed-label');
  const taskEl = document.getElementById('hud-task');
  const posterBig = document.getElementById('poster-big');
  const posterLabel = document.getElementById('poster-label');
  const toastEl = document.getElementById('toast');
  const cardsEl = document.getElementById('tide-cards');
  const bannerEl = document.getElementById('tide-banner');
  const hookEl = document.getElementById('hook-plaque');
  const hookBig = document.getElementById('hook-big');
  const hookSub = document.getElementById('hook-sub');
  const footerEl = document.getElementById('depth-footer');
  const veilEl = document.getElementById('night-veil');
  const mapEl = document.getElementById('map-board');
  const statusEl = document.getElementById('hud-status');
  cardsEl.querySelectorAll('.tide-card').forEach((card) => {
    card.addEventListener('click', () => onTide && onTide(Number(card.dataset.tide)));
  });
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
    // Juragan Sari on the map: a magenta diamond with her name.
    if (state.sari) {
      const [sx2, sz2] = toMap(state.sari.x, state.sari.z);
      ctx.save(); ctx.translate(sx2, sz2); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ff2e88'; ctx.strokeStyle = '#ffe3f0'; ctx.lineWidth = 2;
      ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
      ctx.font = 'bold 14px Georgia, serif'; ctx.fillStyle = '#ff8fbf';
      ctx.fillText('SARI', sx2, sz2 - 14);
    }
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
      const margin = state.lanternsLit - state.sariLanterns;
      posterBig.textContent = `${state.lanternsLit}/${state.lanternsTotal}`;
      posterLabel.innerHTML = litCount === 5
        ? `HARBOR LIT · SARI ${state.sariLanterns} · MARGIN ${margin >= 0 ? '+' : ''}${margin} · ${state.raceClock}`
        : margin < 0 ? `LANTERNS LIT · SARI ${state.sariLanterns} · BEHIND ${margin}`
        : `KITA vs SARI ${state.sariLanterns}/${state.lanternsTotal} · AHEAD +${margin}`;
      posterLabel.style.color = margin >= 0 ? '#ffe9c4' : '#ff8fbf';
      // The consequence plaque: while Juragan Sari leads, the deficit is
      // the biggest type on screen — the race state, not decoration.
      const behind = margin < 0 && litCount < 5;
      hookEl.style.display = behind ? 'block' : 'none';
      if (behind) {
        hookBig.textContent = `BEHIND ${margin}`;
        hookSub.textContent = `JURAGAN SARI ${state.sariLanterns} · KITA ${state.lanternsLit}`;
      }
      // Night veil: in the diorama/aerial view the dark half is the
      // unlit districts themselves closing over the miniature; at boat
      // level it follows the dying sun countdown. Five lit beacons
      // push it back off the world either way.
      const diorama = state.shot === 1 || state.cameraMode === 'aerial';
      document.body.classList.toggle('cover', diorama);
      const veil = litCount === 5 ? 0
        : diorama ? ((5 - litCount) / 5) * 0.92
        : Math.max(0, Math.min(1, (150 - sun) / 130));
      veilEl.style.opacity = veil.toFixed(3);
      // The carved river map rises only for the diorama/aerial view,
      // where map + gold route + landmarks must read in one frame;
      // at boat level the canals themselves are the map.
      mapEl.style.display = diorama ? 'block' : 'none';
      speedEl.textContent = litCount === 5 && state.shot === 4
        ? '5/5 LIT' : `${Math.abs(Math.round(state.speed * 1.9))} KTS`;
      taskEl.textContent = litCount === 5
        ? `HARBOR LIT in ${state.raceClock} — you beat Juragan Sari by ${margin} lanterns`
        : state.tidePending
          ? 'BEACON LIT — TURN THE TIDE: pick 1 of 3 currents (7 · 8 · 9)'
          : `next ${state.nextName} ${state.nextDist} m · light it and you turn the tide on Sari`;
      cardsEl.style.display = state.tidePending ? 'flex' : 'none';
      // Focus HUD at the tide decision: the task pill and depth footer
      // repeat what the cards and poster already say, so they step
      // aside until the current is chosen. Speed hides with them.
      taskEl.style.display = state.tidePending && !diorama ? 'none' : 'block';
      footerEl.style.display = state.tidePending && !diorama ? 'none' : 'block';
      document.getElementById('speed-wrap').style.display = state.tidePending ? 'none' : 'inline';
      bannerEl.style.display = !state.tidePending && state.tideBanner ? 'block' : 'none';
      bannerEl.textContent = state.tideBanner || '';
      footerEl.textContent =
        `5 DISTRICTS · ${state.houses} HOUSES · ${state.lanternsTotal} LANTERNS · ` +
        `${state.npcBoats} TRADE BOATS · 3 TIDES`;
      if (diorama) drawMap(state);
    },
    toast(text) {
      toastEl.textContent = text;
      toastEl.style.opacity = '1';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2600);
    },
  };
}
