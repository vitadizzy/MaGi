// Dag og nat, liv, fjender og de tre kampbesværgelser. Tallene i NIGHT styrer, hvor farligt det er.
const NIGHT = {
  day: 480, dusk: .6, dark: .68, dawn: .92,          // et døgn i sekunder, og hvornår det skifter
  hp: 100, heal: .15, safe: 10,                       // liv pr. sekund, når man ikke er blevet ramt i 10 sekunder
  back: 7,                                            // så mange dage går der, før golemmen og nattens væsner er tilbage. Lejrene styres i colony.js
  light: 44, eat: 25,                                 // lampernes trygge cirkel i pixels, og hvad en svamp giver
  shield: 8, growth: 56,
};
// see: hvor langt de ser om dagen. leash: hvor langt de følger efter. shy: kun ude om natten og i hulen.
// loot: [ting, mindst, højst, chance]. feels: hvor hårdt ild, pile, økse og hammer rammer. call: hvor langt deres kald om hjælp når.
// rival: hvem de slås med. eats: hvad de jager. food: stjæler mad i stedet for at slå.
const FOES = {
  slime: { hp: 4, hurt: 14, speed: 62, wait: 1.1, see: 120, leash: 260, shy: true, loot: [['crystal', 1, 1, .1]] },
  bat: { hp: 2, hurt: 8, speed: 58, wait: .9, see: 130, leash: 300, shy: true, flies: true, loot: [['crystal', 1, 1, .1]] },
  ghost: { hp: 3, hurt: 12, speed: 46, wait: 1.1, see: 130, leash: 300, shy: true, flies: true, chill: 2.5, loot: [['crystal', 1, 1, .1]] },
  human: { hp: 16, hurt: 8, speed: 60, call: 340, rival: ['goblin', 'orc', 'troll'], wait: 1, see: 105, leash: 240, tall: 20, loot: [['wood', 1, 2, 1], ['berry', 0, 2, 1]] },
  goblin: { hp: 10, hurt: 10, speed: 68, call: 340, rival: ['orc', 'troll'], eats: ['hare'], thief: true, wait: .9, see: 105, leash: 240, tall: 16, loot: [['wood', 1, 2, 1], ['stone', 0, 1, 1]] },
  orc: { hp: 30, hurt: 22, speed: 58, call: 440, rival: ['goblin', 'troll'], eats: ['deer', 'hare'], pack: true, feels: { bow: .6 }, wait: 1.2, see: 125, leash: 280, reach: 8, tall: 32, heavy: .6, loot: [['wood', 1, 1, 1], ['stone', 1, 2, 1], ['crystal', 1, 1, .4], ['pelt', 1, 1, .5]] },
  troll: { hp: 90, hurt: 40, speed: 38, wait: 1.6, see: 100, leash: 150, rival: ['goblin', 'orc'], guard: true, feels: { fire: 1.5, bow: .4 }, reach: 18, tall: 48, heavy: .2, loot: [['crystal', 4, 4, 1], ['stone', 5, 5, 1]], fell: 'Trolden er faldet' },
  golem: { hp: 70, hurt: 34, guard: true, feels: { sledge: 2, bow: .3, axe: .5 }, speed: 36, wait: 1.4, see: 130, leash: 150, reach: 18, tall: 38, heavy: .25, loot: [['crystal', 5, 5, 1]], fell: 'Golemmen er faldet' },
};
// eat: hvor længe de er mætte efter at have stjålet eller fanget noget. heal: del af livet pr. sekund, når de har fået ro.
const WILDS = { chase: 25, range: 300, run: 82, full: 90, heal: .03, rock: { hurt: 22, speed: 135, from: 55, to: 210, wait: 2.6 } };
const STEPS = { human: 6, bat: 9, ghost: 4, golem: 3, goblin: 7, orc: 5, troll: 3 };

class Night {
  constructor(scene, state, say, calm) {
    Object.assign(this, { scene, state, say, calm, foes: [], shots: [], rocks: [], stash: {}, pouch: null, bubble: 0, hitAt: -99, clock: 0, dead: {}, fainting: false, phase: '' });
    const $ = id => document.getElementById(id);
    this.ui = { hp: $('hp'), clock: $('clock') };
    this.dark = scene.add.rectangle(0, 0, World.W, World.H, 0x120f3a).setOrigin(0).setDepth(3900).setAlpha(0);
    this.halo = scene.add.image(0, 0, 'glowGold').setBlendMode('ADD').setDepth(3950).setScale(5).setAlpha(0);
    this.marks = scene.add.graphics().setDepth(5300);
    this.shell = scene.add.image(0, 0, 'bubble').setDepth(4100).setVisible(false);
  }

