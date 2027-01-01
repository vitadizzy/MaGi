// Lejrene husker, hvad man gør. Hver lejr har et tal fra -100 (fjende) til 100 (ven), og det styrer, hvordan de opfører sig.
const FOLK = {
  enemy: -30, friend: 60, raid: -50,                 // under enemy angriber de, over friend er man ven, under raid kan de angribe huset
  sworn: 66, fade: 1,                                // så gode venner er man efter prøven, og så meget glemmer de hver dag en, der ikke er ven endnu
  hit: -12, kill: -30, kin: -6, rivals: 5, trespass: -5, attack: -45, trade: 1, stolen: 1,
  calm: 3,                                           // så meget vrede glemmer de for hvert døgn
  patience: 6, guest: 45, near: 78,                  // sekunder, før de mister tålmodigheden, og hvor tæt på lejren man skal være
  gifts: 7, trades: 2, most: 5,                     // højst pr. døgn: hvor glade gaver gør dem, bytter for en fremmed og for en ven
  rest: 3, chance: .4, party: 4, siege: 100, home: 650, // angreb på huset: dage imellem, chance pr. nat, hvor mange, sekunder, og hvor tæt på huset man skal være
};
// test: det, de vil have samlet, før de stoler på en. Først når de har fået det, bliver man venner. Menneskene er venner fra begyndelsen.
const RACES = {
  human: { name: 'Bopladsen', village: 'Menneskelandsbyen', town: 'Menneskebyen', one: 'Mennesket', many: 'Menneskene', friend: 40, gifts: 24, trade: 3, likes: { cooked: 6, herb: 6, pelt: 5, meat: 4, berry: 2, fried: 4, red: 1 },
    deals: [{ give: { stone: 20 }, get: { cooked: 1 } }, { give: { pelt: 2 }, get: { cooked: 2 } }, { give: { cooked: 3 }, get: { herb: 2 } }, { give: { berry: 8 }, get: { wood: 8 } }] },
  goblin: { name: 'Goblinlejren', village: 'Goblinlandsbyen', town: 'Goblinbyen', one: 'Goblinen', many: 'Goblingerne', likes: { cooked: 2, fried: 2, meat: 1, berry: .2, red: .2, crystal: 5 }, test: { crystal: 3, cooked: 8 },
    deals: [{ give: { cooked: 1 }, get: { herb: 1 } }, { give: { berry: 6 }, get: { stone: 10 } }, { give: { cooked: 2 }, get: { blue: 1 }, friend: true }, { give: { wood: 20 }, get: { berry: 4 } }] },
  orc: { name: 'Orklejren', village: 'Orklandsbyen', town: 'Orkbyen', one: 'Orken', many: 'Orkerne', likes: { cooked: 2, meat: 1.5, pelt: 1.5, crystal: 4 }, test: { pelt: 15, elixir: 1 },
    deals: [{ give: { cooked: 2 }, get: { pelt: 3 } }, { give: { meat: 3 }, get: { stone: 15 } }, { give: { pelt: 4 }, get: { crystal: 1 }, friend: true }, { give: { crystal: 1 }, get: { cooked: 3 } }] },
  troll: { name: 'Troldelejren', village: 'Troldelandsbyen', town: 'Troldebyen', one: 'Trolden', many: 'Troldene', likes: { cooked: 1.5, fried: 1.5, meat: 1, red: .3, berry: .1 }, test: { cooked: 12, crystal: 6 },
    deals: [{ give: { cooked: 3 }, get: { stone: 30 } }, { give: { red: 12 }, get: { crystal: 1 } }, { give: { cooked: 6 }, get: { crystal: 3 }, friend: true }] },
};
const WALLS = { door: 26, log: 40, brick: 120, lamp: 20 }; // hvad det, man har bygget, kan holde til. Senge, bål og kister lader de stå

