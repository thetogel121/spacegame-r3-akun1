// Tiny WebAudio bleeps, no audio files. Created lazily on first user input.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain) {
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.06, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  return {
    unlock() { ensure(); },
    grapple() { tone(220, 0.16, 'triangle', 0.08); tone(330, 0.2, 'triangle', 0.06); },
    release() { tone(180, 0.12, 'sine', 0.06); },
    deliver() { tone(523, 0.12, 'sine', 0.08); setTimeout(() => tone(784, 0.18, 'sine', 0.08), 90); },
    scan() { tone(880, 0.25, 'sine', 0.05); },
    warn() { tone(140, 0.3, 'sawtooth', 0.05); },
    hit() { tone(90, 0.2, 'sawtooth', 0.09); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sine', 0.08), i * 110)); },
    lose() { [320, 240, 160].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 130)); },
  };
}
