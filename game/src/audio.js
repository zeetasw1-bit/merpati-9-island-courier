// Sound, synthesised live with WebAudio: an engine hum that follows the throttle,
// a chime for a ring, a thud for a crash, a little jingle for a landing. No audio
// files, so the game still loads nothing over the network. Everything is guarded:
// without a user gesture there is no AudioContext, and then every call is a no-op.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 70;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function blip(freq, at, dur, type, vol) {
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(vol || 0.12, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Call from a user gesture (start, click) so the browser allows sound. */
    unlock() {
      ensure();
    },
    /** Follow the throttle; 0 gain when the engine is off. */
    engine(throttle, running) {
      if (!ctx || !engineOsc) return;
      try {
        engineOsc.frequency.setTargetAtTime(58 + throttle * 96, ctx.currentTime, 0.08);
        engineGain.gain.setTargetAtTime(running ? 0.028 + throttle * 0.03 : 0, ctx.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
    ring() {
      if (!ensure()) return;
      blip(880, 0, 0.16, 'sine', 0.14);
      blip(1318, 0.09, 0.22, 'sine', 0.12);
    },
    crash() {
      if (!ensure()) return;
      try {
        const len = Math.floor(ctx.sampleRate * 0.4);
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = 0.22;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start();
      } catch {
        // Ignore.
      }
      blip(110, 0, 0.4, 'triangle', 0.16);
    },
    land() {
      if (!ensure()) return;
      blip(523, 0, 0.14, 'sine', 0.12);
      blip(659, 0.1, 0.14, 'sine', 0.12);
      blip(784, 0.2, 0.24, 'sine', 0.12);
    },
    mission() {
      if (!ensure()) return;
      blip(523, 0, 0.16, 'sine', 0.13);
      blip(659, 0.12, 0.16, 'sine', 0.13);
      blip(784, 0.24, 0.16, 'sine', 0.13);
      blip(1046, 0.36, 0.3, 'sine', 0.13);
    },
  };
}