class Folk {
  constructor(scene, state, say) {
    Object.assign(this, { scene, state, say, camps: {}, warn: {}, pass: {}, with: null });
    const $ = id => document.getElementById(id), box = this.box = $('talk');
    this.ui = { name: $('tname'), mood: $('tmood'), bar: $('tbar'), text: $('tsay'), deals: $('deals'), gifts: $('gifts'), war: $('war'), state: $('tstate'), help: $('help'), helps: $('helps'), stay: $('stay'), bye: $('bye') };
    this.ui.bye.onclick = () => this.leave(); this.ui.war.onclick = () => this.attack(); this.ui.stay.onclick = () => this.stay();
    box.onclick = e => { if (e.target === box) this.leave(); };
    addEventListener('keydown', e => { if (!box.hidden && !e.repeat && (e.code === 'Escape' || e.code === 'KeyE')) this.leave(); });
  }
  load(data) {
    this.camps = {}; this.warn = {}; this.pass = {}; if (this.box && !this.box.hidden) { this.box.hidden = true; this.with = null; }
    const n = (v, lo, hi) => Math.max(lo, Math.min(hi, +v || 0));
    for (const [id, c] of Object.entries(data?.folk || {})) if (/^[a-z]+:\d+$/.test(id) && c) this.camps[id] = { rep: n(c.rep, -100, 100), day: n(c.day, 0, 1e6), gifts: n(c.gifts, 0, 99), trades: n(c.trades, 0, 99), raid: n(c.raid, 0, 1e6), met: !!c.met, sworn: c.sworn ?? (+c.rep >= 40) };
    // Den, man var venner med, før det blev sværere, er man stadig venner med.
    for (const c of Object.values(this.camps)) if (c.sworn && c.rep >= 40 && !data.seen) c.rep = Math.max(c.rep, FOLK.sworn);
  }
  save() { return { folk: Object.fromEntries(Object.entries(this.camps).map(([k, c]) => [k, { ...c, rep: Math.round(c.rep * 10) / 10 }])) }; }

  // Er de kommet fra et andet område for at angribe, står området allerede i navnet på lejren.
  id(f) { return f.camp === undefined ? null : typeof f.camp === 'string' ? f.camp : this.state.area + ':' + f.camp; }
  of(id) { return this.camps[id] ||= { rep: 0, day: 0, gifts: 0, trades: 0, raid: 0, met: false, sworn: false }; }
  // Hvor glade de skal være for en, før man er venner.
  bar(id) { return RACES[this.kindOf(id)]?.friend ?? FOLK.friend; }
  side(id, r) { return r <= FOLK.enemy ? -1 : r >= this.bar(id) ? 1 : 0; }
  // -1 fjende, 0 på vagt, 1 ven. Slim, flagermus, isånder og golemmen kan man ikke tale med.
  mood(f) {
    if (!RACES[f.kind] || f.camp === undefined) return -1;
    const id = this.id(f); return this.side(id, this.camps[id]?.rep ?? 0);
  }
  // Den, man må sigte på: dem, der vil en noget ondt, og tyve på flugt.
  fair(f) { return !f.young && (this.hostile(f) || f.hunts || !!(f.flee && f.sack)); }
  hostile(f) { return !f.young && (f.angry > 0 || !!f.siege || this.mood(f) < 0); }
  change(id, n) {
    const c = this.of(id), was = c.rep; c.rep = Math.max(-100, Math.min(RACES[this.kindOf(id)]?.test && !c.sworn ? Math.max(was, this.bar(id) - 1) : 100, was + n));
    const side = r => this.side(id, r);
    if (side(was) !== side(c.rep)) {
      const kind = this.kindOf(id); if (kind) this.say(side(c.rep) > 0 ? `${this.title(id)} er nu venner med dig` : side(c.rep) < 0 ? `${this.title(id)} er nu fjender med dig` : `${this.title(id)} er på vagt, men angriber dig ikke`, 5000);
      if (side(c.rep) > 0) Sound.play('learn');
    }
    Save.touch();
  }
  kindOf(id) { return World.camp(id)?.kind; }
  title(id) { const r = RACES[this.kindOf(id)]; const { colony } = this.scene; return colony.town(id) ? r.town : colony.village(id) ? r.village : r.name; }

  // Man har slået på en af dem. Slægtninge i nærheden hører om det, og deres rivaler synes om det.
  struck(f, dead) {
    const id = this.id(f); if (!id || !RACES[f.kind]) return;
    if (!dead && f.told > 0) return;
    const thief = f.flee && f.sack; // en tyv på flugt må man gerne slå på
    f.told = 4; this.change(id, (dead ? FOLK.kill : FOLK.hit) * (thief ? .25 : 1));
    if (!dead || thief) return;
    World.here.camps.forEach((c, i) => {
      if (i === f.camp || Math.hypot(c.x - f.home.x, c.y - f.home.y) > 1200) return;
      if (c.kind === f.kind) this.change(this.state.area + ':' + i, FOLK.kin); else if (FOES[f.kind].rival.includes(c.kind)) this.change(this.state.area + ':' + i, FOLK.rivals);
    });
  }
  // Et nyt døgn: vreden lægger sig langsomt.
  dawn() { for (const [id, c] of Object.entries(this.camps)) if (c.rep < 0) c.rep = Math.min(0, c.rep + FOLK.calm); else if (c.rep < this.bar(id) && c.day < this.state.day - 1) c.rep = Math.max(0, c.rep - FOLK.fade); }

