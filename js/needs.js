// Sult, tørst, træthed, kulde og sygdom, og det man gør ved dem: spise, drikke, stege, sove og bruge urter. Alle satser er pr. sekund, og et døgn er 480 sekunder.
const NEEDS = {
  food: { name: 'mad', rate: .09, empty: .22, low: ['Du er sulten. Find bær, eller gå på jagt', 'Du sulter og mister liv'] },
  water: { name: 'vand', rate: .13, empty: .35, low: ['Du er tørstig. Gå hen til en sø og drik', 'Du er ved at tørste ihjel'] },
  warm: { name: 'varme', rate: 0, empty: .3, low: ['Du fryser. Find et bål eller et hus', 'Du er ved at fryse ihjel'] },
  rest: { name: 'hvile', rate: .125, empty: 0, low: ['Du er træt. Byg en seng, og sov', 'Du er udmattet og kan næsten ikke gå'] },
};
// raw: rå svampe er giftige, og man bliver altid syg af dem.
const MEALS = {
  blue: { hp: -12, raw: true }, red: { hp: -12, raw: true }, edible: { hp: -8, food: 4, raw: true }, toxic: { hp: -45, raw: true }, berry: { food: 6, water: 4 },
  meat: { food: 8, hp: -8 }, cooked: { food: 34, hp: 4 }, fried: { food: 20, hp: 3 }, manabrew: { mana: 45, water: 8 }, lifebrew: { hp: 12, water: 8 }, elixir: { hp: 30, water: 8 },
};
// Det, man kan lave ved et bål. Det gælder alle bål, også dem i lejrene.
const RECIPES = [
  { get: 'cooked', use: { meat: 1 }, text: 'Mætter godt' }, { get: 'fried', use: { edible: 2 }, text: 'Mætter' },
  { get: 'manabrew', use: { blue: 1 }, text: 'Giver mana' }, { get: 'lifebrew', use: { red: 3 }, text: 'Giver lidt liv' },
  { get: 'elixir', use: { toxic: 2, herb: 1 }, text: 'Giver 30 liv' },
];
// Kulde og træthed mærkes gradvist, så snart bjælken er under from. walk: hvor meget langsommere man højst går.
// Så langt kan man se (pixels i verdenen), når man er frisk, og når man er helt udmattet eller forfrossen.
const WEAR = { from: 85, walk: { rest: .42, warm: .38 }, far: 620, short: 120 };
const HOME = { most: 140, heal: 3, hunger: .6 }; // inde i et lukket hus heler man hurtigere og bliver langsommere sulten

// Kulde: hvor meget varme man vinder eller mister pr. sekund. Kappen holder på varmen.
const HEAT = { forest: [.5, -.16], wilds: [.5, -.16], grotto: [-.25, -.25], cave: [-.12, -.12], frost: [-.3, -.55], fire: 2.5, near: 58, cloak: [1, .5, .25] };
const CLOAK = [5, 10], CLOAKS = ['', 'skindkappe', 'vinterkappe'];
// Sygdomme går over af sig selv efter et stykke tid (sekunder), hurtigere hjemme, eller med en urt.
const ILLS = {
  wound: { name: 'Betændt sår', time: 600, got: 'Dit sår er betændt. Du heler ikke, før det er væk. En urt hjælper', done: 'Dit sår er helet' },
  belly: { name: 'Ondt i maven', time: 240, got: 'Du har fået ondt i maven. Du bliver hurtigt sulten og tørstig. En urt hjælper', done: 'Din mave har det godt igen' },
  cold: { name: 'Forkølet', time: 480, got: 'Du er blevet forkølet. Hold dig varm, og hvil dig. En urt hjælper', done: 'Du er ikke forkølet mere' },
};
// Så mange døgn holder maden sig frisk i tasken. I en kiste går det fire gange så langsomt.
const FRESH = { berry: 2, meat: 1, cooked: 3, edible: 2, fried: 3 }, ROTTEN = 1.6, COOL = .25;

