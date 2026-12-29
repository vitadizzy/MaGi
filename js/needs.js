// Sult, tørst og træthed, og det man gør ved dem: spise, drikke, stege og sove. Alle satser er pr. sekund, og et døgn er 480 sekunder.
const NEEDS = {
  food: { name: 'mad', rate: .08, empty: .22, low: ['Du er sulten. Find bær, eller gå på jagt', 'Du sulter og mister liv'] },
  water: { name: 'vand', rate: .13, empty: .35, low: ['Du er tørstig. Gå hen til en sø og drik', 'Du er ved at tørste ihjel'] },
  rest: { name: 'hvile', rate: .125, empty: 0, low: ['Du er træt. Byg en seng, og sov', 'Du er udmattet og kan næsten ikke gå'] },
};
const MEALS = {
  blue: { mana: 25, food: 3 }, red: { hp: 25, food: 6 }, berry: { food: 9, water: 5 },
  meat: { food: 12, hp: -10 }, cooked: { food: 45, hp: 5 },
};
const HOME = { most: 140, heal: 3, hunger: .6 }; // inde i et lukket hus heler man hurtigere og bliver langsommere sulten

class Needs {
  constructor(scene, state, say) {
    Object.assign(this, { scene, state, say, home: false, next: 0, told: {} });
    const $ = id => document.getElementById(id);
    this.ui = { row: $('needs'), hint: $('hint'), home: $('home') };
  }
  load(data) {
    for (const k of Object.keys(NEEDS)) { const v = data?.[k]; this.state[k] = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 100; }
    this.told = {}; this.home = false; this.next = 0; this.shown = ''; this.draw();
  }
  save() { return Object.fromEntries(Object.keys(NEEDS).map(k => [k, Math.round(this.state[k] * 10) / 10])); }
  draw() {
    const { state } = this, shown = Object.keys(NEEDS).map(k => Math.ceil(state[k])).join() + this.home;
    if (shown === this.shown) return;
    this.shown = shown;
    for (const d of this.ui.row.children) {
      const k = d.dataset.k; if (!k) continue;
      const v = Math.ceil(state[k]);
      d.querySelector('i').style.width = v + '%'; d.classList.toggle('low', v <= 25);
      d.setAttribute('aria-label', `${NEEDS[k].name}: ${v} af 100`);
    }
    this.ui.home.hidden = !this.home;
  }

  // Hvor meget sult, tørst og træthed sinker en, og hvor godt man heler.
  get speed() { const s = this.state; return Math.max(.55, (s.food < 20 ? .85 : 1) * (s.water < 20 ? .85 : 1) * (s.rest < 20 ? (s.rest <= 0 ? .65 : .82) : 1)); }
  get heal() { const s = this.state; return s.food < 25 || s.water < 25 ? 0 : (this.home ? HOME.heal : 1) * (s.food > 70 && s.water > 70 ? 1.5 : 1); }
  get mana() { const r = this.state.rest; return r <= 0 ? .2 : r < 25 ? .5 : 1; }

