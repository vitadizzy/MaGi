// Al lyd laves i kode: korte effekter og en stille melodi, der følger stedet og tiden på døgnet.
const Sound = (() => {
  const KEY = 'magisk-skov-lyd', TUNE = 'magisk-skov-musik';
  let ctx, master, band, tunes = true, echo, noise, on = true, mood = 'day', next = 0, timer, walk = 0;
  try { on = localStorage.getItem(KEY) !== 'fra'; tunes = localStorage.getItem(TUNE) !== 'fra'; } catch { /* husker bare ikke valget */ }

  const init = () => {
    if (ctx) return;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    master = ctx.createGain(); master.gain.value = on ? .5 : 0; master.connect(ctx.destination);
    band = ctx.createGain(); band.gain.value = tunes ? 1 : 0; band.connect(master); // musikken har sin egen styrke
    echo = ctx.createDelay(1); echo.delayTime.value = .38;
    const back = ctx.createGain(); back.gain.value = .35;
    echo.connect(back).connect(echo); echo.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ctx.currentTime + .5; timer = setInterval(music, 200);
  };
  const wake = () => { if (ctx?.state === 'suspended' && on && !document.hidden) ctx.resume().catch(() => {}); };

  // En tone, der glider fra f til g, og et sus gennem et filter.
  const tone = (f, g, len, vol, type = 'square', at = 0, wet = 0, out = master) => {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, g), t + len);
    v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(vol, t + .008); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(v); v.connect(out); if (wet) v.connect(echo);
    o.start(t); o.stop(t + len + .02);
  };
  const hiss = (f, len, vol, type = 'bandpass', at = 0) => {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), v = ctx.createGain();
    s.buffer = noise; s.loop = true; q.type = type; q.frequency.value = f;
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(q).connect(v).connect(master); s.start(t, Math.random() * .5); s.stop(t + len + .02);
  };
  const tune = (list, gap, vol = .1, type = 'triangle') => list.forEach((f, i) => tone(f, f, .3, vol, type, i * gap, 1));

  const FX = {
    wood: () => { hiss(900, .07, .5); tone(170, 90, .09, .22, 'triangle'); },
    stone: () => { hiss(3200, .05, .3); tone(620, 420, .06, .12); },
    crystal: () => { tone(1500, 1450, .35, .09, 'sine', 0, 1); tone(2250, 2200, .3, .05, 'sine', .02, 1); },
    fall: () => { hiss(500, .35, .6, 'lowpass'); tone(110, 45, .3, .3, 'triangle'); },
    pick: () => { tone(520, 780, .08, .08); },
    place: () => { hiss(1100, .05, .3); tone(240, 200, .06, .16, 'triangle'); },
    undo: () => { tone(300, 170, .1, .12, 'triangle'); },
    craft: () => tune([392, 523, 659], .09),
    learn: () => tune([523, 659, 784, 1047], .11, .11, 'sine'),
    broke: () => { hiss(1800, .2, .4); tune([330, 262, 196], .12, .1); },
    spell: () => { tone(300, 1300, .25, .09, 'sawtooth', 0, 1); hiss(700, .4, .4, 'lowpass', .2); },
    fire: () => { hiss(1200, .3, .35); tone(420, 140, .25, .1, 'sawtooth'); },
    shield: () => { tone(440, 880, .4, .09, 'sine', 0, 1); tone(660, 1320, .4, .06, 'sine', .05, 1); },
    sprout: () => tune([392, 494, 587, 784, 988], .06, .07, 'sine'),
    hit: () => { hiss(600, .09, .4); tone(260, 120, .1, .14); },
    hurt: () => { tone(230, 90, .22, .2, 'sawtooth'); },
    faint: () => tune([392, 330, 262, 196], .2, .12),
    eat: () => { hiss(1500, .05, .25); hiss(1300, .05, .25, 'bandpass', .12); tone(500, 750, .15, .07, 'sine', .22); },
    talk: () => { tone(180, 230, .1, .14, 'square'); tone(210, 160, .12, .14, 'square', .13); },
    steal: () => tune([660, 880, 740, 990], .06),
    yelp: () => { tone(500, 980, .16, .16, 'square'); tone(900, 520, .2, .12, 'square', .17); },
    horn: () => { tone(146, 150, .5, .22, 'sawtooth'); tone(196, 196, .7, .2, 'sawtooth', .4); },
    roar: () => { tone(110, 58, .6, .26, 'sawtooth'); hiss(300, .5, .22, 'lowpass'); },
    throw: () => hiss(700, .18, .24, 'bandpass'),
    drink: () => { hiss(900, .08, .25, 'lowpass'); tone(300, 520, .09, .1, 'sine'); tone(360, 620, .09, .08, 'sine', .12); },
    sizzle: () => { hiss(4200, .6, .16, 'highpass'); hiss(2600, .25, .12, 'bandpass', .15); },
    shoot: () => { hiss(2400, .09, .22); tone(700, 260, .1, .1, 'triangle'); },
    gate: () => { tone(180, 720, .7, .08, 'sine', 0, 1); tone(270, 1080, .7, .05, 'sine', .08, 1); hiss(900, .7, .12); },
    dusk: () => tune([392, 349, 294, 262], .28, .08, 'sine'),
    dawn: () => tune([262, 330, 392, 523], .22, .08, 'sine'),
    no: () => { tone(170, 150, .1, .08); },
    step: () => { walk ^= 1; const [f, v] = { frost: [2600, .07], cave: [1500, .06] }[mood] || [700, .07]; hiss(f + walk * 150, .045, v); },
  };
  // Skala, tempo og klang for hver stemning. 0 i mønstret er en pause.
  const MOODS = {
    day: { notes: [262, 294, 330, 392, 440, 523, 587, 659], beat: .42, rest: .42, type: 'triangle', vol: .045 },
    night: { notes: [165, 196, 220, 247, 294, 330], beat: .7, rest: .5, type: 'sine', vol: .06 },
    cave: { notes: [147, 156, 196, 220, 233, 294, 440], beat: .95, rest: .55, type: 'sine', vol: .07 },
    frost: { notes: [523, 587, 698, 784, 880, 1047, 1175], beat: .6, rest: .5, type: 'sine', vol: .035 },
  };
  let spot = 3, count = 0;
  function music() {
    if (!on || !tunes || ctx.state !== 'running') { next = ctx.currentTime + .3; return; }
    while (next < ctx.currentTime + .4) {
      const m = MOODS[mood], at = next - ctx.currentTime;
      if (count % 8 === 0) tone(m.notes[count % 16 ? 1 : 0] / 2, m.notes[count % 16 ? 1 : 0] / 2, m.beat * 6, m.vol * .9, 'sine', at, 0, band);
      if (Math.random() > m.rest) {
        spot = Math.max(0, Math.min(m.notes.length - 1, spot + Math.floor(Math.random() * 5) - 2));
        tone(m.notes[spot], m.notes[spot], m.beat * 2.2, m.vol, m.type, at, 1, band);
      }
      if (mood === 'day' && Math.random() < .035) for (let i = 0; i < 3; i++) tone(2300 + Math.random() * 500, 2900, .07, .018, 'sine', at + i * .11);
      if (mood === 'night' && Math.random() < .3) for (let i = 0; i < 4; i++) tone(4100, 4000, .03, .01, 'sine', at + i * .06);
      if (mood === 'cave' && Math.random() < .12) tone(1300, 700, .09, .03, 'sine', at, 1);
      count++; next += m.beat;
    }
  }
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true);
  addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else wake(); });

  return {
    start() { init(); wake(); },
    play(k) { if (ctx && on && ctx.state === 'running') FX[k]?.(); },
    mood(m) { if (m !== mood) { mood = m; count = 0; } },
    get tunes() { return tunes; },
    toggleTunes() {
      tunes = !tunes; init(); wake();
      band?.gain.setTargetAtTime(tunes ? 1 : 0, ctx.currentTime, .05);
      try { localStorage.setItem(TUNE, tunes ? 'til' : 'fra'); } catch { /* valget gælder så kun nu */ }
    },
    get on() { return on; }, get state() { return { mood, ctx: ctx?.state, count }; },
    toggle() {
      on = !on; init(); wake();
      if (master) master.gain.setTargetAtTime(on ? .5 : 0, ctx.currentTime, .05);
      try { localStorage.setItem(KEY, on ? 'til' : 'fra'); } catch { /* valget gælder så kun nu */ }
      return on;
    },
  };
})();