  // Går man ind i en lejr, der er på vagt, bliver man advaret først.
  watch(dt) {
    const { state, scene } = this;
    for (const k of Object.keys(this.pass)) this.pass[k] = Math.max(0, this.pass[k] - dt);
    World.here.camps.forEach((c, i) => {
      const id = state.area + ':' + i, m = Math.hypot(c.x - state.x, c.y + 10 - state.y), left = this.warn[id] || 0;
      if (m > FOLK.near || this.pass[id] > 0) { if (left) this.warn[id] = Math.max(0, left - dt); return; }
      const folk = scene.night.foes.filter(f => f.camp === i && !f.asleep && Math.hypot(f.x - state.x, f.y - state.y) < 150);
      if (!folk.length || this.mood(folk[0]) !== 0 || folk.some(f => f.angry > 0)) return;
      if (!left) { this.say(`${RACES[c.kind].many} knurrer ad dig. Tal med dem, eller gå din vej`, 3500); Sound.play('roar'); for (const f of folk) f.seen = 1; }
      this.warn[id] = left + dt;
      if (this.warn[id] > FOLK.patience) { this.warn[id] = 0; this.change(id, FOLK.trespass); for (const f of folk) f.angry = 12; this.say(`${RACES[c.kind].many} har mistet tålmodigheden`, 3000); }
    });
  }

