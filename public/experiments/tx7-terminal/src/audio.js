// Looping drone with an analyser tap. The AudioContext is created lazily on
// the first user gesture (a knob press), which browsers require.
export function createDrone(url) {
  let ctx = null;
  let el = null;
  let analyser = null;
  let timeData = null;
  let freqData = null;

  function ensure() {
    if (ctx) return;
    ctx = new AudioContext();
    el = new Audio(url);
    el.loop = true;
    el.preload = 'auto';
    const src = ctx.createMediaElementSource(el);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.6;
    src.connect(analyser);
    analyser.connect(ctx.destination);
    timeData = new Float32Array(analyser.fftSize);
    freqData = new Uint8Array(analyser.frequencyBinCount);
  }

  return {
    async play() {
      ensure();
      await ctx.resume();
      await el.play();
    },
    pause() {
      el?.pause();
    },
    get playing() {
      return !!el && !el.paused;
    },
    // Fills `out` with one stable window of the waveform, like an
    // oscilloscope trigger: low-pass the samples, lock to a rising zero
    // crossing, then resample. Locking the phase keeps successive frames
    // aligned, so the shape evolves instead of jumping. Returns false while
    // silent.
    waveform(out) {
      if (!analyser || el.paused) return false;
      analyser.getFloatTimeDomainData(timeData);
      const n = timeData.length;
      const smooth = 12;
      const lp = (i) => {
        let s = 0;
        for (let j = 0; j < smooth; j++) s += timeData[Math.min(n - 1, i + j)];
        return s / smooth;
      };
      const span = n / 2;
      let start = 0;
      for (let i = 1; i < span; i++) {
        if (lp(i - 1) < 0 && lp(i) >= 0) { start = i; break; }
      }
      const step = span / out.length;
      for (let i = 0; i < out.length; i++) out[i] = lp(start + Math.floor(i * step));
      return true;
    },
    // { level: RMS 0..~1, low: bass energy 0..1 }; zeros while silent.
    read() {
      if (!analyser || el.paused) return { level: 0, low: 0 };
      analyser.getFloatTimeDomainData(timeData);
      let sum = 0;
      for (let i = 0; i < timeData.length; i++) sum += timeData[i] * timeData[i];
      analyser.getByteFrequencyData(freqData);
      let low = 0;
      const bins = 24; // ~0-500 Hz at 44.1 kHz / 2048
      for (let i = 1; i <= bins; i++) low += freqData[i];
      return { level: Math.sqrt(sum / timeData.length), low: low / (bins * 255) };
    },
  };
}