class Needs {
  constructor(scene, state, say) {
    Object.assign(this, { scene, state, say, home: false, next: 0, told: {} });
    const $ = id => document.getElementById(id);
    this.ui = { row: $('needs'), hint: $('hint'), home: $('home'), ills: $('ills'), frost: $('frost'), chest: $('chest'), cook: $('cook') };
    for (const b of this.ui.ills.children) b.onclick = () => { b.blur(); if (this.state.playing) this.say(`${ILLS[b.dataset.k].name}: ${b.dataset.k === 'cold' ? 'du bliver hurtigt træt. Hold dig varm' : b.dataset.k === 'belly' ? 'du bliver hurtigt sulten og tørstig' : 'du heler ikke'}. ${this.state.bag.herb ? 'Tryk på urten i tasken' : 'Find en urt med hvide blomster'}`, 4500); };
    this.chestUi();
    const { cook } = this.ui; cook.querySelector('#cookbye').onclick = () => this.stopCook(); cook.onclick = e => { if (e.target === cook) this.stopCook(); };
    addEventListener('keydown', e => { if (!cook.hidden && !e.repeat && (e.code === 'Escape' || e.code === 'KeyE')) this.stopCook(); });
  }
  load(data) {
    for (const k of Object.keys(NEEDS)) { const v = data?.[k]; this.state[k] = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 100; }
    const pos = v => Number.isFinite(+v) ? Math.max(0, +v) : 0;
    this.state.ill = Object.fromEntries(Object.keys(ILLS).map(k => [k, Math.min(ILLS[k].time, pos(data?.ill?.[k]))]));
    this.state.age = Object.fromEntries(Object.keys(FRESH).map(k => [k, pos(data?.age?.[k])]));
    this.state.cloak = [1, 2].includes(data?.cloak) ? data.cloak : 0;
    this.ui.cook.hidden = true; this.sure = null;
    this.chilled = 0; this.fire = false; this.shut();
    this.told = {}; this.home = false; this.next = 0; this.shown = ''; this.draw();
  }
  save() { const cut = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.round(v * 1000) / 1000])); return { ill: cut(this.state.ill), age: cut(this.state.age), cloak: this.state.cloak, ...Object.fromEntries(Object.keys(NEEDS).map(k => [k, Math.round(this.state[k] * 10) / 10])) }; }
  draw() {
    const { state } = this, shown = Object.keys(NEEDS).map(k => Math.ceil(state[k])).join() + this.home + Object.keys(ILLS).map(k => +(state.ill[k] > 0));
    if (shown === this.shown) return;
    this.shown = shown;
    for (const d of this.ui.row.children) {
      const k = d.dataset.k; if (!k) continue;
      const v = Math.ceil(state[k]);
      d.querySelector('i').style.width = v + '%'; d.classList.toggle('low', v <= 25);
      d.setAttribute('aria-label', `${NEEDS[k].name}: ${v} af 100`);
    }
    this.ui.home.hidden = !this.home;
    for (const b of this.ui.ills.children) b.hidden = !(state.ill[b.dataset.k] > 0);
    this.ui.frost.style.opacity = Math.max(0, Math.min(1, (35 - state.warm) / 35));
  }

  // 0, når man er frisk og varm, og op til 1, når bjælken er tom.
  worn(k) { return Math.max(0, Math.min(1, (WEAR.from - this.state[k]) / WEAR.from)); }
  // Hvor langt man kan se. Er man både træt og kold, lægges det sammen.
  get blur() { return 1 - (1 - this.worn('rest') * .9) * (1 - this.worn('warm') * .9); }
  get sight() { return WEAR.far + (WEAR.short - WEAR.far) * Math.min(1, this.blur / .9); }
  // Mørket kommer af træthed, den hvide tåge af kulde.
  veil() {
    const { veil, x, y } = this.shade(), k = this.blur, tired = this.worn('rest'), cold = this.worn('warm'), c = cold / (cold + tired || 1);
    veil.setVisible(k > .01);
    if (k <= .01) return;
    const mix = (a, b) => Math.round(a + (b - a) * c);
    veil.setPosition(x, y).setScale(this.sight / 45).setAlpha(Math.min(.97, k * 2.4)).setTint(mix(10, 176) << 16 | mix(9, 205) << 8 | mix(30, 226));
  }
  shade() { this.fog ||= this.scene.add.image(0, 0, 'veil').setDepth(5400); return { veil: this.fog, x: this.state.x, y: this.state.y - 10 }; }

  // Hvor meget sult, tørst og træthed sinker en, og hvor godt man heler.
  get speed() { const s = this.state; return Math.max(.4, (s.food < 20 ? .85 : 1) * (s.water < 20 ? .85 : 1) * (1 - this.worn('rest') * WEAR.walk.rest) * (1 - this.worn('warm') * WEAR.walk.warm) * (s.ill.cold > 0 || s.ill.wound > 0 ? .92 : 1)); }
  get heal() { const s = this.state; return s.food < 25 || s.water < 25 || s.warm < 20 || s.ill.wound > 0 || s.ill.belly > 0 ? 0 : (s.ill.cold > 0 ? .5 : 1) * (this.home ? HOME.heal : 1) * (s.food > 70 && s.water > 70 ? 1.5 : 1); }
  get mana() { const r = this.state.rest; return (r <= 0 ? .2 : r < 25 ? .5 : 1) * (this.state.ill.cold > 0 ? .6 : 1); }

  // Et hus er et rum, der er helt lukket af vægge og døre.
  indoors(x = this.state.x, y = this.state.y - 2) {
    const top = this.scene.builder.top, wall = (a, b) => { const p = top.get(a + ',' + b); return !!p && !!PIECES[p.k].joins; };
    this.hearth = false;
    const sx = Math.floor(x / T), sy = Math.floor(y / T), seen = new Set([sx + ',' + sy]), q = [[sx, sy]];
    if (wall(sx, sy)) return this.home;
    while (q.length) {
      const [a, b] = q.pop();
      for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
        const k = c + ',' + d;
        if (seen.has(k) || wall(c, d)) continue;
        if (top.get(k)?.k === 'hearth') this.hearth = true;
        if (seen.size >= HOME.most) return false;
        seen.add(k); q.push([c, d]);
      }
    }
    return true;
  }

  // Et bål varmer, når man står ved det. Inde i et hus varmer det hele rummet.
  byFire() {
    const { x, y } = this.state, by = (a, b) => Math.hypot(a - x, b - y) < HEAT.near;
    if (this.home && this.hearth) return true;
    for (const b of this.scene.builder.top.values()) if (b.k === 'hearth' && by(b.tx * T + 8, b.ty * T + 12)) return true;
    return this.scene.flicker.some(o => by(o.x, o.y));
  }
  get heat() {
    const { area, time, cloak } = this.state, base = HEAT[area][time >= NIGHT.dusk && time < NIGHT.dawn ? 1 : 0];
    if (this.fire) return HEAT.fire;
    if (base > 0) return base;
    if (this.home && area !== 'frost' && area !== 'grotto') return .15;
    return base * HEAT.cloak[cloak] * (this.home ? .2 : 1);
  }
  fall(k) {
    const { ill } = this.state, was = ill[k] > 0;
    ill[k] = ILLS[k].time;
    if (!was) { this.say(ILLS[k].got, 6000); Sound.play('no'); }
    this.draw(); Save.touch();
  }
  heals(sec) {
    const { ill, warm } = this.state;
    for (const k of Object.keys(ILLS)) if (ill[k] > 0 && (k !== 'cold' || warm >= 40)) {
      ill[k] = Math.max(0, ill[k] - sec * (this.home ? 2 : 1));
      if (!ill[k]) { this.say(ILLS[k].done, 3500); Save.touch(); }
    }
  }
  recover() { for (const k of Object.keys(ILLS)) this.state.ill[k] = 0; this.state.warm = Math.max(this.state.warm, 70); this.chilled = 0; }
  cure() {
    const { state, scene } = this, k = Object.keys(ILLS).find(k => state.ill[k] > 0);
    if (!state.playing || scene.night.fainting || scene.leaving) return;
    if (!state.bag.herb) return this.say('Du har ingen urter. De har hvide blomster');
    if (!k) return this.say('Du er ikke syg. Gem urten, til du får brug for den', 3000);
    state.bag.herb--; state.ill[k] = 0; Sound.play('sprout'); scene.sparks.bitGreen.explode(14, state.x, state.y - 10);
    this.say(ILLS[k].done, 3000); this.draw(); scene.belt.changed();
  }
  // Skind bliver til en kappe, der holder på varmen.
  sew() {
    const { state, scene } = this, n = CLOAK[state.cloak];
    if (!state.playing || scene.night.fainting || scene.leaving) return;
    if (!n) return this.say('Du har allerede den varmeste kappe');
    if (state.bag.pelt < n) return this.say(`En ${CLOAKS[state.cloak + 1]} koster ${n} skind. Du har ${state.bag.pelt}`, 3000);
    state.bag.pelt -= n; state.cloak++; Sound.play('craft');
    this.say(state.cloak === 1 ? 'Du har syet en skindkappe. Nu fryser du kun halvt så hurtigt' : 'Du har syet en vinterkappe. Nu kan du klare dig længe på Frostsletten', 5000);
    scene.belt.changed();
  }

  // Maden bliver ældre. Gammel mad kan man få ondt i maven af, og til sidst må den smides ud.
  older(days, box) {
    const has = box ? box.has : this.state.bag, age = box ? box.age : this.state.age, gone = [];
    let turned = false;
    for (const k of Object.keys(FRESH)) {
      if (!has[k]) { age[k] = 0; continue; }
      const was = age[k] || 0; age[k] = was + days / FRESH[k] * (box ? COOL : 1);
      if (was < 1 && age[k] >= 1) turned = true;
      if (age[k] >= ROTTEN) { has[k] = 0; age[k] = 0; gone.push({ berry: 'bær', meat: 'rå kød', cooked: 'stegte kød', edible: 'spisesvampe', fried: 'stegte svampe' }[k]); }
    }
    if (box) return;
    if (gone.length) this.say(`Dine ${gone.join(' og ')} er rådnet, og du smed det væk`.replace('Dine rå', 'Dit rå').replace('Dine stegte kød', 'Dit stegte kød'), 5000);
    else if (turned) this.say('Noget af din mad er ved at blive dårlig. I en kiste holder den længere', 5000);
    if (gone.length || turned) this.scene.belt.changed();
  }
  // Ny mad blandes med den, man har, så alderen bliver et gennemsnit.
  mix(has, age, k, n, old) { if (FRESH[k]) age[k] = ((age[k] || 0) * has[k] + old * n) / (has[k] + n); }
  stale(k, age = this.state.age) { return !!FRESH[k] && age[k] >= 1; }

  // Kisten: tryk på en ting for at flytte den.
  chestUi() {
    const { chest } = this.ui, one = q => chest.querySelector(q);
    this.lot = Infinity;
    for (const b of one('#lots').children) b.onclick = () => { this.lot = +b.dataset.n || Infinity; this.drawChest(); };
    one('#shut').onclick = () => this.shut();
    addEventListener('keydown', e => { if (!chest.hidden && !e.repeat && (e.code === 'Escape' || e.code === 'KeyE')) this.shut(); });
    chest.onclick = e => { if (e.target === chest) this.shut(); };
  }
  open(b) {
    const { state } = this, now = state.day + state.time;
    b.box ||= { has: {}, age: {}, at: now };
    this.older(Math.max(0, now - b.box.at), b.box); b.box.at = now;
    this.box = b.box; state.playing = false; this.ui.chest.hidden = false; Sound.play('place');
    this.drawChest(); this.ui.chest.querySelector('#shut').focus();
  }
  shut() { if (this.ui.chest.hidden) return; this.ui.chest.hidden = true; this.box = null; this.state.playing = true; document.activeElement?.blur(); this.scene.belt.changed(); }
  drawChest() {
    const { chest } = this.ui, { bag, age } = this.state, { box } = this;
    for (const b of chest.querySelector('#lots').children) b.setAttribute('aria-pressed', (+b.dataset.n || Infinity) === this.lot);
    for (const [id, has, old, to, toOld] of [['#inbox', box.has, box.age, bag, age], ['#inbag', bag, age, box.has, box.age]]) {
      const list = chest.querySelector(id), rows = Object.keys(bag).filter(k => has[k] > 0);
      list.replaceChildren(...rows.map(k => {
        const b = document.createElement('button'), img = new Image(), n = document.createElement('span');
        img.src = this.scene.icon('item_' + k); img.alt = ''; n.textContent = has[k]; b.append(img, n); b.classList.toggle('stale', this.stale(k, old));
        b.setAttribute('aria-label', `Flyt ${this.scene.items[k]}: ${has[k]}`); b.title = this.scene.items[k];
        b.onclick = () => { const m = Math.min(this.lot, has[k]); to[k] ||= 0; this.mix(to, toOld, k, m, old[k] || 0); to[k] += m; has[k] -= m; Sound.play('pick'); this.drawChest(); Save.touch(); };
        return b;
      }));
      if (!rows.length) list.textContent = id === '#inbox' ? 'Kisten er tom' : 'Tasken er tom';
    }
  }

  update(dt) {
    const { state, scene } = this;
    if ((this.next -= dt) <= 0) { this.next = .5; this.home = this.indoors(); this.fire = this.byFire(); }
    let loss = 0;
    const { ill } = state, tired = { food: ill.belly > 0 ? 2 : 1, water: ill.belly > 0 ? 2 : 1, rest: ill.cold > 0 ? 1.7 : 1 };
    state.warm = Math.min(100, state.warm + this.heat * dt);
    // Fryser man længe nok, bliver man forkølet.
    this.chilled = state.warm < 20 ? this.chilled + dt : Math.max(0, this.chilled - dt);
    if (this.chilled > 40) { this.chilled = 0; if (!ill.cold) this.fall('cold'); else ill.cold = ILLS.cold.time; }
    this.heals(dt); this.older(dt / NIGHT.day);
    if (ill.wound > 0 && state.hp > 20) state.hp -= .05 * dt;
    for (const [k, n] of Object.entries(NEEDS)) {
      state[k] = Math.max(0, state[k] - n.rate * dt * (this.home ? HOME.hunger : 1) * (tired[k] || 1));
      const level = state[k] <= 0 ? 2 : state[k] < 25 ? 1 : 0;
      if (level > (this.told[k] || 0)) { this.say(n.low[level - 1], 4500); Sound.play('no'); }
      this.told[k] = level;
      if (!state[k]) loss += n.empty;
    }
    this.draw();
    if (loss) { state.hp = Math.max(0, state.hp - loss * dt); if (state.hp <= 0) scene.night.faint(state.warm <= 0 ? 'kulde' : state.water <= 0 ? 'tørst' : 'sult'); }
  }

  eat(k) {
    const { state, scene } = this, m = MEALS[k];
    if (!state.playing || scene.night.fainting || scene.leaving) return;
    const none = { manabrew: 'Du har ingen manabryg. Kog den af en blå svamp ved et bål', lifebrew: 'Du har ingen livsbryg. Kog den af tre røde svampe ved et bål', elixir: 'Du har ingen eliksir. Bryg den af to giftsvampe og en urt ved et bål', fried: 'Du har ingen stegte svampe', berry: 'Du har ingen bær', meat: 'Du har intet kød', cooked: 'Du har intet stegt kød' };
    if (!state.bag[k]) return this.say(none[k]);
    if (k === 'manabrew' && state.mana > RULES.mana - 1) return this.say('Din mana er fuld');
    if ((k === 'lifebrew' || k === 'elixir') && state.hp > NIGHT.hp - 1) return this.say('Du har fuldt liv');
    if (m.food && !m.raw && state.food > 96) return this.say('Du er mæt');
    // Et tryk ved et uheld skal ikke gøre en syg, så man skal trykke to gange.
    if (m.raw && !(this.sure?.k === k && performance.now() - this.sure.at < 5000)) { this.sure = { k, at: performance.now() }; Sound.play('no'); return this.say(k === 'toxic' ? 'Giftsvampen er livsfarlig. Brug den til eliksir ved et bål. Tryk igen for at spise den alligevel' : 'Rå svampe er giftige. Tilbered den ved et bål. Tryk igen for at spise den alligevel', 5000); }
    this.sure = null;
    if (k === 'meat' && state.hp <= 15) return this.say('Du er for svag til at spise råt kød. Steg det ved et bål');
    const bad = this.stale(k);
    state.bag[k]--; Sound.play('eat');
    state.mana = Math.min(RULES.mana, state.mana + (m.mana || 0)); state.hp = Math.max(0, Math.min(NIGHT.hp, state.hp + (m.hp || 0)));
    state.food = Math.min(100, state.food + (m.food || 0)); state.water = Math.min(100, state.water + (m.water || 0));
    if (k === 'meat') this.say('Råt kød er ikke sundt. Steg det ved et bål', 3500);
    if (m.raw || Math.random() < (bad ? .8 : k === 'meat' ? .5 : 0)) this.fall('belly');
    scene.sparks[k === 'manabrew' || k === 'elixir' ? 'bitCrystal' : 'bitLeaf'].explode(10, state.x, state.y - 14);
    this.draw(); scene.night.draw(); scene.belt.changed();
    if (state.hp <= 0) scene.night.faint('en giftig svamp');
  }
  // Tasten F: spis det bedste, man har.
  meal() {
    const { bag, food } = this.state, k = food > 60 && bag.berry ? 'berry' : bag.fried && (food > 75 || !bag.cooked) ? 'fried' : bag.cooked ? 'cooked' : bag.berry ? 'berry' : bag.meat ? 'meat' : 'cooked';
    this.eat(k);
  }

  // Det, handlingsknappen kan bruges til lige her: et bål, en seng eller en sø.
  spot(t) {
    const { state, scene } = this, night = scene.night;
    // Ved et bål i en lejr kan man stege kød, så længe ingen har opdaget en.
    if (night.foes.some(f => f.hunts && !f.asleep && Math.hypot(f.x - state.x, f.y - state.y) < 110)) return null;
    const sneak = !!night.nearest(110);
    let best = null, d = 30;
    const shrooms = ['edible', 'blue', 'red', 'toxic'].some(k => state.bag[k] > 0), fires = state.bag.meat > 0 || shrooms, cook = shrooms ? { do: 'kitchen', text: 'Lav mad' } : { do: 'cook', text: 'Steg kød' };
    if (fires) for (const o of scene.flicker) { const m = Math.hypot(o.x - state.x, o.y - state.y); if (m < d) { d = m; best = { ...cook, x: o.x, y: o.y - 20 }; } }
    for (const b of scene.builder.top.values()) {
      if (!(sneak ? ['hearth'] : ['hearth', 'bed', 'chest']).includes(b.k)) continue;
      const x = b.tx * T + 8, y = b.ty * T + 10, m = Math.hypot(x - state.x, y - state.y);
      if (m < d && (b.k !== 'hearth' || fires)) { d = m; best = { b, x, ...{ bed: { do: 'sleep', y: y - 24, text: 'Sov' }, hearth: { ...cook, y: y - 18 }, chest: { do: 'open', y: y - 12, text: 'Åbn kiste' } }[b.k] }; }
    }
    const talk = scene.folk.close();
    if (talk) { const m = Math.hypot(talk.x - state.x, talk.y - state.y); if (!best || m < d) { d = m; best = { do: 'talk', f: talk, x: talk.x, y: talk.y - (talk.tall || 16) - 8, text: 'Tal' }; } }
    if (best && !(t && Math.hypot(t.x - state.x, t.y - state.y) < d - 6)) return best;
    if (sneak || state.water > 96 || (t && state.water > 30) || (state.tool === 'bow' && scene.life.nearest(165))) return null;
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
    if (s.do === 'talk') { if (fresh) scene.folk.open(s.f); return 400; }
    if (s.do === 'kitchen') { if (fresh) this.kitchen(s); return 400; }
    if (s.do === 'open') { if (fresh) this.open(s.b); return 400; }
    if (s.do === 'cook') { this.mix(state.bag, state.age, 'cooked', 1, this.stale('meat') ? .8 : 0); state.bag.meat--; state.bag.cooked++; Sound.play('sizzle'); scene.sparks.bitFire.explode(8, s.x, s.y + 8); scene.cooked(); return 900; }
    if (fresh) this.sleep();
    return 900;
  }
  // host: navnet på de venner, man sover hos.
  // Køkkenet ved bålet: hvert tryk laver én ting.
  kitchen(s) { this.state.playing = false; this.ui.cook.hidden = false; this.pot = s; Sound.play('place'); this.drawCook(); this.ui.cook.querySelector('#cookbye').focus(); }
  stopCook() { if (this.ui.cook.hidden) return; this.ui.cook.hidden = true; this.state.playing = true; document.activeElement?.blur(); this.scene.belt.changed(); }
  drawCook() {
    const { scene, state } = this, { items } = scene, pic = (k, n) => { const s = document.createElement('span'), i = new Image(); i.src = scene.icon('item_' + k); i.alt = items[k]; s.append(...(n ? [`${state.bag[k]}/${n}`] : []), i); return s; };
    this.ui.cook.querySelector('#recipes').replaceChildren(...RECIPES.map(r => {
      const b = document.createElement('button'), top = document.createElement('span'), what = document.createElement('small'); top.className = 'deal';
      const name = document.createElement('b'); name.textContent = items[r.get]; top.append(pic(r.get), name, ...Object.entries(r.use).map(([k, n]) => pic(k, n)));
      what.textContent = `${r.text}${state.bag[r.get] ? `. Du har ${state.bag[r.get]}` : ''}`; b.append(top, what);
      b.disabled = Object.entries(r.use).some(([k, n]) => state.bag[k] < n); b.dataset.k = r.get;
      b.setAttribute('aria-label', `Lav ${items[r.get].toLowerCase()} af ${Object.entries(r.use).map(([k, n]) => `${n} ${items[k].toLowerCase()}`).join(' og ')}`);
      b.onclick = () => {
        const old = Object.keys(r.use).some(k => this.stale(k)) ? .8 : 0;
        this.mix(state.bag, state.age, r.get, 1, old); for (const [k, n] of Object.entries(r.use)) state.bag[k] -= n; state.bag[r.get]++;
        Sound.play('sizzle'); scene.sparks.bitFire.explode(8, this.pot.x, this.pot.y + 8); scene.cooked(r.get); this.drawCook(); (this.ui.cook.querySelector(`[data-k=${r.get}]:enabled`) || this.ui.cook.querySelector('#cookbye')).focus();
      };
      return b;
    }));
  }
  sleep(host = '') {
    const { state, scene } = this, night = scene.night, late = state.time >= .55;
    if (night.nearest(220)) return this.say('Du kan ikke sove med fjender så tæt på');
    if (!late && state.rest > 85) return this.say('Du er ikke træt endnu');
    const home = !!host || this.indoors(), band = !host && late && state.time < .88 ? scene.folk.plot() : null; // natten kan blive afbrudt
    if (scene.builder.on) scene.builder.toggle();
    scene.leaving = true; scene.cameras.main.fadeOut(700); Sound.play('dusk');
    scene.time.delayedCall(850, () => {
      scene.leaving = false;
      if (night.fainting) return;
      const part = band ? Math.max(.02, .78 - state.time) : late ? 1 - state.time : .18, sec = part * NIGHT.day, up = (k, n, most) => { state[k] = Math.min(most, state[k] + n); };
      for (const k of ['food', 'water']) state[k] = Math.max(Math.min(state[k], 8), state[k] - NEEDS[k].rate * sec * (home ? .4 : .6));
      up('rest', band ? 30 : late ? (home ? 100 : 60) : home ? 50 : 30, 100);
      up('mana', band ? 20 : late ? (home ? 100 : 50) : home ? 30 : 15, RULES.mana);
      if (state.food > 8 && state.water > 8) up('hp', (band ? 10 : late ? (home ? 60 : 25) : home ? 20 : 8) * (state.ill.wound > 0 ? .3 : 1), NIGHT.hp);
      if (band) { state.time += part; night.phase = 'night'; }
      else if (late) { state.day++; state.time = 0; night.phase = 'day'; scene.folk.dawn(); } else state.time = Math.min(.999, state.time + part);
      // Varmen følger stedet: hjemme eller ved et bål holder man den, ude i kulden gør man ikke.
      this.home = home; this.fire = !!host || this.byFire();
      state.warm = Math.max(5, Math.min(100, state.warm + this.heat * sec * .5));
      if (state.warm < 20) this.fall('cold');
      this.heals(sec); this.older(part);
      for (const t of scene.gather) if (t.gone) t.gone -= sec * 1000; // det gror, mens man sover
      night.settle(); scene.life.settle(); this.draw(); night.draw(); scene.belt.changed(); Save.touch();
      scene.cameras.main.fadeIn(900);
      if (band) { scene.folk.raid(band); return this.say(`Du vågner ved et horn. ${RACES[band.c.kind].many} er på vej mod dit hus`, 6000); }
      if (late) Sound.play('dawn');
      if (state.warm < 20) this.say('Du frøs hele natten og er blevet forkølet. Sov i et hus eller ved et bål', 6000);
      else if (host) this.say(late ? `Godmorgen. Du sov trygt hos ${host}. Dag ${state.day}` : `Du tog en god lur hos ${host}`, 5000);
      else this.say(home ? (late ? `Godmorgen. Du sov trygt i dit hus. Dag ${state.day}` : 'Du tog en god lur i dit hus') : (late ? 'Du sov uroligt under åben himmel. I et lukket hus sover du bedre' : 'Du hvilede dig lidt. I et lukket hus sover du bedre'), 5000);
    });
  }
}