  // Den, man kan tale med lige nu.
  close() {
    let best = null, d = 36;
    for (const f of this.scene.night.foes) if (RACES[f.kind] && f.camp !== undefined && !f.asleep && !f.young && !f.siege && !f.flee && !(f.angry > 0) && !(f.hunts && this.mood(f) < 0)) { const m = Math.hypot(f.x - this.state.x, f.y - this.state.y) - (f.reach || 0) / 2; if (m < d) { d = m; best = f; } }
    return best;
  }
  today(id) { const c = this.of(id); if (c.day !== this.state.day) { c.day = this.state.day; c.gifts = 0; c.trades = 0; } return c; }
  open(f) {
    const { state } = this, id = this.id(f), c = this.today(id), r = RACES[f.kind], mood = this.mood(f);
    this.with = { f, id }; state.playing = false; this.box.hidden = false; this.pass[id] = FOLK.guest; this.warn[id] = 0; f.hunts = false;
    this.words(mood < 0 ? `${r.one} ser vredt på dig. En gave kan måske hjælpe` : mood > 0 ? `${r.one} smiler, så alle tænderne kan ses` : c.met ? `${r.one} nikker kort` : `${r.one} snuser til dig og venter`);
    c.met = true; Sound.play('talk'); this.draw(); this.ui.bye.focus(); Save.touch();
  }
  words(t) { this.ui.text.textContent = t; }
  leave() { if (this.box.hidden) return; this.box.hidden = true; if (this.with) this.pass[this.with.id] = FOLK.guest / 2; this.with = null; this.state.playing = true; document.activeElement?.blur(); this.scene.belt.changed(); }
  attack() {
    const { f, id } = this.with; this.leave(); this.pass[id] = 0; this.change(id, FOLK.attack);
    for (const o of this.scene.night.foes) if (o.camp === f.camp) o.angry = 14;
    this.scene.night.shout(f);
  }
  row(what, f) { const s = document.createElement('span'); for (const [k, n] of Object.entries(what)) { const img = new Image(); img.src = this.scene.icon('item_' + k); img.alt = this.scene.items[k]; s.append(String(n), img); } if (f) s.append(f); return s; }
  draw() {
    const { ui, state } = this, { f, id } = this.with, c = this.today(id), r = RACES[f.kind], mood = this.mood(f), colony = this.scene.colony, limit = (mood > 0 ? FOLK.most : FOLK.trades) + (colony.village(id) ? 2 : 0);
    ui.name.textContent = this.title(id); ui.mood.textContent = mood < 0 ? 'Fjender' : mood > 0 ? 'Venner' : 'På vagt';
    ui.bar.firstElementChild.style.width = (c.rep + 100) / 2 + '%'; ui.bar.dataset.mood = mood; ui.war.hidden = mood > 0;
    const button = (inside, label, able, go) => { const b = document.createElement('button'); b.append(inside); b.setAttribute('aria-label', label); b.title = label; b.disabled = !able; b.onclick = go; return b; };
    this.about(id, mood, button);
    const tell = o => Object.entries(o).map(([k, n]) => `${n} ${this.scene.items[k].toLowerCase()}`).join(' og ');
    if (mood < 0) ui.deals.textContent = 'De vil ikke bytte med en fjende';
    else if (c.trades >= limit) ui.deals.textContent = 'De har ikke mere at bytte med i dag';
    else ui.deals.replaceChildren(...r.deals.filter(d => !d.friend || mood > 0).map(d => {
      const s = document.createElement('span'); s.className = 'deal'; const word = t => { const i = document.createElement('i'); i.textContent = t; return i; }, to = word('for'); s.append(word('Få'), this.row(d.get), to, this.row(d.give));
      const spare = colony.can(id, d.get); if (!spare) s.append(word('de mangler selv'));
      return button(s, `Få ${tell(d.get)} for ${tell(d.give)}${spare ? '' : ', men de mangler selv'}`, spare && Object.entries(d.give).every(([k, n]) => state.bag[k] >= n), () => {
        colony.take(id, d.get); colony.gave(id, d.give);
        for (const [k, n] of Object.entries(d.give)) state.bag[k] -= n;
        for (const [k, n] of Object.entries(d.get)) { this.scene.needs.mix(state.bag, state.age, k, n, 0); state.bag[k] += n; }
        c.trades++; this.change(id, r.trade ?? FOLK.trade); Sound.play('craft'); this.words(`${r.one} er tilfreds med handlen`); this.after();
      });
    }));
    const most = r.gifts ?? FOLK.gifts;
    const have = Object.keys(r.likes).filter(k => state.bag[k] > 0);
    if (c.gifts >= most) ui.gifts.textContent = 'De har fået nok gaver i dag. Kom igen i morgen';
    else if (!have.length) ui.gifts.textContent = `De vil gerne have ${Object.keys(r.likes).slice(0, 3).map(k => this.scene.items[k].toLowerCase()).join(', ')}`;
    else ui.gifts.replaceChildren(...have.map(k => button(this.row({ [k]: state.bag[k] }), `Giv 1 ${this.scene.items[k].toLowerCase()}`, true, () => {
      const bad = this.scene.needs.stale(k), n = bad ? 0 : Math.min(r.likes[k], most - c.gifts);
      state.bag[k]--; if (!bad) colony.gave(id, { [k]: 1 }); c.gifts += bad ? 1 : r.likes[k]; this.change(id, n); Sound.play(bad ? 'no' : 'pick');
      this.words(bad ? `${r.one} rynker på næsen. Det var gammelt` : r.likes[k] >= (r.test ? 2 : 5) ? `${r.one} er meget glad for gaven` : `${r.one} tager imod gaven`); this.after();
    })));
  }
  // Hvordan det går i kolonien. Venner kan man hjælpe med at bygge, og man kan sove hos dem.
  about(id, mood, button) {
    const { ui, state } = this, { colony } = this.scene, c = colony.camps[id], need = COLONY.hut; if (!c) return;
    const who = colony.who(id), n = who.filter(w => !w.young).length + c.away, young = who.length + c.away - n;
    ui.state.textContent = `${n} voksne${young ? ` og ${young} ${young > 1 ? 'unger' : 'unge'}` : ''} · ${c.huts} ${c.huts === 1 ? 'hytte' : 'hytter'} · Mad ${Math.floor(c.food)} · Træ ${Math.floor(c.wood)} · Sten ${Math.floor(c.stone)}${c.hunger ? ' · De sulter' : ''}`;
    ui.stay.hidden = mood <= 0; ui.help.hidden = ui.helps.hidden = mood < 0;
    if (mood < 0) return;
    if (!mood) return this.trial(id, button);
    const next = colony.project(id);
    if (!next) { ui.help.textContent = 'Hjælp dem'; ui.helps.textContent = 'De har bygget alt det, der er plads til'; return; }
    const left = Object.fromEntries(['wood', 'stone'].map(k => [k, Math.max(0, Math.ceil((next.cost[k] || 0) - c[k]))]));
    ui.help.textContent = left.wood || left.stone ? `${next.name} mangler ${left.wood ? left.wood + ' træ' : ''}${left.wood && left.stone ? ' og ' : ''}${left.stone ? left.stone + ' sten' : ''}` : `${next.name} er klar til at blive bygget`;
    const done = () => { const up = colony.build(id); if (up) { this.change(id, 5); colony.raise(); } this.words(up ? `${next.done}. ${RACES[c.kind].many} takker dig` : `${RACES[c.kind].many} lægger det til side til at bygge for`); this.after(); };
    if (!left.wood && !left.stone) { ui.helps.replaceChildren(button('Hjælp med at bygge', 'Hjælp med at bygge', true, done)); return; }
    ui.helps.replaceChildren(...['wood', 'stone'].filter(k => left[k]).map(k => { const give = Math.min(left[k], Math.max(1, state.bag[k])); return button(this.row({ [k]: give }), `Giv ${give} ${this.scene.items[k].toLowerCase()}`, state.bag[k] > 0, () => {
      state.bag[k] -= give; colony.gave(id, { [k]: give }); this.change(id, give / 10); Sound.play('craft'); done();
    }); }));
  }
  // Prøven: når de næsten stoler på en, vil de have noget stort, før man bliver venner.
  trial(id, button) {
    const { ui, state } = this, c = this.of(id), r = RACES[this.kindOf(id)], near = c.rep >= this.bar(id) - 1;
    if (!r.test || c.sworn) { ui.help.hidden = ui.helps.hidden = true; return; }
    ui.help.textContent = near ? 'Bevis, at du er en ven' : 'Venskab';
    if (!near) { ui.helps.textContent = 'De stoler ikke på dig endnu. Kom igen flere dage med gaver'; return; }
    ui.helps.replaceChildren(button(this.row(r.test), `Giv ${Object.entries(r.test).map(([k, n]) => `${n} ${this.scene.items[k].toLowerCase()}`).join(' og ')}`, Object.entries(r.test).every(([k, n]) => state.bag[k] >= n), () => {
      for (const [k, n] of Object.entries(r.test)) state.bag[k] -= n;
      this.scene.colony.gave(id, r.test); c.sworn = true; this.change(id, FOLK.sworn - c.rep); this.words(`${r.many} glemmer det aldrig. Nu er I venner`); this.after();
    }));
  }
  stay() {
    const { needs, night } = this.scene, { state } = this, who = RACES[this.with.f.kind].many.toLowerCase();
    if (night.nearest(220)) return this.words('Der er fjender for tæt på til at sove');
    if (state.time < .55 && state.rest > 85) return this.words('Du er ikke træt endnu');
    this.leave(); needs.sleep(who);
  }
  after() { this.scene.belt.changed(); this.draw(); (this.box.contains(document.activeElement) ? document.activeElement : this.ui.bye).focus(); Save.touch(); }

