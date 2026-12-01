// Procedural sound: every effect is a small WebAudio patch, no audio files.
// The context starts on the first user gesture (browsers require it).
export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    chop() {
      noise(0.09, 0.5, 900);
      tone(140, 0.08, 'triangle', 0.4, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.35, 990);
    },
    craft() {
      tone(523, 0.12, 'triangle', 0.35);
      setTimeout(() => tone(784, 0.16, 'triangle', 0.35), 90);
    },
    eat() {
      tone(300, 0.07, 'square', 0.2, 180);
      setTimeout(() => tone(240, 0.07, 'square', 0.18, 150), 110);
    },
    hurt() {
      tone(180, 0.18, 'sawtooth', 0.4, 60);
      noise(0.12, 0.3, 500);
    },
    swing() {
      noise(0.12, 0.25, 2400);
    },
    wolfDie() {
      tone(320, 0.3, 'sawtooth', 0.3, 55);
    },
    growl() {
      tone(90, 0.5, 'sawtooth', 0.22, 55);
      tone(65, 0.5, 'square', 0.12, 45);
    },
    dawn() {
      tone(392, 0.25, 'sine', 0.3);
      setTimeout(() => tone(523, 0.3, 'sine', 0.3), 160);
      setTimeout(() => tone(659, 0.4, 'sine', 0.28), 320);
    },
    nightfall() {
      tone(330, 0.3, 'sine', 0.28, 220);
      setTimeout(() => tone(220, 0.4, 'sine', 0.26, 147), 180);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.32), i * 140));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.3), i * 160));
    },
  };
}