  load(data) {
    this.clear(); this.bubble = 0; this.fainting = false; this.phase = '';
    this.pouch?.img?.destroy(); this.pouch = null;
    const { state } = this, num = (v, lo, hi, or) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or;
    state.hp = num(data?.hp, 1, NIGHT.hp, NIGHT.hp);
    state.time = num(data?.time, 0, .999, .05);
    state.day = Math.floor(num(data?.day, 1, 1e6, 1));
    const p = data?.pouch;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) this.leave(p.x, p.y, p, Object.hasOwn(World.AREAS, p.area ?? '') ? p.area : 'forest');
    // Hvem der er slået ihjel, og hvilken dag det skete.
    this.dead = {};
    for (const [id, day] of Object.entries(data?.dead || {})) if (/^[a-z]+:[a-z0-9]+$/.test(id) && day > 0) this.dead[id] = Math.min(state.day, Math.floor(day));
    if (data?.golem > 0) this.dead['cave:golem'] ??= Math.min(state.day, Math.floor(data.golem));
    // Det, goblingerne har stjålet og stadig har på sig.
    this.stash = {};
    for (const [id, o] of Object.entries(data?.stash || {})) if (/^[a-z]+:[a-z0-9.]+$/.test(id)) { const has = Object.fromEntries(Object.keys(FRESH).map(k => [k, Math.min(99, Math.floor(+o?.[k] || 0))]).filter(([, n]) => n > 0)); if (Object.keys(has).length) this.stash[id] = has; }
    this.draw();
  }
  clear() {
    for (const f of this.foes) this.remove(f);
    for (const s of this.shots) { s.img.destroy(); s.glow?.destroy(); }
    for (const r of this.rocks) r.img.destroy();
    this.foes = []; this.shots = []; this.rocks = [];
  }
  // Kaldes, når man kommer ind i et område.
  enter() {
    this.clear(); this.dark.setSize(World.W, World.H); this.showPouch();
    this.settle(true);
  }
  // Sætter alle, der bor i området lige nu, på plads. all: også dem, der står tæt på, fordi man lige er kommet ind.
  settle(all) {
    this.homes = World.residents(i => this.scene.colony.who(this.state.area + ':' + i));
    for (const h of this.homes) {
      if (h.camp !== undefined) {
        const f = this.foes.find(f => f.id === h.id); if (f) { f.young = h.young; continue; }
        // En voksen, der kommer hjem, dukker ikke op lige for næsen af en. Det gør kun en nyfødt.
        if (!all && !h.young && Math.hypot(h.x - this.state.x, h.y - this.state.y) < 400) continue;
        const spot = this.clearSpot(h); if (spot) this.spawn(h.kind, spot.x, spot.y, h).young = h.young;
        continue;
      }
      const day = this.dead[h.id];
      if (day && this.state.day - day < NIGHT.back) continue;
      if (this.foes.some(f => f.id === h.id) || (day && Math.hypot(h.x - this.state.x, h.y - this.state.y) < 400)) continue;
      delete this.dead[h.id];
      const spot = this.clearSpot(h);
      if (spot) this.spawn(h.kind, spot.x, spot.y, h);
    }
  }
  clearSpot({ x, y, kind }) {
    const f = { x: -999, y: -999, flies: FOES[kind].flies };
    for (let r = 0; r < 70; r += 6) for (let a = 0; a < 6.2; a += .8) { const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; if (!this.stops(f, nx, ny)) return { x: nx, y: ny }; }
    return null; // der er bygget hele vejen rundt
  }
  showPouch() {
    const p = this.pouch;
    if (!p) return;
    p.img?.destroy(); p.img = null;
    if (p.area === this.state.area) p.img = this.scene.add.image(p.x, p.y, 'pouch').setOrigin(.5, .9).setDepth(p.y - 1);
  }
  save() {
    const { hp, time, day } = this.state, p = this.pouch;
    return { hp: Math.ceil(hp), time: Math.round(time * 1e4) / 1e4, day, stash: { ...this.stash }, dead: { ...this.dead }, pouch: p && { area: p.area, x: p.x, y: p.y, wood: p.wood, stone: p.stone, crystal: p.crystal } };
  }
  draw() {
    const { hp, time, day } = this.state, h = Math.ceil(hp), night = time >= NIGHT.dusk && time < NIGHT.dawn;
    this.ui.hp.firstElementChild.style.width = h / NIGHT.hp * 100 + '%';
    this.ui.hp.lastElementChild.textContent = `Liv ${h}`;
    this.ui.hp.classList.toggle('low', h <= 30);
    this.ui.clock.firstElementChild.hidden = night; this.ui.clock.children[1].hidden = !night;
    this.ui.clock.lastElementChild.textContent = `Dag ${day}`;
  }

  // Lamper holder fjender væk, og vægge og lukkede døre stopper dem.
  lit(x, y) {
    for (const b of this.scene.builder.top.values()) if (b.k === 'lamp' && Math.hypot(b.tx * T + 8 - x, b.ty * T + 12 - y) < NIGHT.light) return b;
    return null;
  }
  stops(f, x, y) {
    if (x < 24 || y < 44 || x > World.W - 24 || y > World.H - 10) return true;
    const b = this.scene.builder;
    for (const dx of [-5, 5]) for (const dy of [-4, 1]) { const w = b.top.get(Math.floor((x + dx) / T) + ',' + Math.floor((y + dy) / T)); if (w && (PIECES[w.k].solid || w.k === 'door')) return true; }
    if (!f.flies && this.scene.blocked(x, y, f.ghost > 0)) return true;
    if (f.flies && World.here.rooms && World.shore(x, y) < 0 && !World.wet(x, y)) return true;
    const l = !f.siege && this.lit(x, y);
    return !!l && Math.hypot(l.tx * T + 8 - x, l.ty * T + 12 - y) <= Math.hypot(l.tx * T + 8 - f.x, l.ty * T + 12 - f.y);
  }
  move(f, dx, dy) {
    if (!this.stops(f, f.x + dx, f.y)) f.x += dx;
    if (!this.stops(f, f.x, f.y + dy)) f.y += dy;
  }

  spawn(kind, x, y, home = { x, y }) {
    const s = this.scene, k = FOES[kind], f = { kind, k, ...k, rival: null, most: k.hp, id: home.id, camp: home.camp, home: { x: home.x, y: home.y }, x, y, vx: 0, vy: 0, age: Math.random() * 3, cool: 0, angry: 0, stuck: 0, aside: 0, rest: Math.random() * 3 };
    f.img = s.add.image(x, y, kind + '0').setOrigin(.5, k.tall > 30 ? .92 : 1).setAlpha(k.shy ? 0 : 1).setDepth(y);
    f.glow = k.shy || kind === 'golem' ? s.add.image(x, y, 'glowPink').setBlendMode('ADD').setDepth(4000).setScale(.28).setAlpha(0) : null;
    f.hunger = 15 + Math.random() * 100; f.think = Math.random() * .3; f.throws = 1;
    if (this.stash[f.id]) this.carry(f, this.stash[f.id]);
    this.foes.push(f);
    return f;
  }
  // Lægger noget i goblingens sæk, som man kan se på ryggen af den.
  carry(f, what) { f.sack = what; if (f.id) this.stash[f.id] = what; f.pouch ||= this.scene.add.image(f.x, f.y, 'pouch').setScale(.7); }
  // En goblin snupper noget af maden og stikker af hjem med den.
  steal(f) {
    const { state, scene } = this, k = ['cooked', 'meat', 'berry'].find(k => state.bag[k] > 0);
    if (!k || f.sack || this.bubble > 0) return false;
    const n = Math.min(state.bag[k], k === 'berry' ? 4 : 2);
    state.bag[k] -= n; f.cool = .3; f.flee = true; f.angry = 0;
    this.carry(f, { [k]: n });
    Sound.play('steal'); this.say(`Goblinen stjal ${n} ${{ cooked: 'stegt kød', meat: 'råt kød', berry: 'bær' }[k]}. Fang den, før den når hjem`, 4000);
    scene.belt.changed();
    return true;
  }
  // Kalder på alle af samme slags, der er tæt nok på til at høre det.
  shout(f) {
    if (!f.k.call || f.called > 0) return;
    f.called = 20; f.ring = .8; Sound.play(f.kind === 'orc' ? 'horn' : 'yelp');
    let came = 0;
    for (const o of this.foes) if (o !== f && o.kind === f.kind && !o.young && !o.sack && Math.hypot(o.x - f.x, o.y - f.y) < f.k.call) { o.angry = Math.max(o.angry, 14); o.back = false; o.prey = null; if (o.camp !== f.camp) came++; }
    if (came) this.say(f.kind === 'orc' ? 'Orken blæser i sit horn. Flere er på vej' : f.kind === 'human' ? 'Mennesket råber om hjælp. Flere er på vej' : 'Goblinen hyler om hjælp. Flere er på vej', 3500);
  }
  remove(f) { f.pouch?.destroy(); f.pouch = null; f.img.destroy(); f.glow?.destroy(); f.gone = true; }
  nearest(range) {
    let best = null, d = range;
    for (const f of this.foes) { if (f.asleep || !this.scene.folk.fair(f)) continue; const m = Math.hypot(f.x - this.state.x, f.y - this.state.y); if (m < d) { d = m; best = f; } }
    return best;
  }
  strike(f, n, dx, dy, by = '') {
    if (f.gone || f.young) return;
    n *= f.k?.feels?.[by] ?? 1;
    const m = Math.hypot(dx, dy) || 1, heavy = f.heavy || 1;
    f.hp -= n; f.vx = dx / m * 150 * heavy; f.vy = dy / m * 150 * heavy; f.cool = Math.max(f.cool, .4 * heavy);
    if (by !== 'foe') { if (by !== 'shield') this.scene.folk.struck(f, f.hp <= 0); this.rouse(f, f.k?.guard ? 9 : 12); if (f.hp > 0) this.shout(f); }
    Sound.play('hit'); f.img.setTint(0xffb0b0); this.scene.time.delayedCall(120, () => f.gone || f.img.clearTint());
    this.scene.sparks.bitDark.explode(f.hp > 0 ? 6 : 20, f.x, f.y - 7);
    if (by === 'bow' && f.k?.feels?.bow && !this.hinted?.[f.kind]) { (this.hinted ||= {})[f.kind] = 1; this.say(f.kind === 'troll' ? 'Pilene preller næsten af trolden. Ild gør mere ondt på den' : f.kind === 'golem' ? 'Pile bider ikke på sten. Prøv en hammer' : 'Orkens rustning tager noget af slaget', 4000); }
    if (f.hp > 0) return;
    const { colony, folk } = this.scene, id = folk.id(f), home = colony.camps[id];
    this.remove(f);
    this.foes = this.foes.filter(o => o !== f);
    if (f.siege) f.siege = null;
    if (home && by === 'foe' && colony.size(home) <= 2) { colony.died(f); home.away++; } // de sidste to slipper såret væk fra en rival
    else if (home) colony.died(f); else if (f.id) this.dead[f.id] = this.state.day;
    let i = 0;
    for (const [k, n] of Object.entries(f.sack || {})) for (let c = 0; c < n; c++) this.leaveLoot(k, f, i++);
    if (f.id) delete this.stash[f.id];
    if (f.load) this.leaveLoot(f.load[0], f, i++);
    for (const [item, lo, hi, chance] of f.loot) if (Math.random() < chance) for (let c = lo + Math.floor(Math.random() * (hi - lo + 1)); c > 0; c--) this.leaveLoot(item, f, i++);
    const last = home && !Object.keys(home.who).length;
    if (last && by !== 'foe' && typeof f.camp === 'number') {
      // Noget af det, kolonien havde samlet, ligger tilbage.
      for (const k of ['wood', 'stone', 'crystal']) { const n = Math.min(k === 'crystal' ? 2 : 6, Math.floor(home[k] / 2)); home[k] -= n; for (let c = 0; c < n; c++) this.leaveLoot(k, f, i++); }
      Sound.play('learn'); this.say(home.away ? 'Lejren er ryddet. Men nogle var ude at samle mad, og de kommer hjem om et par dage' : 'Lejren er ryddet, og ingen slap væk. En dag flytter andre måske ind', 6000);
    } else if (f.fell && by !== 'foe') { Sound.play('learn'); this.say(home ? f.fell : `${f.fell}. Der går mindst ${NIGHT.back} dage, før den er tilbage`, 5000); }
    Save.touch();
  }
  leaveLoot(item, f, i) {
    for (let k = 0; k < 20; k++) {
      const a = i * 2.4 + k * .7, r = (i ? 9 : 0) + k * 1.5, x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r * .7;
      if (!this.scene.blocked(x, y)) return this.scene.lay(item, Math.round(x), Math.round(y));
    }
  }
  // Gør en fjende vred, og alle i samme lejr, der står tæt på, kommer med.
  rouse(f, time) {
    for (const o of this.foes) if (o === f || (f.camp !== undefined && o.camp === f.camp && !o.young && Math.hypot(o.x - f.x, o.y - f.y) < 130)) { o.angry = Math.max(o.angry, time); o.back = false; }
  }

  hurt(f) {
    if (f.thief && !(this.scene.folk.mood(f) > 0) && this.steal(f)) return;
    if (f.img && !this.scene.folk.hostile(f)) { f.full = 8; return; } // en tyv, der ikke fandt noget, går bare igen
    const { state } = this, dx = state.x - f.x, dy = state.y - f.y, m = Math.hypot(dx, dy) || 1;
    f.cool = f.wait; f.vx = -dx / m * 90; f.vy = -dy / m * 90;
    if (this.bubble > 0) { if (f.img) this.strike(f, 1, -dx, -dy, 'shield'); return; }
    if (this.clock - this.hitAt < .8) return;
    this.hitAt = this.clock;
    state.hp = Math.max(0, state.hp - f.hurt); Sound.play('hurt');
    if (f.chill) this.chill = f.chill;
    this.scene.push = { x: dx / m * 130, y: dy / m * 130 };
    this.scene.hero.setTint(0xff7a7a); this.scene.time.delayedCall(180, () => this.scene.hero.clearTint());
    if (!this.calm) this.scene.cameras.main.shake(120, .005);
    if (state.hp > 0 && Math.random() < f.hurt * .007) this.scene.needs.fall('wound');
    this.draw(); Save.touch();
    if (state.hp <= 0) this.faint();
  }
  // Man dør ikke, men taber halvdelen af sine materialer og vågner ved stencirklen næste morgen.
  faint(why = '') {
    const { state, scene } = this, lost = {};
    if (this.fainting) return;
    if (state.mode === 'hard') return this.die(why);
    this.fainting = true; Sound.play('faint');
    for (const k of ['wood', 'stone', 'crystal']) { lost[k] = Math.floor(state.bag[k] / 2); state.bag[k] -= lost[k]; }
    const old = this.pouch, some = lost.wood + lost.stone + lost.crystal > 0;
    if (some) {
      for (const k of Object.keys(lost)) lost[k] += old?.[k] || 0;
      old?.img?.destroy(); this.leave(Math.round(state.x), Math.round(state.y), lost, state.area);
    }
    const where = World.here.name;
    const wake = () => {
      if (!this.fainting) return scene.cameras.main.fadeIn(300); // en anden enhed har hentet en ny verden imens
      if (state.time >= NIGHT.dusk) state.day++;
      state.time = 0; state.hp = 60; for (const k of ['food', 'water', 'rest']) state[k] = Math.max(state[k], 40); scene.needs.recover(); state.mana = Math.min(state.mana, 50);
      scene.travel('forest', World.START.x, World.START.y);
      this.fainting = false; this.phase = 'day'; this.draw(); scene.belt.changed();
      this.say(some ? `Du besvimede${why ? ' af ' + why : ''}. Halvdelen af dine materialer ligger i en pose, hvor du faldt: ` + where : `Du besvimede${why ? ' af ' + why : ''} og vågnede ved stencirklen`, 6000);
      scene.cameras.main.fadeIn(600);
    };
    // Gemmes først, når man er vågnet, så en genindlæsning ikke efterlader en figur uden liv.
    scene.cameras.main.fadeOut(700); scene.time.delayedCall(800, wake);
  }
  // På Hård er det slut, når man dør: verdenen bliver slettet med det samme.
  die(why) {
    const { state, scene } = this, day = state.day;
    this.fainting = true; Sound.play('faint'); state.hp = 0; Save.touch();
    scene.cameras.main.fadeOut(1200);
    scene.time.delayedCall(1300, () => { if (!this.fainting) return scene.cameras.main.fadeIn(300); state.playing = false; scene.restore(null); Save.touch(); scene.cameras.main.fadeIn(600); scene.ended(day, why); });
  }
  leave(x, y, what, area) {
    const n = k => Math.max(0, Math.floor(+what[k] || 0));
    this.pouch = { area, x, y, wood: n('wood'), stone: n('stone'), crystal: n('crystal') };
    this.showPouch();
  }

  // Det omkring figuren, som Vækst kan få til at gro igen.
  stubs() {
    const { state, scene } = this;
    return scene.near(state.x, state.y, NIGHT.growth).filter(t => t.gone && t.k.gives && ['wood', 'shroom', 'berry', 'herb'].includes(t.k.gives) && Math.hypot(t.x - state.x, t.y - state.y) < NIGHT.growth
      && !(t.k.hw && Math.abs(t.x - state.x) < t.k.hw + 5 && Math.abs(t.y - state.y) < t.k.hh + 3) && !scene.builtOn(t));
  }

  // Buen sigter selv efter det nærmeste, ellers skyder man ligeud.
  shoot() {
    const { state, scene } = this, sight = Math.min(170, scene.needs.sight), a = this.nearest(sight), b = scene.life.nearest(sight), far = o => o ? Math.hypot(o.x - state.x, o.y - state.y) : 1e9, f = far(a) < far(b) ? a : b;
    let dx = scene.look.x, dy = scene.look.y;
    if (f) { const t = Math.min(.6, far(f) / 270); dx = f.x + (f.k?.meat ? f.vx * t : 0) - state.x; dy = f.y - 5 + (f.k?.meat ? f.vy * t : 0) - (state.y - 8); }
    const m = Math.hypot(dx, dy) || 1;
    scene.turn(dx, dy); Sound.play('shoot');
    this.shots.push({ dmg: TOOLS.bow.shot, arrow: true, x: state.x + dx / m * 8, y: state.y - 8 + dy / m * 8, vx: dx / m * 270, vy: dy / m * 270, left: .72, img: scene.add.image(state.x, state.y - 8, 'dart').setDepth(4200).setRotation(Math.atan2(dy, dx)) });
  }
  // Giver true, hvis besværgelsen blev brugt, så manaen kan trækkes.
  cast(k) {
    const { state, scene } = this;
    if (k === 'fire') {
      const f = this.nearest(150) || scene.life.nearest(150), dx = f ? f.x - state.x : scene.look.x, dy = f ? f.y - 6 - (state.y - 8) : scene.look.y, m = Math.hypot(dx, dy) || 1;
      if (f) scene.turn(dx, dy);
      Sound.play('fire');
      this.shots.push({ dmg: 4, x: state.x + dx / m * 8, y: state.y - 8 + dy / m * 8, vx: dx / m * 190, vy: dy / m * 190, left: .95, img: scene.add.image(state.x, state.y - 8, 'flame').setDepth(4200), glow: scene.add.image(state.x, state.y - 8, 'glowFire').setBlendMode('ADD').setDepth(4150) });
      return true;
    }
    if (k === 'shield') {
      if (this.bubble > 1) { this.say('Skjoldet holder stadig'); return false; }
      this.bubble = NIGHT.shield; Sound.play('shield');
      return true;
    }
    const near = this.stubs();
    if (!near.length) { this.say('Stil dig ved stubbe eller plukkede svampe'); return false; }
    Sound.play('sprout');
    for (const t of near) {
      scene.grow(t); scene.sparks.bitGreen.explode(12, t.x, t.y - 10);
      if (!this.calm) scene.tweens.add({ targets: t.img, scaleX: { from: .2, to: 1 }, scaleY: { from: .1, to: 1 }, duration: 500, ease: 'Back.out' });
    }
    return true;
  }

  update(dt, now) {
    const { state, scene } = this;
    if (state.playing && !this.fainting) {
      this.clock += dt;
      state.time += dt / NIGHT.day;
      if (state.time >= 1) { state.time -= 1; state.day++; }
      const t = state.time, phase = t < NIGHT.dusk || t >= NIGHT.dawn ? 'day' : t < NIGHT.dark ? 'dusk' : 'night';
      if (phase !== this.phase) {
        if (this.phase && phase === 'dusk') Sound.play('dusk');
        if (this.phase === 'night' && phase === 'day') Sound.play('dawn');
        if (this.phase && phase === 'dusk') this.say('Det bliver mørkt. Find dine lamper eller dit hus', 4000);
        if (this.phase && phase === 'night') this.say('Natten er faldet på. Fjenderne ser længere nu', 4000);
        if (this.phase === 'night' && phase === 'day') { this.say('Solen står op. Du klarede natten', 4000); scene.folk.dawn(); this.settle(); Save.touch(); }
        if (this.phase && phase === 'night') { const p = scene.folk.plot(); if (p) scene.folk.raid(p); }
        this.phase = phase;
      }
      const deep = !!World.here.deep;
      Sound.mood(deep ? 'cave' : phase === 'night' ? 'night' : state.area === 'frost' ? 'frost' : 'day');
      if (this.clock - this.hitAt > NIGHT.safe) state.hp = Math.min(NIGHT.hp, state.hp + NIGHT.heal * dt * scene.needs.heal);
      const shown = Math.ceil(state.hp) + '/' + state.day + (phase === 'day');
      if (shown !== this.shown) { this.shown = shown; this.draw(); }
      this.bubble = Math.max(0, this.bubble - dt);
      this.chill = Math.max(0, (this.chill || 0) - dt);
      scene.needs.update(dt); scene.colony.update();
      if (this.fainting) return;
      scene.folk.watch(dt);
      this.act(dt, deep ? 'night' : phase);
      const p = this.pouch;
      if (p && p.area === state.area && !this.fainting && Math.hypot(p.x - state.x, p.y - state.y) < 13) {
        for (const k of ['wood', 'stone', 'crystal']) state.bag[k] += p[k];
        p.img?.destroy(); this.pouch = null; this.say('Du fandt din pose igen'); scene.belt.changed();
      }
    }
    const t = state.time ?? 0, up = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    const night = Math.max(World.here.deep ? .7 : 0, up(NIGHT.dusk, NIGHT.dark) * (1 - up(NIGHT.dawn, 1)));
    this.dark.setAlpha(night * .62); this.halo.setAlpha(night * .4).setPosition(state.x, state.y - 8);
    this.shell.setVisible(this.bubble > 0).setPosition(state.x, state.y - 10).setAlpha(this.bubble < 2 && !this.calm ? .35 + Math.abs(Math.sin(now / 120)) * .5 : .85);
  }

  // Hvad et væsen finder på, når det ikke har travlt med troldmanden: slås med en rival, jage et dyr eller tage mad, der ligger.
  plan(f, m, dt, see) {
    const { scene, state } = this, far = o => Math.hypot(o.x - f.x, o.y - f.y);
    if (f.rival && (f.rival.gone || f.rival.asleep || f.flee || far(f.rival) > 170 || Math.hypot(f.rival.x - f.home.x, f.rival.y - f.home.y) > f.leash * 1.6 && !f.raid)) f.rival = null;
    if (f.raid && ((f.raid.left -= dt) <= 0 || far(f.raid) < 45 || f.angry > 0 || f.hunts)) f.raid = null;
    if (f.prey && (f.prey.gone || (f.chase -= dt) <= 0 || Math.hypot(f.x - f.home.x, f.y - f.home.y) > WILDS.range * 1.7)) { f.prey = null; f.hunger = 60 + Math.random() * 90; }
    if (f.rival) {
      if (far(f.rival) < 19 + ((f.reach || 0) + (f.rival.reach || 0)) / 2 && f.cool <= 0) { f.cool = f.wait; const o = f.rival; o.rival ||= f.flee ? null : f; this.strike(o, f.hurt * .22, o.x - f.x, o.y - f.y, 'foe'); }
      return;
    }
    if (f.prey && far(f.prey) < 16 + (f.reach || 0) / 2 && f.cool <= 0) { f.cool = .6; const c = f.prey; scene.life.strike(c, 4, true); if (c.gone && f.camp !== undefined) scene.colony.gave(scene.folk.id(f), { meat: c.kind === 'deer' ? 4 : 1 }); if (c.gone) for (const o of this.foes) if (o.prey === c || o === f) { o.prey = null; o.hunger = 150 + Math.random() * 150; o.full = 25; } }
    if (f.job && (f.hunts || f.angry > 0 || f.rival || f.siege || f.flee || f.sack)) f.job = null;
    if (f.young || (f.think -= dt) > 0) return;
    f.think = .3;
    if (f.flee || f.back || !f.k.rival) return;
    let best = null, d = Math.min(see, 130);
    for (const o of this.foes) if (!o.asleep && !o.young && f.k.rival.includes(o.kind) && far(o) < d) { d = far(o); best = o; }
    if (best && !f.siege && (d < m || !f.hunts)) { f.rival = best; f.prey = null; f.seen = .7; this.rouse2(f, best); return; }
    // Venner blander sig, når nogen er efter en.
    if (scene.folk.mood(f) > 0 && m < 320) { const o = this.foes.find(o => o.hunts && !o.asleep && o.camp !== f.camp && scene.folk.hostile(o) && far(o) < 220); if (o) { f.rival = o; f.seen = .7; this.rouse2(f, o); return; } }
    if (f.hunts || f.angry > 0 || f.prey || f.sack || f.siege) return;
    if (f.thief) {
      const l = scene.loose.find(l => !l.fly && FRESH[l.item] && Math.hypot(l.x - f.x, l.y - f.y) < 130);
      if (l) {
        if (Math.hypot(l.x - f.x, l.y - f.y) > 12) { f.go = Math.atan2(l.y - f.y, l.x - f.x); f.rest = .5; f.eager = .5; }
        else { l.s.destroy(); scene.loose = scene.loose.filter(o => o !== l); this.carry(f, { [l.item]: 1 }); f.flee = true; }
        return;
      }
    }
    if (f.raid || f.job) return;
    // Om dagen går de ud efter det, kolonien mangler.
    if (f.camp !== undefined && !f.back) { f.toil = (f.toil ?? 8 + Math.random() * 60) - .3; if (f.load && f.toil < 0) f.job = { left: 60 }; else if (f.toil < 0 && this.phase === 'day') { f.toil = 40 + Math.random() * 80; scene.colony.work(f); if (f.job) return; } }
    // En gang imellem drager en orklejr på togt mod en goblinlejr i nærheden.
    if (f.k.pack && f.camp !== undefined && (f.raids = (f.raids ?? 60 + Math.random() * 240) - .3) <= 0) {
      const pack = this.foes.filter(o => o.camp === f.camp && !o.gone && !o.young), goal = this.foes.filter(o => o.kind === 'goblin' && !o.asleep && Math.hypot(o.home.x - f.home.x, o.home.y - f.home.y) < 950).sort((a, b) => Math.hypot(a.home.x - f.home.x, a.home.y - f.home.y) - Math.hypot(b.home.x - f.home.x, b.home.y - f.home.y))[0];
      for (const o of pack) { o.raids = 300 + Math.random() * 300; if (goal && pack.length > 1 && !o.hunts && !o.rival) { o.raid = { ...goal.home, left: 45 }; o.prey = null; } }
      if (goal && pack.length > 1 && m < 550) { Sound.play('horn'); this.say('Orkerne drager på togt mod goblingerne', 4000); }
      return;
    }
    if ((f.hunger -= .3) > 0 || !f.k.eats) return;
    f.hunger = 20;
    let prey = null, r = WILDS.range;
    for (const c of scene.life.all) if (f.k.eats.includes(c.kind) && scene.life.spare(state.area, c.kind) && Math.hypot(c.x - f.home.x, c.y - f.home.y) < WILDS.range && far(c) < r) { r = far(c); prey = c; }
    if (prey) for (const o of this.foes) if (o === f || (f.k.pack && o.camp === f.camp && !o.young && !o.hunts && !o.rival)) { o.prey = prey; o.chase = WILDS.chase; }
  }
  // Slås den ene, hjælper resten af lejren.
  rouse2(f, rival) { for (const o of this.foes) if (o !== f && f.camp !== undefined && o.camp === f.camp && !o.young && !o.rival && !o.flee && !o.hunts && Math.hypot(o.x - f.x, o.y - f.y) < 140) { o.rival = rival; o.prey = null; } }
  // Orker går til angreb samlet: den første venter på de andre, og så kommer de fra hver sin side.
  flank(f, dx, dy, m, v, dt) {
    const pack = this.foes.filter(o => o.camp === f.camp && o.k.pack && !o.gone && !o.young && f.camp !== undefined && (o === f || (o.hunts && Math.hypot(o.x - this.state.x, o.y - this.state.y) < 320)));
    const i = pack.indexOf(f), n = pack.length;
    if (n < 2) return [Math.atan2(dy, dx), v];
    if (pack.every(o => Math.hypot(o.x - this.state.x, o.y - this.state.y) < 105) || m < 55) f.charge = 4;
    f.charge = Math.max(0, (f.charge || 0) - dt);
    if (f.charge > 0 && m < 45) return [Math.atan2(dy, dx), v * 1.15];
    const lead = pack[0], base = Math.atan2(lead.y - this.state.y, lead.x - this.state.x), at = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (6.28 / Math.max(3, n)), r = f.charge > 0 ? 20 : 80;
    const gx = this.state.x + Math.cos(at) * r - f.x, gy = this.state.y + Math.sin(at) * r - f.y;
    return [Math.atan2(gy, gx), Math.hypot(gx, gy) < 8 ? 0 : f.charge > 0 ? v * 1.25 : v * 1.1];
  }
  // Trolden bliver ved sit, men kaster med sten, hvis man bliver stående og skyder på den.
  throwing(f, dx, dy, m, dt) {
    const R = WILDS.rock;
    if (m < R.from || m > R.to || this.rocks.length > 6) return false;
    if ((f.throws -= dt) > 0) return true;
    f.throws = R.wait; f.cool = Math.max(f.cool, .5); Sound.play('throw');
    const { scene, state } = this, a = Math.atan2(dy, dx) + (Math.random() - .5) * .12, all = Math.min(1.7, (m + 30) / R.speed);
    this.rocks.push({ x: f.x, y: f.y - 2, vx: Math.cos(a) * R.speed, vy: Math.sin(a) * R.speed, left: all, all, img: scene.add.image(f.x, f.y - 20, 'item_stone') });
    return true;
  }

  act(dt, phase) {
    const { state, scene } = this, night = phase === 'night', g = this.marks.clear();
    for (const f of [...this.foes]) {
      if (f.gone) continue; // faldet for en rival tidligere i samme omgang
      const dx = state.x - f.x, dy = state.y - f.y, m = Math.hypot(dx, dy) || 1;
      if (f.shy) {
        f.img.alpha = Math.max(0, Math.min(1, f.img.alpha + (night ? 2 : -1.2) * dt));
        f.asleep = f.img.alpha < .3; f.img.setVisible(f.img.alpha > 0); f.glow?.setVisible(f.img.alpha > 0);
        if (!night && !f.img.alpha) { f.x = f.home.x; f.y = f.home.y; f.hp = f.most; f.angry = 0; continue; }
      }
      const hx = f.home.x - f.x, hy = f.home.y - f.y, away = Math.hypot(hx, hy);
      const folk = scene.folk, mood = folk.mood(f), hostile = folk.hostile(f);
      if (f.siege && ((f.siege.left -= dt) <= 0 || phase === 'day' || f.hp < f.most * .35)) { f.siege = null; f.angry = 0; }
      if (typeof f.camp === 'string' && !f.siege && !(f.angry > 0) && (away < 75 || (away > 700 && m > 450))) { this.remove(f); this.foes = this.foes.filter(o => o !== f); continue; } // gået hjem gennem porten
      if (away > 700 && m > 450 && !f.siege) { f.x = f.home.x; f.y = f.home.y; f.flee = false; } // er kommet hjem uden for ens synsfelt
      f.told = Math.max(0, (f.told || 0) - dt);
      if (m > 800 && away < 60) continue; // for langt væk til at betyde noget
      f.called = Math.max(0, (f.called || 0) - dt); f.full = Math.max(0, (f.full || 0) - dt);
      f.age += dt; f.cool = Math.max(0, f.cool - dt); f.angry = Math.max(0, f.angry - dt);

      // Jagt, når man er tæt nok på, og gå hjem, når man er løbet for langt.
      const see = f.see * (night ? 1.5 : f.kind === 'troll' ? .8 : 1) * (f.hunts ? 1.6 : 1), leash = f.leash * (night ? 1.4 : 1) * (f.angry ? 1.5 : 1);
      if (away > leash && !f.raid && !f.rival && !f.siege && !f.job) f.back = true; else if (away < 40) f.back = false;
      // En tyv med byttet på sig løber hjem. En goblin, der er ved at dø, flygter også.
      if (f.thief) {
        if (!f.flee && !f.sack && f.hp < f.most * .4 && (f.angry > 0 || f.rival) && !f.fled) { f.flee = true; f.fled = true; }
        if (f.flee && away < 26) { f.flee = false; f.angry = 0; f.full = WILDS.full; }
        if (f.hp >= f.most) f.fled = false;
      }
      this.plan(f, m, dt, see);
      // En goblin på vagt slår ikke, men den lister sig gerne til lidt mad.
      const sneaks = f.thief && !f.young && !mood && !f.sack && !(folk.pass[folk.id(f)] > 0) && (state.bag.cooked || state.bag.meat || state.bag.berry);
      const hunts = !f.young && !f.back && !f.flee && !f.rival && (f.angry > 0 || (m < see * (f.siege ? 1.6 : 1) && !(f.full > 0) && (hostile || sneaks)));
      if (hunts) f.prey = null;
      if (hunts && !f.hunts) { f.seen = .7; if (hostile) this.rouse(f, Math.max(f.angry, f.k.pack ? 5 : 2)); if (f.k.guard) Sound.play('roar'); }
      f.hunts = hunts; f.seen = Math.max(0, (f.seen || 0) - dt);
      if (!hunts && f.angry <= 0 && f.hp < f.most) f.hp = Math.min(f.most, f.hp + dt * Math.max(.7, f.most * WILDS.heal));

      const hop = f.age % .9;
      let v = f.speed, a;
      let face = hunts ? dx : 0;
      if (f.flee) { a = Math.atan2(hy, hx); v = WILDS.run; }
      else if (f.rival) { const o = f.rival; a = Math.atan2(o.y - f.y, o.x - f.x); face = o.x - f.x; if (Math.hypot(o.x - f.x, o.y - f.y) < 15 + ((f.reach || 0) + (o.reach || 0)) / 2) v = 0; }
      else if (hunts && f.k.pack) [a, v] = this.flank(f, dx, dy, m, v, dt);
      else if (hunts) a = Math.atan2(dy, dx) + (f.kind === 'bat' ? Math.sin(f.age * 3) * .7 : 0);
      else if (f.prey) { a = Math.atan2(f.prey.y - f.y, f.prey.x - f.x); face = f.prey.x - f.x; v = WILDS.run; }
      else if (f.siege) {
        a = Math.atan2(f.siege.y - f.y, f.siege.x - f.x);
        if (f.thief && !f.sack && folk.rob(f)) v = 0;
        else if (Math.hypot(f.siege.x - f.x, f.siege.y - f.y) < 26) { f.siege.x = state.x; f.siege.y = state.y; if (f.sack || m > 300) f.siege = null; }
      }
      else if (f.job) { const to = scene.colony.toil(f, dt); a = to ? Math.atan2(to.y - f.y, to.x - f.x) : 0; v = !to || to.stop ? 0 : v * .75; if (to) face = to.x - f.x; }
      else if (f.raid) { a = Math.atan2(f.raid.y - f.y, f.raid.x - f.x); }
      else if (f.back || away > 60) { a = Math.atan2(hy, hx); v *= .8; }
      else {
        f.rest -= dt;
        if (f.rest < 0) { f.go = f.go === undefined && Math.random() * 6.28 || undefined; f.rest = f.go === undefined ? 1.5 + Math.random() * 4 : .6 + Math.random(); if (f.go !== undefined && away > 34) f.go = Math.atan2(hy, hx); }
        a = f.go ?? 0; v *= f.go === undefined ? 0 : f.eager > 0 ? 1 : .4; f.eager = Math.max(0, (f.eager || 0) - dt);
      }
      if (f.kind === 'slime') v *= hop < .5 ? 1.5 : 0;
      if (v) a = scene.colony.route(f, a, dt);
      if (f.cool > 0 || (hunts && m < 7)) v = 0;
      if (f.aside > 0) { f.aside -= dt; a += f.side; }
      const lamp = !f.siege && this.lit(f.x, f.y);
      if (lamp) { a = Math.atan2(f.y - lamp.ty * T - 12, f.x - lamp.tx * T - 8); v = f.speed; }
      // De holder lidt afstand til hinanden, så man kan se, hvor mange der er.
      for (const o of this.foes) if (o !== f && !o.asleep) { const sx = f.x - o.x, sy = f.y - o.y, d = Math.hypot(sx, sy), room = 14 + ((f.reach || 0) + (o.reach || 0)) / 2; if (d < room) { const push = (room - d) / room * 60 * dt; this.move(f, (d ? sx / d : f.id > o.id ? 1 : -1) * push, d ? sy / d * push : 0); } }
      const ox = f.x, oy = f.y;
      this.move(f, Math.cos(a) * v * dt + f.vx * dt, Math.sin(a) * v * dt + f.vy * dt);
      // Går den mod et træ eller en sø, prøver den at gå udenom.
      if (v && Math.hypot(f.x - ox, f.y - oy) < v * dt * .5) { f.stuck += dt; if (f.siege && (hunts || f.aside <= 0) && folk.smash(f, a)) f.stuck = 0; } else f.stuck = Math.max(0, f.stuck - dt * 2);
      if (f.stuck > .15 && f.aside <= 0) { f.side = (f.tries = (f.tries || 0) + 1) % 4 < 2 ? 1.4 : -1.4; f.aside = .45 + Math.random() * .4; f.stuck = 0; }
      f.vx *= Math.exp(-6 * dt); f.vy *= Math.exp(-6 * dt);

      const lift = f.kind === 'ghost' ? 4 + Math.sin(f.age * 3) * 2 : f.kind === 'bat' ? 9 + Math.sin(f.age * 5) * 2 : f.kind === 'slime' && hop < .5 && v ? Math.sin(hop / .5 * Math.PI) * 7 : 0;
      const frame = f.kind === 'slime' ? +(lift > 1) : v || f.flies ? Math.floor(f.age * STEPS[f.kind]) % 2 : 0;
      f.img.setScale(f.young ? .6 : 1).setTexture(f.kind + frame).setPosition(f.x, f.y - lift).setDepth(f.y).setFlipX(face ? face < 0 : Math.cos(a) < 0);
      f.pouch?.setPosition(f.x - (f.img.flipX ? -6 : 6), f.y - lift - 9).setDepth(f.y - .5);
      if (f.ring > 0) { f.ring -= dt; g.lineStyle(2, 0xffd86b, f.ring).strokeCircle(f.x, f.y - 10, 14 + (.8 - f.ring) * 90); }
      if (hunts && f.kind === 'troll' && !this.throwing(f, dx, dy, m, dt)) f.throws = Math.max(f.throws, .8);
      f.glow?.setPosition(f.x, f.y - lift - (f.kind === 'golem' ? 21 : 7)).setAlpha(f.img.alpha);
      const top = Math.round(f.y - lift - (f.tall || 14) - 5), x = Math.round(f.x);
      if (f.hp < f.most && !f.asleep) { const w = f.most > 12 ? 24 : 14; g.fillStyle(0x0c211f).fillRect(x - w / 2 - 1, top - 1, w + 2, 4).fillStyle(0xff8a86).fillRect(x - w / 2, top, Math.max(1, Math.round(w * f.hp / f.most)), 2); }
      if (mood > 0 && !f.young) g.fillStyle(0x0c211f).fillRect(x - 3, top - 5, 7, 5).fillRect(x - 2, top - 1, 5, 3).fillStyle(0xff83bd).fillRect(x - 2, top - 4, 2, 2).fillRect(x + 1, top - 4, 2, 2).fillRect(x - 2, top - 3, 5, 2).fillRect(x - 1, top - 1, 3, 1).fillRect(x, top, 1, 1);
      if (f.seen > 0 && !f.asleep) g.fillStyle(0x0c211f).fillRect(x - 2, top - 13, 4, 11).fillStyle(0xffd86b).fillRect(x - 1, top - 12, 2, 5).fillRect(x - 1, top - 5, 2, 2);
      if (m < (this.bubble > 0 ? 20 : 11) + (f.reach || 0) / 2 && f.cool <= 0 && f.img.alpha > .8 && !f.flee && !(f.full > 0 && f.angry <= 0) && !f.rival) { this.hurt(f); if (this.fainting) return; }
    }
    scene.colony.guard(dt);
    this.rocks = this.rocks.filter(r => {
      r.left -= dt; r.x += r.vx * dt; r.y += r.vy * dt;
      r.img.setPosition(r.x, r.y - 8 - Math.sin(Math.max(0, r.left / r.all) * Math.PI) * 14).setDepth(r.y + 4); if (!r.arrow) r.img.setAngle(r.left * 500);
      const hit = Math.hypot(r.x - state.x, r.y - state.y) < 10;
      if (hit) this.hurt({ x: r.x - r.vx, y: r.y - r.vy, hurt: r.hurt || WILDS.rock.hurt, wait: 0, k: {} });
      if (!hit && r.left > 0 && !scene.builder.solidAt(r.x, r.y) && !scene.hits(r.x, r.y, t => t.k.hw && !t.gone && !(r.arrow && t.k.wall) && Math.abs(t.x - r.x) < t.k.hw && Math.abs(t.y - r.y) < 5)) return true;
      scene.sparks[r.arrow ? 'bitWood' : 'bitStone'].explode(r.arrow ? 3 : 8, r.x, r.y - 4); if (!r.arrow) Sound.play('place'); r.img.destroy();
      return false;
    });
    if (this.fainting) return;
    this.shots = this.shots.filter(s => {
      s.left -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
      s.img.setPosition(s.x, s.y); if (!s.arrow) s.img.setAngle(now360(s.left)); s.glow?.setPosition(s.x, s.y);
      const f = this.foes.find(f => !f.asleep && scene.folk.fair(f) && Math.hypot(f.x - s.x, f.y - 7 - s.y) < 13 + (f.reach || 0) / 2);
      if (f) this.strike(f, s.dmg, s.vx, s.vy, s.arrow ? 'bow' : 'fire');
      const prey = !f && scene.life.at(s.x, s.y);
      if (prey) scene.life.strike(prey, s.dmg);
      if (!f && !prey && s.left > 0 && !scene.builder.solidAt(s.x, s.y + 6) && !scene.hits(s.x, s.y, t => t.k.hw && !t.gone && Math.abs(t.x - s.x) < t.k.hw && Math.abs(t.y - 4 - s.y) < 7)) return true;
      scene.sparks[s.arrow ? 'bitWood' : 'bitFire'].explode(s.arrow ? 4 : 14, s.x, s.y); s.img.destroy(); s.glow?.destroy();
      return false;
    });
  }
}
const now360 = t => Math.floor(t * 20) * 90;
