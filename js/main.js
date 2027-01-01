{
  const $ = id => document.getElementById(id);
  const ITEMS = { wood: 'Træ', stone: 'Sten', crystal: 'Krystaller', blue: 'Blå svampe', red: 'Røde svampe', berry: 'Bær', meat: 'Råt kød', cooked: 'Stegt kød', herb: 'Urter', pelt: 'Skind', edible: 'Spisesvampe', toxic: 'Giftsvampe', fried: 'Stegte svampe', manabrew: 'Manabryg', lifebrew: 'Livsbryg', elixir: 'Eliksir' };
  const PLUCK = g => g === 'shroom' || g === 'berry' || g === 'herb', EDIBLE = Object.keys(MEALS), TAPS = { herb: 'Tag en urt (H)', pelt: 'Sy en kappe (K)' }, EXTRA = ['berry', 'meat', 'cooked', 'herb', 'pelt', 'edible', 'toxic', 'fried', 'manabrew', 'lifebrew', 'elixir'], CRAFTED = ['axe', 'sledge', 'bow'];
  const SPEED = 88, REACH = 30;
  // Sten og krystaller kommer ikke igen. Et fældet træ bliver først til en spire og er stort igen efter tre døgn.
  const REGROW = { wood: 1440e3, stone: Infinity, crystal: Infinity, blue: 1200e3, red: 180e3, berry: 840e3, herb: 900e3, edible: 1200e3, toxic: 1500e3 }, MAX_LOOSE = 200;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let saved = null;
  const state = { spell: 'wand', area: 'forest', areas: {}, x: World.START.x, y: World.START.y, bag: { wood: 0, stone: 0, crystal: 0, blue: 0, red: 0, berry: 0, meat: 0, cooked: 0, herb: 0, pelt: 0, edible: 0, toxic: 0, fried: 0, manabrew: 0, lifebrew: 0, elixir: 0 }, mode: null, food: 100, water: 100, warm: 100, rest: 100, ill: {}, age: {}, cloak: 0, known: {}, hp: NIGHT.hp, time: .05, day: 1, mana: RULES.mana, tools: { axe: 0, sledge: 0, bow: 0 }, tool: 'wand', playing: false };
  // Hvor stort verdenen vises. Standarden følger skærmen, og spillerens eget valg huskes på enheden.
  const ZOOMS = [1.5, 2, 3, 4], ZKEY = 'magisk-skov-zoom', CELL = 64, BLOCK = 256, TILE = 128;
  let zoom = null; try { zoom = ZOOMS.find(z => z === +localStorage.getItem(ZKEY)) || null; } catch {}
  let art;

  const drawBag = got => {
    for (const li of $('bag').children) {
      const k = li.dataset.k;
      li.hidden = !state.bag[k] && EXTRA.includes(k);
      li.classList.toggle('stale', state.age[k] >= 1);
      li.querySelector('span').textContent = state.bag[k];
      (li.querySelector('button') || li).setAttribute('aria-label', `${ITEMS[k]}: ${state.bag[k]}`);
      if (k === got) { li.classList.remove('pop'); void li.offsetWidth; li.classList.add('pop'); }
    }
  };

  class Forest extends Phaser.Scene {
    create() {
      for (const [k, c] of Object.entries(art)) this.textures.addCanvas(k, c);
      this.rune = this.add.image(World.RUNE.x, World.RUNE.y, 'glowBlue').setScale(1.7, 1.25).setBlendMode('ADD').setDepth(-5);

      this.things = []; this.solid = []; this.gather = []; this.trees = []; this.gates = [];

      this.cells = new Map(); this.blocks = []; this.tiles = new Map(); this.faded = new Set(); this.flicker = [];

      // Glimt og ildfluer holder sig omkring figuren, så de rækker til en stor verden.
      this.shine = Array.from({ length: 60 }, (_, i) => i).map(i => {
        const at = () => { for (let n = 0; n < 24; n++) { const x = state.x + (Math.random() - .5) * 900, y = state.y + (Math.random() - .5) * 640; if (World.wet(x, y) && World.shore(x, y) < -14) return [x, y]; } return [-50, -50]; };
        const s = this.add.image(-50, -50, 'bitWater').setScale(3 + i % 3, 1).setDepth(-8).setAlpha(0); s.at = at;
        if (!calm) this.tweens.add({ targets: s, alpha: .8, duration: 900 + i * 13, delay: i * 60, yoyo: true, repeat: -1, repeatDelay: 500, onRepeat: () => { [s.x, s.y] = at(); } });
        return s;
      });
      this.flies = Array.from({ length: 45 }, (_, i) => ({ s: this.add.image(0, 0, 'glowGold').setBlendMode('ADD').setDepth(5000).setScale(.8), x: Math.random() * 1400, y: Math.random() * 1000, p: i * 1.7 }));

      this.hero = this.add.image(state.x, state.y, 'down0').setOrigin(.5, 24 / 26);
      this.wand = this.add.image(0, 0, 'wand').setOrigin(.5, 1).setVisible(false);
      this.arrow = this.add.image(0, 0, 'arrow').setDepth(6000).setVisible(false);
      this.face = 'down'; this.flip = false; this.look = { x: 0, y: 1 }; this.walked = 0; this.nextSwing = 0; this.drops = []; this.loose = []; this.held = false;
      this.sparks = Object.fromEntries(['bitWood', 'bitStone', 'bitCrystal', 'bitLeaf', 'bitDark', 'bitFire', 'bitGreen'].map(k => [k,
        this.add.particles(0, 0, k, { speed: { min: 25, max: 75 }, gravityY: 130, lifespan: 480, emitting: false }).setDepth(5500)]));

      const cam = this.cameras.main;
      this.fit = () => {
        const { width, height } = this.scale, least = Math.max(width / World.W, height / World.H);
        const z = zoom || Math.max(2, Math.round(Math.min(width / 560, height / 330)));
        cam.setBounds(0, 0, World.W, World.H); cam.setZoom(Math.max(z, least));
      };
      this.scale.on('resize', this.fit);
      cam.startFollow(this.hero, false, calm ? 1 : .14, calm ? 1 : .14, 0, 12);
      this.builder = new Builder(this, state, () => { drawBag(); this.belt.draw(); Save.touch(); });
      this.belt = new Toolbelt(state, (...a) => this.builder.say(...a), () => { drawBag(); this.builder.refresh(); this.belt.draw(); Save.touch(); });
      this.night = new Night(this, state, (...a) => this.builder.say(...a), calm);
      this.folk = new Folk(this, state, (...a) => this.builder.say(...a));
      this.life = new Life(this, state, calm);
      this.colony = new Colony(this, state, (...a) => this.builder.say(...a));
      this.needs = new Needs(this, state, (...a) => this.builder.say(...a));
      this.icon = icon; this.items = ITEMS;
      this.cooked = (k = 'cooked') => { drawBag(k); Save.touch(); }; this.ended = ended;
      this.savedAt = { x: state.x, y: state.y, now: 0 };
      this.restore(saved);
      ready();
    }

    // Skjuler blomster, svampe og stubbe, hvor der er bygget.
    cover(tx, ty) {
      for (const t of this.near(tx * T + 8, ty * T + 8, 28)) {
        const cells = [[Math.floor((t.x - 4) / T), Math.floor((t.y - 2) / T)], [Math.floor((t.x + 4) / T), Math.floor((t.y - 2) / T)]];
        if (!cells.some(([x, y]) => x === tx && y === ty)) continue;
        const free = !cells.some(([x, y]) => this.builder.covered(x, y));
        if (!t.k.hw) { t.img.setVisible(free && (!t.gone || !!t.k.bare)); t.glow?.setVisible(free && !t.gone); } else t.stump?.setVisible(free);
      }
    }
    clear(t, at) {
      t.gone = at;
      if (t.k.gives === 'wood') t.stump = this.add.image(t.x, t.y, 'stump').setOrigin(.5, 13 / 18).setDepth(t.y);
      if (t.k.bare) t.img.setTexture(t.k.bare); else t.img.setVisible(false);
      t.glow?.setVisible(false);
      if (!t.shown) this.show(t, false);
    }
    grow(t) {
      t.gone = 0; t.hits = t.k.hits; t.stump?.destroy(); t.stump = null; t.sap = 0;
      if (t.k.bare) t.img.setTexture(t.kind);
      t.img.setVisible(true); t.glow?.setVisible(true);
    }
    // Et træ på vej op igen: en spire, der langsomt bliver større på stubbens plads.
    sprout(t) {
      const p = (Date.now() - t.gone) / REGROW.wood, s = p < .3 ? 0 : Math.min(.75, .15 + Math.floor((p - .3) * 12) / 12);
      if (s === (t.sap || 0) || !t.stump) return;
      t.sap = s;
      if (s) t.stump.setTexture(t.kind).setOrigin(.5, t.k.base / art[t.kind].height).setScale(s); else t.stump.setTexture('stump').setOrigin(.5, 13 / 18).setScale(1);
    }
    // Tager n stumper af en stor forekomst. Den bliver mindre og mindre, og til sidst er den væk for altid. Giver det, der var.
    mine(t, n) {
      n = Math.min(n, t.left); t.left -= n; t.hits = t.k.hits; this.heft(t);
      return n;
    }
    heft(t) {
      if (t.left > 0) { const s = .7 + .3 * t.left / t.k.holds; t.img.setScale(s); return; }
      t.gone = 1; t.img.setVisible(false); if (t.glow) { this.tweens.killTweensOf(t.glow); t.glow.setVisible(false); }
    }
    // Stiller noget nyt op i verdenen, mens man er der.
    raise(o) {
      const t = this.addThing(o), x = Math.floor(t.x / BLOCK) * BLOCK, y = Math.floor(t.y / BLOCK) * BLOCK;
      this.things.push(t); this.index(t); if (t.k.hw) this.solid.push(t); if (t.k.flicker) this.flicker.push(t);
      let b = this.blocks.find(b => b.x === x && b.y === y); if (!b) this.blocks.push(b = { x, y, on: false, list: [] });
      b.list.push(t); this.show(t, b.on);
      return t;
    }
    uproot(t) {
      t.img.destroy(); t.glow?.destroy(); t.stump?.destroy(); t.gone = 1; this.faded.delete(t);
      for (const k of ['things', 'solid', 'gather', 'trees']) this[k] = this[k].filter(o => o !== t);
      for (const list of [...this.cells.values(), ...this.blocks.map(b => b.list)]) { const i = list.indexOf(t); if (i >= 0) list.splice(i, 1); }
    }
    // En ny lejr bliver til: træerne ryddes, jorden trædes flad, og telte og bål kommer op.
    found(c) {
      for (const t of this.near(c.x, c.y, c.r + 6)) if (t.k.hw) this.uproot(t);
      for (const o of World.campThings(c)) this.raise(o);
      this.wipeGround(); this.ground(this.view(), true);
    }
    // Ting ligger i felter, så man kun skal se på dem, der er tæt på.
    index(t) { const k = Math.floor(t.x / CELL) * 1000 + Math.floor(t.y / CELL), c = this.cells.get(k); c ? c.push(t) : this.cells.set(k, [t]); }
    near(x, y, r) {
      const out = [];
      for (let i = Math.floor((x - r) / CELL); i <= (x + r) / CELL; i++) for (let j = Math.floor((y - r) / CELL); j <= (y + r) / CELL; j++) for (const t of this.cells.get(i * 1000 + j) || []) if (Math.hypot(t.x - x, t.y - y) <= r) out.push(t);
      return out;
    }
    hits(x, y, test) {
      for (let i = Math.floor((x - 32) / CELL); i <= (x + 32) / CELL; i++) for (let j = Math.floor((y - 32) / CELL); j <= (y + 32) / CELL; j++) { const c = this.cells.get(i * 1000 + j); if (c && c.some(test)) return true; }
      return false;
    }
    // Kun det, kameraet kan se, bliver tegnet.
    show(t, on) { t.shown = on; for (const o of [t.img, t.glow, t.stump]) if (o) on ? o.addToDisplayList() : o.removeFromDisplayList(); }
    view() {
      const cam = this.cameras.main, w = this.scale.width / cam.zoom, h = this.scale.height / cam.zoom, half = (a, n, max) => n >= max ? (max - n) / 2 : Math.max(0, Math.min(max - n, a - n / 2));
      return { x: half(cam.midPoint.x, w, World.W), y: half(cam.midPoint.y, h, World.H), w, h };
    }
    cull(v) {
      for (const b of this.blocks) {
        const on = b.x < v.x + v.w + 60 && b.x + BLOCK > v.x - 60 && b.y < v.y + v.h + 100 && b.y + BLOCK > v.y - 40;
        if (on !== b.on) { b.on = on; for (const t of b.list) this.show(t, on); }
      }
    }
    // Maler jorden, hvor kameraet er, og lidt ad gangen lige uden for, så det ikke hakker.
    ground(v, all) {
      const last = [Math.ceil(World.W / TILE) - 1, Math.ceil(World.H / TILE) - 1], range = pad => [Math.max(0, Math.floor((v.x - pad) / TILE)), Math.max(0, Math.floor((v.y - pad) / TILE)), Math.min(last[0], Math.floor((v.x + v.w + pad) / TILE)), Math.min(last[1], Math.floor((v.y + v.h + pad) / TILE))];
      const each = (pad, f) => { const [a, b, c, d] = range(pad); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (f(i, j)) return true; };
      const work = (i, j, ms) => {
        const key = i + ',' + j; let t = this.tiles.get(key);
        if (!t) this.tiles.set(key, t = { job: World.paint(i * TILE, j * TILE, TILE) });
        if (!t.job || !t.job.step(ms)) return !!t.job;
        t.name = 'ground_' + key; this.textures.addCanvas(t.name, t.job.c);
        t.img = this.add.image(i * TILE, j * TILE, t.name).setOrigin(0).setDepth(-10); t.job = null;
        return true;
      };
      const end = performance.now() + (all ? 1e9 : 10);
      if (each(2, (i, j) => { work(i, j, end - performance.now()); return performance.now() > end; })) return;
      each(150, (i, j) => work(i, j, 3));
    }
    wipeGround() { for (const t of this.tiles.values()) if (t.img) { t.img.destroy(); this.textures.remove(t.name); } this.tiles.clear(); }
    restore(data) {
      if (data?.mode === 'hard' && data.hp <= 0) data = null; // man døde på Hård, lige før siden blev lukket
      // Verdener fra før der var et valg fortsætter på Normal. En helt ny verden spørger.
      state.mode = !data || data.mode === null ? null : data.mode === 'hard' ? 'hard' : 'normal';
      state.news = !data ? 0 : data.food === undefined ? 1 : data.warm === undefined ? 2 : data.stash === undefined ? 3 : data.folk === undefined ? 4 : !data.colony ? 5 : !data.seen ? 6 : 0;
      data = Colony.upgrade(data);
      // Skoven ligger yderst i det gemte, som den altid har gjort. De nye områder ligger under areas.
      state.areas = { ...Object.fromEntries(Object.keys(World.AREAS).map(k => [k, data?.areas?.[k]])), forest: data };
      const area = Object.hasOwn(World.AREAS, data?.area ?? '') ? data.area : 'forest';
      for (const k of Object.keys(ITEMS)) state.bag[k] = Math.max(0, Math.floor(+data?.bag?.[k] || 0));
      // Før trin 3 var alle svampe ens. De gamle deles ligeligt i blå og røde.
      const old = Math.max(0, Math.floor(+data?.bag?.shroom || 0));
      state.bag.blue += Math.ceil(old / 2); state.bag.red += Math.floor(old / 2);
      state.known = Object.fromEntries(Object.keys(TOOLS).filter(k => TOOLS[k].spell && data?.known?.[k] === true).map(k => [k, true]));
      state.mana = data && Number.isFinite(data.mana) ? Math.max(0, Math.min(RULES.mana, data.mana)) : RULES.mana;
      for (const k of CRAFTED) state.tools[k] = Math.max(0, Math.min(RULES.life, Math.floor(+data?.tools?.[k] || 0)));
      state.tool = Object.hasOwn(TOOLS, data?.tool ?? '') && this.belt.has(data.tool) ? data.tool : 'wand';
      state.spell = MAGIC.includes(data?.spell) ? data.spell : MAGIC.includes(state.tool) ? state.tool : 'wand'; this.belt.close();
      this.belt.rearm();
      this.needs.load(data); this.life.load(data); this.folk.load(data);
      this.night.load(data); this.colony.load(data);
      if (!Object.keys(this.folk.camps).includes('forest:0')) this.folk.of('forest:0').rep = HUMANS.rep;
      this.enter(area,+data?.x || World.START.x, +data?.y || World.START.y);
      drawBag(); this.belt.draw();
    }

    // Det, der skal huskes om området, man står i.
    pack() {
      return {
        chests: this.builder.chests(), built: this.builder.read(), loose: this.loose.map(d => `${d.item}:${Math.round(d.x)},${Math.round(d.y)}`),
        gone: this.gather.filter(t => t.gone && !t.k.holds).map(t => `${t.x},${t.y}:${t.gone}`),
        mined: Object.fromEntries(this.gather.filter(t => t.k.holds && t.left < t.k.holds).map(t => [`${t.x},${t.y}`, t.k.holds - t.left])),
      };
    }
    // Skifter område: rydder det gamle, tegner det nye og lægger det gemte på plads.
    enter(id, x, y) {
      for (const d of [...this.drops, ...this.loose]) d.s.destroy();
      this.drops = []; this.loose = [];
      this.things.forEach(t => { this.tweens.killTweensOf([t.img, t.glow].filter(Boolean)); t.img.destroy(); t.glow?.destroy(); t.stump?.destroy(); });
      this.gates.forEach(g => { g.img.destroy(); g.glow.destroy(); });
      this.things = []; this.gather = []; this.solid = []; this.trees = [];
      this.builder.load({});
      state.area = id; World.use(id);
      this.wipeGround(); this.cells.clear(); this.faded.clear(); this.fit();
      this.things = World.place().map(o => this.addThing(o));
      this.gather = this.things.filter(t => t.k.gives);
      this.trees = this.things.filter(t => t.k.gives === 'wood');
      this.flicker = this.things.filter(t => t.k.flicker);
      this.gates = World.here.gates.map(g => ({ ...g, img: this.add.image(g.x, g.y, 'gate_' + g.to).setOrigin(.5, 47 / 52).setDepth(g.y - 2), glow: this.add.image(g.x, g.y - 16, g.to === 'cave' ? 'glowPink' : g.to === 'wilds' ? 'glowGold' : 'glowBlue').setBlendMode('ADD').setDepth(4000).setScale(.8) }));
      this.solid = [...this.things.filter(t => t.k.hw), ...World.here.gates.flatMap(g => [-16, 16].map(dx => ({ x: g.x + dx, y: g.y - 1, k: { hw: 5, hh: 4 } })))];
      for (const t of this.things) this.index(t);
      for (const t of this.solid) if (!t.img) this.index(t);
      const blocks = new Map();
      for (const t of this.things) {
        const x = Math.floor(t.x / BLOCK) * BLOCK, y = Math.floor(t.y / BLOCK) * BLOCK, k = x + ',' + y;
        if (!blocks.has(k)) blocks.set(k, { x, y, on: false, list: [] });
        blocks.get(k).list.push(t); this.show(t, false);
      }
      this.blocks = [...blocks.values()];
      const data = state.areas[id];
      const gone = new Map(Array.isArray(data?.gone) ? data.gone.map(g => String(g).split(':')) : []);
      for (const t of this.gather) {
        if (t.k.holds) { const used = +data?.mined?.[t.x + ',' + t.y]; if (used > 0) { t.left = Math.max(0, t.k.holds - Math.floor(used)); this.heft(t); } continue; }
        // I gamle verdener ville stenene være kommet igen, så dem får man én gang endnu.
        const at = +gone.get(t.x + ',' + t.y); if (at && !(t.k.gives === 'stone' && !data.mined)) this.clear(t, Math.min(at, Date.now()));
      }
      for (const l of Array.isArray(data?.loose) ? data.loose.slice(-MAX_LOOSE) : []) {
        const m = /^(wood|stone|crystal|meat|pelt|berry|cooked):(\d+),(\d+)$/.exec(l);
        if (m) this.lay(m[1], +m[2], +m[3]);
      }
      this.builder.load(data?.built); this.builder.fill(data?.chests);
      this.rune.setVisible(id === 'forest');
      for (const f of this.flies) f.s.setVisible(id === 'forest' || id === 'wilds');
      for (const s of this.shine) [s.x, s.y] = s.at();
      state.x = x; state.y = y; this.colony.enter();
      this.moveTo(x, y);
      this.night.enter(); this.life.enter();
      const v = this.view(); this.cull(v); this.ground(v, true);
    }
    travel(id, x, y) {
      if (id === state.area) { this.moveTo(x, y); this.night.clear(); this.night.enter(); return; }
      state.areas[state.area] = this.pack();
      this.enter(id, x, y);
    }
    // Går man ind mellem søjlerne, kommer man ud af porten i det andet område.
    useGate(still) {
      // Holder man stadig samme retning, når man er kommet igennem, må man ikke ryge direkte tilbage.
      // Slipper man midt i porten, skal man først ud af den igen.
      const g = this.gates.find(g => Math.abs(g.x - state.x) < 10 && Math.abs(g.y - 2 - state.y) < 6);
      if (this.arrived && (!still || g)) return;
      this.arrived = false;
      if (this.leaving || !state.playing || this.night.fainting) return;
      if (!g) return;
      this.leaving = true; Sound.play('gate');
      const cam = this.cameras.main, from = state.area;
      if (this.builder.on) this.builder.toggle();
      cam.fadeOut(300);
      this.time.delayedCall(330, () => {
        const back = World.AREAS[g.to].gates.find(o => o.to === from);
        this.travel(g.to, back.x, back.y + 20);
        this.face = 'down'; this.look = { x: 0, y: 1 }; this.leaving = false; this.arrived = true;
        cam.fadeIn(400); this.builder.say(World.here.name, 3000); Save.touch();
      });
    }

    // Flytter figuren, og finder det nærmeste ledige sted, hvis der står noget i vejen.
    moveTo(px, py) {
      state.x = px; state.y = py; this.push = null;
      if (this.blocked(state.x, state.y)) {
        const { x, y } = state;
        out: for (let r = 4; r < 400; r += 4) for (let a = 0; a < 6.28; a += .3) {
          const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
          if (!this.blocked(nx, ny)) { state.x = nx; state.y = ny; break out; }
        }
      }
      this.hero.setPosition(state.x, state.y);
      const cam = this.cameras.main;
      cam.centerOn(state.x, state.y - 12); cam.midPoint.set(state.x, state.y - 12);
      this.savedAt = { x: state.x, y: state.y, now: this.time.now };
    }
    turn(dx, dy) {
      const m = Math.hypot(dx, dy) || 1;
      this.face = Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down'; this.flip = dx < 0; this.look = { x: dx / m, y: dy / m };
    }

    addThing(o) {
      const k = World.KINDS[o.kind], h = art[o.kind].height;
      const t = { ...o, k, hits: k.hits, left: k.holds, img: this.add.image(o.x, o.y, o.kind).setOrigin(.5, k.base / h).setDepth(o.y) };
      if (k.gives !== 'crystal') t.img.setFlipX(Art.hash(o.x, o.y) > .5);
      if (k.glow) {
        t.glow = this.add.image(o.x, o.y - 9, k.glow).setBlendMode('ADD').setDepth(4000).setScale(k.hw ? .9 : .4);
        if (!calm && k.hw) this.tweens.add({ targets: t.glow, alpha: .5, scale: .75, duration: 1500 + (o.x % 7) * 120, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      return t;
    }

    // ghost: må gå gennem mure, så ingen væsner sidder fast.
    blocked(x, y, ghost) {
      if (x < 22 || y < 40 || x > World.W - 22 || y > World.H - 8) return true;
      if (World.water(x - 4, y - 3) || World.water(x + 4, y - 3) || World.water(x - 4, y + 1) || World.water(x + 4, y + 1)) return true;
      for (const dx of [-4, 4]) for (const dy of [-3, 1]) if (this.builder?.solidAt(x + dx, y + dy)) return true;
      return this.hits(x, y, t => t.k.hw && !t.gone && !(ghost && t.k.wall) && Math.abs(t.x - x) < t.k.hw + 4 && Math.abs(t.y - y) < t.k.hh + 2);
    }

    // Intet vokser op igennem det, man har bygget.
    builtOn(o) {
      for (let x = Math.floor((o.x - o.k.hw - 4) / T); x <= Math.floor((o.x + o.k.hw + 4) / T); x++)
        for (let y = Math.floor((o.y - o.k.hh - 3) / T); y <= Math.floor((o.y + o.k.hh + 3) / T); y++) if (this.builder.covered(x, y)) return true;
      return false;
    }

    target() {
      let best = null, score = REACH;
      for (const t of this.near(state.x, state.y, 58)) {
        if (!t.k.gives || t.gone || !t.img?.visible) continue;
        const dx = t.x - state.x, dy = t.y - state.y;
        if (Math.abs(dx) > 40 || Math.abs(dy) > 40) continue;
        const wrong = !PLUCK(t.k.gives) && !this.belt.has(this.belt.fit(t.k.gives)) ? 14 : 0, d = Math.max(0, Math.hypot(dx, dy) - t.k.hw / 2), ahead = (dx * this.look.x + dy * this.look.y) / (Math.hypot(dx, dy) || 1);
        if (d < REACH && d - ahead * 9 + wrong < score + (best ? 0 : 14)) { score = d - ahead * 9 + wrong; best = t; }
      }
      return best;
    }

    got(item) {
      Sound.play('pick');
      const fungus = { blue: 'En blå svamp! Kog den til manabryg ved et bål. Rå er den giftig', red: 'En rød svamp. Tre af dem kan koges til livsbryg ved et bål. Rå er de giftige', edible: 'En spisesvamp! Steg to af dem ved et bål. Rå er de giftige', toxic: 'En giftsvamp! To af dem kan brygges til eliksir med en urt. Den giver 30 liv' }[item];
      if (fungus && !state.told?.[item]) { state.told = { ...state.told, [item]: 1 }; this.builder.say(fungus, 6000); }
      if (item === 'berry' && !state.told?.berry) { state.told = { ...state.told, berry: 1 }; this.builder.say('Tryk på bærrene i tasken, eller tryk F, for at spise', 5000); }
      if (item === 'meat' && !state.told?.meat) { state.told = { ...state.told, meat: 1 }; this.builder.say('Steg kødet ved et bål. Bål finder du under Byg', 5000); }
      if (item === 'herb' && !state.told?.herb) { state.told = { ...state.told, herb: 1 }; this.builder.say('En urt! Er du syg, så tryk på den i tasken', 5000); }
      if (item === 'pelt' && !state.told?.pelt) { state.told = { ...state.told, pelt: 1 }; this.builder.say('Skind kan blive til en varm kappe. Tryk på det i tasken', 5000); }
      this.needs.mix(state.bag, state.age, item, 1, 0); state.bag[item]++; drawBag(item); this.builder.refresh(); this.belt.draw(); Save.touch(); }

    // Om knappen høster det, man står ved, eller bruger den valgte kampbesværgelse.
    harvests(t) {
      if (!t) return false;
      const k = state.tool;
      if (!TOOLS[k].spell) return true;
      if (this.night.nearest(110)) return false;
      if (PLUCK(t.k.gives)) return true;
      return this.night.phase === 'day' && !(k === 'sprout' && this.night.stubs().length);
    }

    // Ét slag, ét pluk eller én besværgelse på det, man står ved.
    work(t, now, fresh) {
      this.belt.close();
      const tool = state.tool, foe = this.night.nearest(TOOLS[tool].spell ? 110 : 30);
      if (TOOLS[tool].spell && !this.harvests(t)) {
        if (!fresh) return;
        this.nextSwing = now + TOOLS[tool].pause;
        const why = this.belt.short(tool);
        if (why) { Sound.play('no'); return this.builder.say(why, 2500); }
        if (this.night.cast(tool)) { this.belt.pay(tool); this.wave(); }
        return;
      }
      if (foe && TOOLS[tool].hurt && this.belt.has(tool)) {
        this.nextSwing = now + TOOLS[tool].pause; this.turn(foe.x - state.x, foe.y - state.y);
        this.swing(tool, foe, () => { this.night.strike(foe, TOOLS[tool].hurt, foe.x - state.x, foe.y - state.y, tool); this.belt.wear(tool); });
        return;
      }
      const prey = TOOLS[tool].hurt && this.belt.has(tool) && this.life.nearest(28);
      if (prey) {
        this.nextSwing = now + TOOLS[tool].pause; this.turn(prey.x - state.x, prey.y - state.y);
        this.swing(tool, prey, () => { if (Math.hypot(prey.x - state.x, prey.y - state.y) < 36) this.life.strike(prey, TOOLS[tool].hurt); this.belt.wear(tool); });
        return;
      }
      if (!t) { this.nextSwing = now + 300; return; }
      const why = this.belt.problem(t.k.gives), k = PLUCK(t.k.gives) ? state.tool : this.belt.fit(t.k.gives);
      if (why) { this.nextSwing = now + 300; if (fresh) Sound.play('no'); if (fresh) this.builder.say(why, 2500); return; }
      if (PLUCK(t.k.gives)) { this.nextSwing = now + 400; this.smash(t, 1); return; }
      if (k !== state.tool) { state.tool = k; this.belt.draw(); }
      if (k === 'wand') {
        if (!fresh) return; // hold ikke nede: hver besværgelse er et valg
        this.nextSwing = now + TOOLS.wand.pause;
        this.belt.pay('wand');
        this.swing('wand', t, () => this.cast(t));
        return;
      }
      this.nextSwing = now + TOOLS[k].pause;
      this.swing(k, t, () => { if (t.gone) return; this.hit(t); this.belt.wear(k); });
    }

    // Tryllestaven løftes, når man kaster en besværgelse.
    wave() {
      const side = this.look.x < 0 ? -1 : 1; this.tweens.killTweensOf(this.wand);
      this.wand.setTexture('wand').setFlipX(false).setPosition(state.x + side * 7, state.y - 5).setDepth(state.y + 1).setAngle(side * -25).setVisible(true);
      this.tweens.add({ targets: this.wand, angle: side * 60, duration: 260, ease: 'Quad.out', onComplete: () => this.wand.setVisible(false) });
    }
    swing(k, t, done) {
      const side = Math.sign(t.x - state.x) || 1;
      this.wand.setTexture(k).setFlipX(k === 'axe' && side > 0).setPosition(state.x + side * 7, state.y - 5).setDepth(state.y + 1).setAngle(side * -50).setVisible(true);
      this.tweens.add({ targets: this.wand, angle: side * 95, duration: 210, ease: 'Quad.in', onComplete: () => { this.wand.setVisible(false); done(); } });
    }

    cast(t) {
      Sound.play('spell');
      const ball = this.add.image(state.x, state.y - 14, 'glowPink').setBlendMode('ADD').setDepth(5400).setScale(.5);
      this.tweens.add({ targets: ball, x: t.x, y: t.y - 12, duration: 200, onComplete: () => {
        if (!calm) this.cameras.main.shake(160, .004);
        this.tweens.add({ targets: ball, scale: 2, alpha: 0, duration: 350, onComplete: () => ball.destroy() });
        this.sparks.bitLeaf.explode(16, t.x, t.y - 12);
        // Magien er voldsom, så én stump går tabt.
        if (!t.gone) this.smash(t, t.k.n - 1);
      } });
    }

    bits(t, n) {
      const g = t.k.gives, bit = g === 'berry' || g === 'herb' ? 'bitLeaf' : g === 'shroom' ? (t.kind === 'shroomA' ? 'bitCrystal' : 'bitLeaf') : g === 'wood' ? (t.kind === 'blossom' ? 'bitLeaf' : 'bitWood') : g === 'stone' ? 'bitStone' : 'bitCrystal';
      this.sparks[bit].explode(n, t.x, t.y - 9);
    }

    hit(t) {
      if (--t.hits <= 0) return this.smash(t, t.k.n);
      this.bits(t, 7); Sound.play(t.k.gives);
      if (!calm) this.tweens.add({ targets: t.img, x: { from: t.x - 2, to: t.x }, duration: 200, ease: 'Bounce.out' });
    }

    smash(t, n) {
      this.bits(t, 18); if (!t.k.item) Sound.play(t.k.gives === 'crystal' ? 'crystal' : 'fall');
      if (t.k.holds) { n = this.mine(t, n); if (t.gone) this.builder.say(t.k.gives === 'crystal' ? 'Krystallen er brugt op' : 'Stenen er brugt op', 2500); } else this.clear(t, Date.now());
      const item = t.k.item || t.k.gives;
      if (t.k.item) for (let i = 0; i < (t.k.yield || 1); i++) this.drops.push({ s: this.add.image(t.x + i * 7, t.y - 8, 'item_' + item).setDepth(t.y + 2).setScale(.8), item, vx: i * 8, vy: -10, age: -i * .12 });
      else for (let i = 0; i < n; i++) {
        // Stumperne skal lande et sted, man kan gå hen.
        let x = state.x, y = state.y;
        for (let k = 0; k < 24; k++) {
          const a = i / n * 6.28 + k * .7 + t.x, r = 13 + (i * 5 + k) % 12, nx = t.x + Math.cos(a) * r, ny = t.y + Math.sin(a) * r * .7;
          if (!this.blocked(nx, ny) && (k > 15 || Math.hypot(nx - state.x, ny - state.y) > 15)) { x = nx; y = ny; break; }
        }
        const d = this.lay(item, x, y);
        d.fly = true; d.s.setPosition(t.x, t.y - 12);
        this.tweens.add({ targets: d.s, x, duration: 380 });
        this.tweens.add({ targets: d.s, y, duration: 380, ease: 'Bounce.out', onComplete: () => { d.fly = false; } });
      }
      Save.touch();
    }

    lay(item, x, y) {
      const d = { item, x, y, s: this.add.image(x, y, 'item_' + item).setOrigin(.5, .8).setScale(.8).setDepth(y - 2) };
      this.loose.push(d);
      if (this.loose.length > MAX_LOOSE) this.loose.shift().s.destroy();
      return d;
    }

    update(now, ms) {
      const dt = Math.min(ms, 50) / 1000, c = state.playing && !this.night.fainting && !this.leaving ? Controls.read() : { x: 0, y: 0, act: false };
      if (this.push) {
        const p = this.push, x = p.x * dt, y = p.y * dt;
        if (!this.blocked(state.x + x, state.y)) state.x += x;
        if (!this.blocked(state.x, state.y + y)) state.y += y;
        p.x *= Math.exp(-9 * dt); p.y *= Math.exp(-9 * dt);
        if (Math.hypot(p.x, p.y) < 6) this.push = null;
      }
      if (c.x || c.y) {
        const v = SPEED * (this.night.chill > 0 ? .55 : 1) * this.needs.speed, mx = c.x * v * dt, my = c.y * v * dt, was = Math.floor(this.walked / 2);
        let moved = 0;
        if (!this.blocked(state.x + mx, state.y)) { state.x += mx; moved += Math.abs(mx); }
        if (!this.blocked(state.x, state.y + my)) { state.y += my; moved += Math.abs(my); }
        this.look = { x: c.x, y: c.y };
        this.face = Math.abs(c.x) > Math.abs(c.y) * .9 ? 'side' : c.y < 0 ? 'up' : 'down';
        if (this.face === 'side') this.flip = c.x < 0;
        this.walked = moved ? this.walked + dt * 8 : 0;
        if (Math.floor(this.walked / 2) !== was) Sound.play('step');
      } else this.walked = 0;
      this.needs.veil();
      const step = this.walked ? [1, 0, 2, 0][Math.floor(this.walked) % 4] : 0;
      this.hero.setTexture(this.face + step + (state.cloak ? '_' + state.cloak : '')).setFlipX(this.face === 'side' && this.flip).setPosition(state.x, state.y).setDepth(state.y);

      const building = this.builder.on, fresh = c.act && !this.held, t = state.playing && !building ? this.target() : null;
      const can = state.playing && !building && !this.leaving && !this.night.fainting, spot = can ? this.needs.spot(t) : null;
      const aim = can && state.tool === 'bow' && this.belt.has('bow') && (this.night.nearest(Math.min(170, this.needs.sight)) || this.life.nearest(Math.min(170, this.needs.sight)));
      this.needs.hint(spot);
      this.arrow.setVisible(!spot && !aim && this.harvests(t));
      this.held = c.act;
      if (state.playing) this.belt.rest(dt, this.needs.mana);
      if (t) this.arrow.setTexture(this.belt.problem(t.k.gives) ? 'arrowNo' : 'arrow').setPosition(t.x, t.y - { wood: 30, stone: t.k.holds ? 40 : 27, crystal: 48, shroom: 25, berry: 24, herb: 22 }[t.k.gives] + (calm ? 0 : Math.sin(now / 160) * 2));
      this.builder.update(this.look, c.act);
      this.night.update(dt, now);
      this.life.update(dt, now);
      this.useGate(!c.x && !c.y);
      if (!calm) for (const g of this.gates) g.glow.setAlpha(.6 + Math.sin(now / 500) * .25);
      if (spot && c.act && now > this.nextSwing) this.nextSwing = now + this.needs.use(spot, fresh);
      else if (can && c.act && now > this.nextSwing && state.tool === 'bow' && this.belt.has('bow') && (aim || !t)) {
        this.nextSwing = now + TOOLS.bow.pause; this.night.shoot(); this.belt.wear('bow');
        const a = Math.atan2(this.look.y, this.look.x);
        this.wand.setTexture('bow').setFlipX(false).setPosition(state.x + Math.cos(a) * 9, state.y - 1 + Math.sin(a) * 7).setDepth(state.y + (this.look.y < -.5 ? -1 : 1)).setRotation(a).setVisible(true);
        this.time.delayedCall(260, () => this.wand.texture.key === 'bow' && this.wand.setVisible(false));
      } else if (!building && c.act && now > this.nextSwing) {
        if (this.harvests(t)) this.turn(t.x - state.x, t.y - state.y);
        this.work(t, now, fresh);
      }

      // Træer bliver gennemsigtige, når figuren eller en fjende, der jager, står bag dem.
      const who = [state, ...this.night.foes.filter(f => f.hunts && !f.asleep && Math.abs(f.x - state.x) < 260 && Math.abs(f.y - state.y) < 200)];
      for (const w of who) for (const o of this.near(w.x, w.y + 26, 60)) if (o.k.hw && o.img && o.k.base > 30) this.faded.add(o);
      for (const o of this.faded) {
        const behind = who.some(w => w.y < o.y && o.y - w.y < o.k.base - 10 && Math.abs(o.x - w.x) < 24);
        o.img.alpha += ((behind ? .45 : 1) - o.img.alpha) * .2;
        if (!behind && o.img.alpha > .99) { o.img.alpha = 1; this.faded.delete(o); }
      }
      const v = this.view(); this.cull(v); this.ground(v);
      if (!calm) for (const o of this.flicker) if (o.shown) o.img.setTexture(Math.floor(now / 140 + o.x) % 2 ? 'campfire1' : 'campfire').setFlipX(Math.floor(now / 230 + o.x) % 2 > 0);
      this.drops = this.drops.filter(d => {
        d.age += dt;
        const dx = state.x - d.s.x, dy = state.y - 8 - d.s.y, m = Math.hypot(dx, dy) || 1;
        if (d.age < .35) { d.s.x += d.vx * dt; d.s.y += d.vy * dt - Math.cos(d.age / .35 * Math.PI) * 60 * dt; return true; }
        if (m < 7) { this.got(d.item); d.s.destroy(); return false; }
        const v = Math.min(m, (90 + d.age * 90) * dt);
        d.s.x += dx / m * v; d.s.y += dy / m * v;
        return true;
      });
      // Stumper bliver liggende, til man går hen over dem.
      this.loose = this.loose.filter(d => {
        if (d.fly || Math.hypot(d.x - state.x, d.y - state.y) > 12) return true;
        d.s.destroy(); this.got(d.item); return false;
      });
      if (now > (this.nextGrow || 0) && (this.nextGrow = now + 1000)) for (const o of this.gather) if (o.gone && o.k.gives === 'wood' && (this.sprout(o), false)) continue; else if (o.gone && Date.now() - o.gone > REGROW[o.k.item || o.k.gives] && Math.hypot(o.x - state.x, o.y - state.y) > 60 && !this.builtOn(o)) this.grow(o);
      const s = this.savedAt;
      if (state.playing && now - s.now > 8000) {
        if (Math.hypot(s.x - state.x, s.y - state.y) > 8) { s.x = state.x; s.y = state.y; Save.touch(); }
        s.now = now;
      }
      if (!calm) this.rune.setAlpha(.55 + Math.sin(now / 900) * .3);
      const wrap = (a, lo, n) => lo + ((a - lo) % n + n) % n, mx = v.x + v.w / 2 - 700, my = v.y + v.h / 2 - 500;
      if (state.area === 'forest' || state.area === 'wilds') for (const f of this.flies) {
        const x = wrap(f.x, mx, 1400), y = wrap(f.y, my, 1000);
        if (calm) f.s.setPosition(x, y); else f.s.setPosition(x + Math.sin(now / 2300 + f.p) * 34, y + Math.cos(now / 1700 + f.p * 2) * 22).setAlpha(.45 + Math.sin(now / 420 + f.p) * .45);
      }
    }
  }

  // Normal eller Hård vælges, når en ny verden begynder.
  const choose = () => { state.playing = false; $('intro').hidden = false; $('mode').hidden = false; $('start').hidden = true; $('normal').focus(); };
  const ended = (day, why) => { $('deadsay').textContent = `${why ? `Du døde af ${why}` : 'Du faldt i kamp'} på dag ${day}. På Hård er det slut, når man dør, så her begynder en ny historie.`; $('dead').hidden = false; $('newlife').focus(); };
  const play = () => {
    if (!state.mode) return choose();
    state.playing = true;
    Sound.start();
    $('intro').hidden = true; $('hud').hidden = false; $('build').hidden = false; $('zoom').hidden = false; $('tools').hidden = false;
    if (state.news) { scene().builder.say(state.news === 1 ? 'Nyt: Nu bliver du sulten, tørstig og træt, og du kan fryse. Hold øje med de nye bjælker' : state.news === 2 ? 'Nyt: Nu kan du fryse og blive syg. Bjælken med flammen er din varme' : state.news === 3 ? 'Nyt: Væsnerne er blevet meget stærkere, og de har hver deres vaner. Pas på din mad, når goblinger er tæt på' : state.news === 4 ? 'Nyt: Lejrene er ikke altid dine fjender mere. Gå hen til en, der ikke er vred, og tryk for at tale' : state.news === 6 ? 'Nyt: Vælg besværgelser på tryllestaven. Alle svampe er giftige, når de er rå, så tilbered dem ved et bål. Landsbyer kan få mure og tårne' : 'Nyt: Mennesker er flyttet ind i Hjemskoven, og de er dine venner. Goblinger, orker og trolde bor nu i Vildskoven bag porten mod øst', 11000); state.news = 0; }
    else if (!state.tools.axe && !state.tools.sledge) scene().builder.say('Smadr et træ og en sten med magi, og lav så en økse', 7000);
    if (matchMedia('(pointer:coarse)').matches) Controls.showTouch();
    document.activeElement?.blur();
  };
  const ready = () => {
    $('start').disabled = false; $('start').textContent = 'Spil';
    if (state.resume) play();
  };
  let phaser; // ikke window.game: det navn peger på <div id="game">, indtil spillet er startet
  const scene = () => phaser?.scene.scenes[0];
  const read = () => ({
    x: Math.round(state.x), y: Math.round(state.y), bag: { ...state.bag }, mana: Math.floor(state.mana), tools: { ...state.tools }, tool: state.tool, spell: state.spell, known: { ...state.known }, ...scene().night.save(),
    seen: 6, mode: state.mode, ...scene().needs.save(), ...scene().life.save(), ...scene().folk.save(), ...scene().colony.save(), ...areas(),
  });
  const areas = () => {
    const all = { ...state.areas, [state.area]: scene().pack() }, tidy = a => ({ chests: a?.chests || {}, built: a?.built || {}, loose: a?.loose || [], gone: a?.gone || [], ...(a?.mined && { mined: a.mined }) });
    return { ...tidy(all.forest), area: state.area, areas: Object.fromEntries(Object.keys(World.AREAS).filter(k => k !== 'forest').map(k => [k, all[k] ? tidy(all[k]) : undefined])) };
  };
  const icon = k => art[k].toDataURL();
  const boot = hot => {
    state.resume = !!hot?.playing;
    art = Art.build();
    // Værktøj og beskeder lægger sig under tasken og bjælkerne, også når tasken får en række mere.
    new ResizeObserver(() => { const b = $('needs').getBoundingClientRect().bottom; if (b) document.documentElement.style.setProperty('--hud', Math.round(b) + 'px'); }).observe($('hud').firstElementChild);
    $('bag').innerHTML = Object.keys(ITEMS).map(k => {
      const inside = `<img alt="" src="${icon('item_' + k)}"><span></span>`;
      return `<li data-k="${k}">${EDIBLE.includes(k) ? `<button title="Spis (${{ manabrew: 'Q', lifebrew: 'R', elixir: 'G' }[k] || 'F'})">${inside}</button>` : TAPS[k] ? `<button title="${TAPS[k]}">${inside}</button>` : inside}</li>`;
    }).join('');
    for (const k of EDIBLE) { const b = $('bag').querySelector(`[data-k=${k}] button`); b.onclick = () => { scene().needs.eat(k); b.blur(); }; }
    for (const [k, f] of [['herb', 'cure'], ['pelt', 'sew']]) { const b = $('bag').querySelector(`[data-k=${k}] button`); b.onclick = () => { scene().needs[f](); b.blur(); }; }
    addEventListener('keydown', e => { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && scene()?.needs && state.playing) { if (e.code === 'KeyQ') scene().needs.eat('manabrew'); if (e.code === 'KeyR') scene().needs.eat('lifebrew'); if (e.code === 'KeyG') scene().needs.eat('elixir'); if (e.code === 'KeyF') scene().needs.meal(); if (e.code === 'KeyH') scene().needs.cure(); if (e.code === 'KeyK') scene().needs.sew(); } });
    const speaker = () => { $('sound').innerHTML = `<img alt="" src="${icon(Sound.on ? 'soundOn' : 'soundOff')}"><span>${Sound.on ? 'Slå al lyd fra' : 'Slå lyden til'}</span>`;
      $('music').innerHTML = `<img alt="" src="${icon(Sound.on && Sound.tunes ? 'musicOn' : 'musicOff')}"><span>${Sound.tunes ? 'Slå musikken fra' : 'Slå musikken til'}</span>`; $('music').disabled = !Sound.on; };
    speaker();
    $('sound').onclick = () => { Sound.toggle(); speaker(); };
    $('music').onclick = () => { Sound.toggleTunes(); speaker(); };
    // Tættere på eller længere væk: knap, + og −, eller musehjulet.
    const setZoom = (dir, round) => {
      const cam = scene()?.cameras.main; if (!cam || !state.playing) return;
      const least = Math.max(cam.width / World.W, cam.height / World.H), can = ZOOMS.filter(z => z >= Math.min(least, 4)), i = can.reduce((b, z, n) => Math.abs(z - cam.zoom) < Math.abs(can[b] - cam.zoom) ? n : b, 0);
      zoom = can[round ? (i + dir + can.length) % can.length : Math.max(0, Math.min(can.length - 1, i + dir))];
      try { localStorage.setItem(ZKEY, zoom); } catch {}
      scene().fit();
    };
    $('zoom').onclick = () => { setZoom(-1, true); $('zoom').blur(); };
    addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey && !e.altKey && ['+', '-'].includes(e.key)) setZoom(e.key === '+' ? 1 : -1); });
    let wheel = 0;
    $('game').addEventListener('wheel', e => { e.preventDefault(); if (e.timeStamp - wheel < 180 || Math.abs(e.deltaY) < 4) return; wheel = e.timeStamp; setZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && state.playing) $('sound').click(); });
    // Menuen sætter spillet på pause.
    const menu = open => {
      if (open ? !state.playing || scene().leaving || scene().night.fainting : $('pause').hidden) return;
      state.playing = !open; $('pause').hidden = !open; $('pmain').hidden = false; $('psure').hidden = true;
      $('pmode').textContent = state.mode === 'hard' ? 'Du spiller på Hård' : 'Du spiller på Normal';
      if (open) $('resume').focus(); else document.activeElement?.blur();
    };
    $('menu').onclick = () => menu(true); $('resume').onclick = () => menu(false);
    addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && !$('spells').hidden && state.playing) return scene().belt.close(); if (e.code === 'Escape' && !e.repeat && !scene()?.builder?.on) menu($('pause').hidden); });
    $('again').onclick = () => {
      $('suresay').textContent = `Din verden på denne enhed (dag ${state.day}) bliver slettet med alt, du har bygget og samlet. Den kan ikke hentes igen.`;
      $('pmain').hidden = true; $('psure').hidden = false; $('sureno').focus();
    };
    $('sureno').onclick = () => { $('psure').hidden = true; $('pmain').hidden = false; $('resume').focus(); };
    $('sureyes').onclick = () => { scene().restore(null); Save.touch(); menu(false); choose(); };
    for (const m of ['normal', 'hard']) $(m).onclick = () => { state.mode = m; $('mode').hidden = true; $('start').hidden = false; Save.touch(); play(); };
    $('newlife').onclick = () => { $('dead').hidden = true; choose(); };
    for (const d of $('needs').children) if (d.dataset.k) d.querySelector('img').src = icon('need_' + d.dataset.k);
    for (const b of $('ills').children) b.firstElementChild.src = icon('ill_' + b.dataset.k);
    $('home').firstElementChild.src = icon('house');
    $('clock').innerHTML = `<img alt="Dag" src="${icon('sun')}"><img alt="Nat" src="${icon('moon')}" hidden><span></span>`;
    $('act').innerHTML = `<img alt="" src="${icon('wand')}" style="object-fit:contain">`;
    $('build').innerHTML = `<img alt="" src="${icon('house')}"><span>Byg</span>`;
    $('tools').innerHTML = BELT.map((k, i) => `<button data-k="${k}" title="${k === 'wand' ? 'Tryllestav' : TOOLS[k].name} (${i + 1})"><img alt="" src="${icon(k)}"><small></small>${k === 'wand' ? `<img class="badge" alt="" src="${icon('fire')}" hidden>` : ''}</button>`).join('');
    $('spells').innerHTML = MAGIC.map((k, i) => `<button data-k="${k}" title="${TOOLS[k].name} (${i + 1})"><img alt="" src="${icon(k === 'wand' ? 'smash' : k)}"><span><b>${TOOLS[k].name}</b><em>${TOOLS[k].text}</em></span><small></small></button>`).join('');
    const small = k => PIECES[k]?.joins ? k + '0' : k;
    $('pieces').innerHTML = [...Object.keys(PIECES), 'remove'].map((k, i) => `<button data-k="${k}" title="${PIECES[k]?.name || 'Fjern'} (${i > 9 ? 'X' : (i + 1) % 10})" aria-label="${PIECES[k]?.name || 'Fjern'}"><img alt="" src="${icon(small(k))}"></button>`).join('');
    $('start').onclick = play;
    $('full').onclick = async () => {
      try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); } catch { $('full').hidden = true; }
      $('full').blur();
    };
    $('start').textContent = 'Henter din verden…';
    Save.start({
      read, note: text => { $('note').textContent = text; },
      // Der ligger en verden fra dengang, den fulgte med mellem enheder. Den hører kun til ét sted.
      ask: (old, mine) => new Promise(done => {
        $('oldsay').textContent = `Du har en verden fra før (dag ${+old.day || 1}). Skal den bo på denne enhed?`;
        $('oldno').textContent = mine ? `Nej, behold den her (dag ${+mine.day || 1})` : 'Nej, begynd forfra her';
        $('old').hidden = false; $('start').hidden = true;
        const pick = yes => { $('old').hidden = true; $('start').hidden = false; done(yes); };
        $('oldyes').onclick = () => pick(true); $('oldno').onclick = () => pick(false);
      }),
      apply: data => {
        // Fra trin 1 lå tasken kun i den åbne side. Den må gerne komme med over.
        if (!data && hot?.bag) data = { x: hot.x, y: hot.y, bag: hot.bag };
        if (scene()?.builder) return scene().restore(data);
        saved = data;
        if (phaser) return;
        window.game = phaser = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#1d4a45', pixelArt: true, banner: false, audio: { noAudio: true }, scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }, scene: Forest });
        window.game.state = state;
      },
    });
  };
  if (!window.Phaser) $('start').textContent = 'Kunne ikke hente spillet. Genindlæs siden.';
  else {
    const hot = window.claude?.hot;
    hot?.snapshot?.(() => ({ x: state.x, y: state.y, bag: { ...state.bag }, playing: state.playing }));
    hot?.ready ? hot.ready(boot) : boot(hot?.data);
  }
}
