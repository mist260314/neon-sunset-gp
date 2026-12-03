// Synthesised sound, no audio files: a WebAudio engine hum that follows the
// speed, a filtered-noise drift hiss, a chime for overtakes and beeps for the
// countdown. Everything is created on the first user gesture; before that
// every call is a no-op, so the attract mode stays silent.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let driftSource = null;
  let driftGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Drift hiss: a looping noise buffer through a bandpass.
      const length = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      driftSource = ctx.createBufferSource();
      driftSource.buffer = buffer;
      driftSource.loop = true;
      const driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1400;
      driftGain = ctx.createGain();
      driftGain.gain.value = 0;
      driftSource.connect(driftFilter);
      driftFilter.connect(driftGain);
      driftGain.connect(ctx.destination);
      driftSource.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(frequency, when, duration, volume) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + duration + 0.05);
  }

  return {
    /** Call from any user gesture; resumes the context browsers suspended. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** speedPercent 0..1.3, drifting true while a drift charges. */
    update(speedPercent, drifting) {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(55 + speedPercent * 165, now, 0.08);
      engineGain.gain.setTargetAtTime(0.045 + speedPercent * 0.05, now, 0.1);
      driftGain.gain.setTargetAtTime(drifting ? 0.09 : 0, now, 0.06);
    },
    overtake() {
      beep(880, 0, 0.12, 0.16);
      beep(1318, 0.09, 0.18, 0.16);
    },
    nitro() {
      beep(220, 0, 0.3, 0.12);
      beep(440, 0.05, 0.3, 0.12);
      beep(880, 0.1, 0.4, 0.12);
    },
    bump() {
      beep(140, 0, 0.15, 0.2);
    },
    countdown(final) {
      beep(final ? 1046 : 659, 0, 0.16, 0.18);
    },
    finish() {
      beep(523, 0, 0.2, 0.16);
      beep(659, 0.15, 0.2, 0.16);
      beep(784, 0.3, 0.35, 0.16);
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        driftGain.gain.value = 0;
      }
      return muted;
    },
  };
}
