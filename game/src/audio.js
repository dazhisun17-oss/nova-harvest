// Tiny synthesised sound effects through WebAudio: no audio files, no
// network. The context is created lazily on the first user gesture, so a
// silent first paint (or a headless screenshot) never throws.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function context() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  /** Resume (and create) the context from a user gesture. */
  function unlock() {
    const c = context();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    const c = context();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Pitch climbs with the combo, so a hot streak sounds hotter. */
    collect(combo) {
      const base = 520 * Math.pow(1.059, Math.min(combo, 24));
      tone(base, 0.12, 'sine', 0.16);
      tone(base * 1.5, 0.1, 'sine', 0.1, 0.03);
    },
    hit() {
      tone(180, 0.28, 'sawtooth', 0.22, 0, 55);
      tone(90, 0.3, 'square', 0.14, 0, 40);
    },
    shieldBreak() {
      tone(880, 0.16, 'triangle', 0.18, 0, 220);
    },
    powerup() {
      tone(660, 0.09, 'triangle', 0.16);
      tone(880, 0.09, 'triangle', 0.16, 0.07);
      tone(1320, 0.14, 'triangle', 0.16, 0.14);
    },
    waveClear() {
      tone(523, 0.12, 'triangle', 0.18);
      tone(659, 0.12, 'triangle', 0.18, 0.1);
      tone(784, 0.2, 'triangle', 0.2, 0.2);
      tone(1047, 0.28, 'triangle', 0.18, 0.3);
    },
    gameOver() {
      tone(392, 0.22, 'sine', 0.18);
      tone(311, 0.22, 'sine', 0.18, 0.18);
      tone(233, 0.45, 'sine', 0.18, 0.36);
    },
  };
}