  // Et hus er et rum, der er helt lukket af vægge og døre.
  indoors(x = this.state.x, y = this.state.y - 2) {
    const top = this.scene.builder.top, wall = (a, b) => { const p = top.get(a + ',' + b); return !!p && !!PIECES[p.k].joins; };
    const sx = Math.floor(x / T), sy = Math.floor(y / T), seen = new Set([sx + ',' + sy]), q = [[sx, sy]];
    if (wall(sx, sy)) return this.home;
    while (q.length) {
      const [a, b] = q.pop();
      for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
        const k = c + ',' + d;
        if (seen.has(k) || wall(c, d)) continue;
        if (seen.size >= HOME.most) return false;
        seen.add(k); q.push([c, d]);
      }
    }
    return true;
  }

  update(dt) {
    const { state, scene } = this;
    if ((this.next -= dt) <= 0) { this.next = .5; this.home = this.indoors(); }
    let loss = 0;
    for (const [k, n] of Object.entries(NEEDS)) {
      state[k] = Math.max(0, state[k] - n.rate * dt * (this.home ? HOME.hunger : 1));
      const level = state[k] <= 0 ? 2 : state[k] < 25 ? 1 : 0;
      if (level > (this.told[k] || 0)) { this.say(n.low[level - 1], 4500); Sound.play('no'); }
      this.told[k] = level;
      if (!state[k]) loss += n.empty;
    }
    this.draw();
    if (loss) { state.hp = Math.max(0, state.hp - loss * dt); if (state.hp <= 0) scene.night.faint(state.water <= 0 ? 'tørst' : 'sult'); }
  }

  eat(k) {
    const { state, scene } = this, m = MEALS[k];
    if (!state.playing || scene.night.fainting || scene.leaving) return;
    const none = { blue: 'Du har ingen blå svampe. De giver mana', red: 'Du har ingen røde svampe. De giver liv', berry: 'Du har ingen bær', meat: 'Du har intet kød', cooked: 'Du har intet stegt kød' };
    if (!state.bag[k]) return this.say(none[k]);
    if (k === 'blue' && state.mana > RULES.mana - 1) return this.say('Din mana er fuld');
    if (k === 'red' && state.hp > NIGHT.hp - 1 && state.food > 90) return this.say('Du har fuldt liv');
    if (k !== 'blue' && k !== 'red' && state.food > 96) return this.say('Du er mæt');
    if (m.hp < 0 && state.hp <= 15) return this.say('Du er for svag til at spise råt kød. Steg det ved et bål');
    state.bag[k]--; Sound.play('eat');
    state.mana = Math.min(RULES.mana, state.mana + (m.mana || 0)); state.hp = Math.min(NIGHT.hp, state.hp + (m.hp || 0));
    state.food = Math.min(100, state.food + (m.food || 0)); state.water = Math.min(100, state.water + (m.water || 0));
    if (k === 'meat') this.say('Råt kød gør ondt i maven. Steg det ved et bål', 3500);
    scene.sparks[k === 'blue' ? 'bitCrystal' : 'bitLeaf'].explode(10, state.x, state.y - 14);
    this.draw(); scene.night.draw(); scene.belt.changed();
  }
  // Tasten F: spis det bedste, man har.
  meal() {
    const { bag, food } = this.state, k = food > 60 && bag.berry ? 'berry' : bag.cooked ? 'cooked' : bag.berry ? 'berry' : bag.meat ? 'meat' : 'cooked';
    this.eat(k);
  }

  // Det, handlingsknappen kan bruges til lige her: et bål, en seng eller en sø.
  spot(t) {
    const { state, scene } = this, night = scene.night;
    if (night.nearest(110)) return null;
    let best = null, d = 30;
    for (const b of scene.builder.top.values()) {
      if (b.k !== 'hearth' && b.k !== 'bed') continue;
      const x = b.tx * T + 8, y = b.ty * T + 10, m = Math.hypot(x - state.x, y - state.y);
      if (m < d && (b.k === 'bed' || state.bag.meat)) { d = m; best = { do: b.k === 'bed' ? 'sleep' : 'cook', x, y: y - (b.k === 'bed' ? 24 : 18), text: b.k === 'bed' ? 'Sov' : 'Steg kød' }; }
    }
    if (best && !(t && Math.hypot(t.x - state.x, t.y - state.y) < d - 6)) return best;
    if (state.water > 96 || (t && state.water > 30) || (state.tool === 'bow' && scene.life.nearest(165))) return null;
    for (const [a, b] of [[scene.look.x, scene.look.y], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = state.x + a * 17, y = state.y + b * 15; if (World.wet(x, y)) return { do: 'drink', x, y: y - 8, text: 'Drik' }; }
    return null;
  }
  hint(s) {
    const { hint } = this.ui;
    hint.hidden = !s;
    if (!s) return;
    const v = this.scene.view(), z = this.scene.cameras.main.zoom;
    if (hint.textContent !== s.text) hint.textContent = s.text;
    hint.style.transform = `translate(${Math.round((s.x - v.x) * z)}px,${Math.round((s.y - v.y) * z)}px) translate(-50%,-100%)`;
  }
  // Giver ventetiden i millisekunder, før knappen virker igen.
  use(s, fresh) {
    const { state, scene } = this;
    scene.turn(s.x - state.x, s.y + 12 - state.y);
    if (s.do === 'drink') { state.water = Math.min(100, state.water + 20); Sound.play('drink'); scene.sparks.bitCrystal.explode(6, s.x, s.y + 6); this.draw(); Save.touch(); return 550; }
    if (s.do === 'cook') { state.bag.meat--; state.bag.cooked++; Sound.play('sizzle'); scene.sparks.bitFire.explode(8, s.x, s.y + 8); scene.cooked(); return 900; }
    if (fresh) this.sleep();
    return 900;
  }
  sleep() {
    const { state, scene } = this, night = scene.night, late = state.time >= .55;
    if (night.nearest(220)) return this.say('Du kan ikke sove med fjender så tæt på');
    if (!late && state.rest > 85) return this.say('Du er ikke træt endnu');
    const home = this.indoors();
    if (scene.builder.on) scene.builder.toggle();
    scene.leaving = true; scene.cameras.main.fadeOut(700); Sound.play('dusk');
    scene.time.delayedCall(850, () => {
      scene.leaving = false;
      if (night.fainting) return;
      const part = late ? 1 - state.time : .18, sec = part * NIGHT.day, up = (k, n, most) => { state[k] = Math.min(most, state[k] + n); };
      for (const k of ['food', 'water']) state[k] = Math.max(Math.min(state[k], 8), state[k] - NEEDS[k].rate * sec * (home ? .4 : .6));
      up('rest', late ? (home ? 100 : 60) : home ? 50 : 30, 100);
      up('mana', late ? (home ? 100 : 50) : home ? 30 : 15, RULES.mana);
      if (state.food > 8 && state.water > 8) up('hp', late ? (home ? 60 : 25) : home ? 20 : 8, NIGHT.hp);
      if (late) { state.day++; state.time = 0; night.phase = 'day'; } else state.time = Math.min(.999, state.time + part);
      for (const t of scene.gather) if (t.gone) t.gone -= sec * 1000; // det gror, mens man sover
      night.settle(); scene.life.settle(); this.draw(); night.draw(); scene.belt.changed(); Save.touch();
      scene.cameras.main.fadeIn(900);
      if (late) Sound.play('dawn');
      this.say(home ? (late ? `Godmorgen. Du sov trygt i dit hus. Dag ${state.day}` : 'Du tog en god lur i dit hus') : (late ? 'Du sov uroligt under åben himmel. I et lukket hus sover du bedre' : 'Du hvilede dig lidt. I et lukket hus sover du bedre'), 5000);
    });
  }
}
