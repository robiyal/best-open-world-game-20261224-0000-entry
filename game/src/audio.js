// audio.js — synthesized river sound: water lap, kelotok putt, the bell,
// and a pentatonic chime when a beacon wakes its district. No audio files;
// everything is oscillators and filtered noise, started on first input.

export function createRiverAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // Water: looping brown noise through a slow-breathing lowpass.
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const water = ctx.createBufferSource();
    water.buffer = buffer;
    water.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'lowpass';
    waterFilter.frequency.value = 420;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain).connect(waterFilter.frequency);
    water.connect(waterFilter).connect(waterGain).connect(master);
    water.start();
    lfo.start();
    // Kelotok engine: a puttering square wave, gain follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'square';
    engineOsc.frequency.value = 52;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 300;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    return true;
  }

  function tone(freq, at, dur, gain, type = 'sine') {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    setThrottle(amount) {
      if (!ctx || !engineGain) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(Math.min(0.11, Math.abs(amount) * 0.12), t, 0.12);
      engineOsc.frequency.setTargetAtTime(48 + Math.abs(amount) * 38, t, 0.15);
    },
    bell() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone(784, t, 1.6, 0.16);
      tone(1175, t, 1.1, 0.07);
      tone(1568, t + 0.01, 0.7, 0.04);
    },
    beaconChime(index) {
      if (!ensure()) return;
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0];
      const t = ctx.currentTime;
      for (let i = 0; i <= index; i++) {
        tone(scale[i % scale.length] * (i === index ? 2 : 1), t + i * 0.14, 1.5, 0.13);
      }
      if (index === 4) {
        [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, t + 0.75 + i * 0.16, 2.2, 0.12));
      }
    },
  };
}