  // Huset er der, hvor sengen, kisten eller bålet står.
  house() {
    const { state, scene } = this; let best = null, d = FOLK.home;
    for (const b of scene.builder.top.values()) if (['bed', 'chest', 'hearth'].includes(b.k)) { const x = b.tx * T + 8, y = b.ty * T + 12, m = Math.hypot(x - state.x, y - state.y) - (b.k === 'bed' ? 60 : 0); if (m < d) { d = m; best = { x, y }; } }
    return best;
  }
  // Er der nogen, der vil angribe huset i nat? Kun lejre, man er blevet rigtig uvenner med, og aldrig troldene.
  plot(luck = Math.random()) {
    const { state, scene } = this, home = this.house();
    if (!home || luck > FOLK.chance) return null;
    const able = World.here.camps.map((c, i) => ({ c, i, id: state.area + ':' + i })).filter(({ c, i, id }) => c.kind !== 'troll' && c.kind !== 'human' && (this.camps[id]?.rep ?? 0) <= FOLK.raid && state.day - (this.camps[id].raid || -9) >= FOLK.rest && scene.night.foes.filter(f => f.camp === i).length > 1);
    // Bor fjenderne i naboområdet, kommer de gennem porten derfra.
    const from = World.here.raids, g = World.here.gates.find(g => g.to === from);
    if (g) World.areas[from].camps.forEach((c, i) => { const id = from + ':' + i, r = this.camps[id]; if (r && c.kind !== 'troll' && c.kind !== 'human' && r.rep <= FOLK.raid && state.day - (r.raid || -9) >= FOLK.rest && scene.colony.adults(id).length > 1) able.push({ c: { kind: c.kind, x: g.x, y: g.y }, i: id, id, away: true }); });
    if (!able.length) return null;
    return { home, ...able.sort((a, b) => this.camps[a.id].rep - this.camps[b.id].rep)[0] };
  }
  // De kommer gående fra deres egen lejr og er først til at se, når de er ved huset.
  raid(p) {
    const { scene, state } = this, night = scene.night, a = Math.atan2(p.c.y - p.home.y, p.c.x - p.home.x), far = Math.min(430, Math.hypot(p.c.x - p.home.x, p.c.y - p.home.y));
    if (p.away) for (const { j } of scene.colony.adults(p.id).slice(0, FOLK.party)) night.spawn(p.c.kind, p.c.x, p.c.y + 30, { id: `${p.id}.${j}`, camp: p.id, x: p.c.x, y: p.c.y + 24 });
    const band = night.foes.filter(f => f.camp === p.i && !f.young).slice(0, FOLK.party);
    // Goblinger går efter kisten, orker efter huset og den, der bor der.
    const chest = [...scene.builder.top.values()].filter(b => b.k === 'chest').map(b => ({ x: b.tx * T + 8, y: b.ty * T + 12 })).sort((a, b) => Math.hypot(a.x - p.home.x, a.y - p.home.y) - Math.hypot(b.x - p.home.x, b.y - p.home.y))[0];
    const goal = p.c.kind === 'goblin' && chest && Math.hypot(chest.x - p.home.x, chest.y - p.home.y) < 300 ? chest : p.home;
    band.forEach((f, i) => {
      let at = null;
      for (let t = 0; t < 14 && !at; t++) { const b = a + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * .25, x = p.home.x + Math.cos(b) * far + i * 16, y = p.home.y + Math.sin(b) * far; if (Math.hypot(x - state.x, y - state.y) > 240) at = night.clearSpot({ x, y, kind: f.kind }); }
      if (at) { f.x = at.x; f.y = at.y; }
      Object.assign(f, { siege: { ...goal, left: FOLK.siege }, angry: 0, prey: null, rival: null, raid: null, flee: false, back: false, full: 0, stuck: 0 });
    });
    this.of(p.id).raid = state.day; Sound.play('horn'); this.say(`${RACES[p.c.kind].many} er på vej for at angribe dit hus`, 6000); Save.touch();
  }
  // Slår på en væg eller en dør, der er i vejen. Giver true, hvis der var noget at slå på.
  smash(f, a) {
    const { builder, sparks } = this.scene;
    for (const r of [14, 20, 8]) {
      const tx = Math.floor((f.x + Math.cos(a) * r) / T), ty = Math.floor((f.y - 2 + Math.sin(a) * r) / T), key = tx + ',' + ty, b = builder.top.get(key);
      if (!b || !WALLS[b.k]) continue;
      if (f.cool > 0) return true;
      f.cool = f.wait; b.worn = (b.worn || 0) + f.hurt * .5; b.img.setTint(0xffb0b0); this.scene.time.delayedCall(120, () => builder.top.get(key) === b && b.img.clearTint());
      sparks[b.k === 'brick' ? 'bitStone' : 'bitWood'].explode(6, tx * T + 8, ty * T + 8); Sound.play(b.k === 'brick' ? 'stone' : 'wood');
      if (b.worn < WALLS[b.k]) return true;
      // Halvdelen af materialerne ligger tilbage.
      const drops = Object.entries(PIECES[b.k].cost).flatMap(([i, n]) => Array(Math.floor(n / 2)).fill(i));
      builder.drop(builder.top, key); Sound.play('fall');
      drops.forEach((k, i) => this.scene.night.leaveLoot(k, { x: tx * T + 8, y: ty * T + 10 }, i));
      Save.touch();
      return true;
    }
    return false;
  }
  // En goblin, der når kisten, tager noget af maden.
  rob(f) {
    for (const b of this.scene.builder.top.values()) if (b.k === 'chest' && b.box && Math.hypot(b.tx * T + 8 - f.x, b.ty * T + 12 - f.y) < 26) {
      const k = ['cooked', 'meat', 'berry'].find(k => b.box.has[k] > 0); if (!k) continue;
      const n = Math.min(4, b.box.has[k]); b.box.has[k] -= n; this.scene.night.carry(f, { [k]: n }); f.siege = null; f.flee = true; Sound.play('steal');
      this.say('En goblin har stjålet mad fra din kiste', 4000); Save.touch(); return true;
    }
    return false;
  }
}
