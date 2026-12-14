// Lightweight procedural audio. In vacuum engine/steps are transmitted cabin
// or suit vibration; there is no external wind. No media downloads required.
export function createSoundscape() {
  let ctx,
    master,
    engine,
    engineGain,
    wind,
    windGain,
    filter,
    enabled = false,
    alarmTime = 0,
    lastStep = -1,
    wasAir = false,
    rumble,
    rumbleGain,
    gust,
    drift = 0;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function init() {
    if (ctx) return;
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 38;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(master);
    engine.start();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * 0.025) / 1.025;
      data[i] = brown * 4;
    }
    wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const wf = (gust = ctx.createBiquadFilter());
    wf.type = 'lowpass';
    wf.frequency.value = 650;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(wf).connect(windGain).connect(master);
    wind.start();
    rumble = ctx.createBiquadFilter();
    rumble.type = 'lowpass';
    rumble.frequency.value = 95;
    rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0;
    wind.connect(rumble).connect(rumbleGain).connect(master);
  }
  function contact(speed, hard, vacuum, landing = false) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      t = ctx.currentTime;
    source.buffer = wind.buffer;
    source.playbackRate.value = 0.82 + Math.random() * 0.34;
    filter.type = 'lowpass';
    filter.frequency.value = vacuum ? 133 : hard ? 1150 : 2400;
    const vol = Math.min(0.56, 0.17 + speed * 0.043 + (landing ? 0.12 : 0));
    const duration = landing ? 0.25 : hard ? 0.12 : 0.19;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(filter).connect(g).connect(master);
    source.start(t, Math.random() * 0.8, duration + 0.02);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      g.disconnect();
    };
    tone((hard ? 102 : 61) + Math.random() * 8, duration, landing ? 0.16 : 0.085, 'sine');
  }
  function tone(hz, duration = 0.15, volume = 0.08, type = 'sine') {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      now = ctx.currentTime;
    o.type = type;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    o.connect(g).connect(master);
    o.start();
    o.stop(now + duration + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  return {
    setEnabled(value) {
      enabled = !!value;
      try {
        if (enabled) {
          init();
          ctx?.resume();
        } else if (ctx) {
          engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
          windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
          ctx.suspend();
        }
      } catch {
        enabled = false;
      }
      return enabled && !!ctx;
    },
    cue: tone,
    update(dt, s) {
      if (!enabled || !ctx) return;
      const active = !s.paused,
        now = ctx.currentTime,
        ship = s.mode === 'space' || s.transit;
      const throttle = clamp(s.throttle || 0, 0, 1);
      if (active) drift += dt;
      const gusting = 0.8 + 0.14 * Math.sin(drift * 0.91) + 0.11 * Math.sin(drift * 2.12);
      gust.frequency.setTargetAtTime(700 * gusting, now, 0.24);
      rumble.frequency.setTargetAtTime(82 + throttle * 208, now, 0.085);
      rumbleGain.gain.setTargetAtTime(active && ship ? throttle * (s.transit ? 0.52 : 0.22) : 0, now, 0.11);
      engineGain.gain.setTargetAtTime(active && ship ? 0.025 + throttle * 0.09 : 0, now, 0.12);
      engine.frequency.setTargetAtTime(34 + throttle * 42, now, 0.1);
      filter.frequency.setTargetAtTime(100 + throttle * 200, now, 0.12);
      windGain.gain.setTargetAtTime(
        active && s.atmosphere ? gusting * clamp((s.wind || 0) / 190, 0.015, 0.12) : 0,
        now,
        0.4,
      );
      if (!active) return;
      const danger = Math.max(s.heat / 100, 1 - s.oxygen / 100, 1 - s.integrity / 100);
      alarmTime += dt;
      if (danger > 0.72 && alarmTime > 1.8 - (danger - 0.72) * 4) {
        alarmTime = 0;
        tone(s.oxygen < 20 ? 620 : 880, 0.14, 0.06, 'triangle');
      }
      const beat = Math.floor((s.stride || 0) * 2);
      if (s.grounded && ((s.walkSpeed > 0.15 && beat !== lastStep) || wasAir))
        contact(s.walkSpeed, s.hard, !s.atmosphere, wasAir);
      lastStep = beat;
      wasAir = !!s.airborne;
    },
  };
}
