// Byggetilstand: hvad man kan bygge, hvor det må stå, og panelet nederst på skærmen.
const T = 16;
const PIECES = {
  plank: { name: 'Plankegulv', cost: { wood: 1 }, floor: true },
  slab: { name: 'Stengulv', cost: { stone: 1 }, floor: true },
  sigil: { name: 'Runegulv', cost: { stone: 1, crystal: 1 }, floor: true, glow: 'glowPink' },
  log: { name: 'Trævæg', cost: { wood: 2 }, solid: true, joins: true },
  brick: { name: 'Stenvæg', cost: { stone: 2 }, solid: true, joins: true },
  door: { name: 'Dør', cost: { wood: 3 }, joins: true },
  lamp: { name: 'Magisk lampe', cost: { stone: 1, crystal: 1 }, solid: true, glow: 'glowBlue' },
  hearth: { name: 'Bål', cost: { wood: 3, stone: 2 }, solid: true, glow: 'glowFire' },
  bed: { name: 'Seng', cost: { wood: 8 }, solid: true },
  chest: { name: 'Kiste', cost: { wood: 10 }, solid: true },
};
const NAMES = { wood: 'træ', stone: 'sten', crystal: 'krystaller' };
const amount = (i, n) => `${n} ${n === 1 ? { crystal: 'krystal' }[i] || NAMES[i] : NAMES[i]}`;

class Builder {
  constructor(scene, state, changed) {
    Object.assign(this, { scene, state, changed, floor: new Map(), top: new Map(), on: false, pick: 'plank', cell: null, stroke: null });
    const $ = id => document.getElementById(id);
    this.ui = { panel: $('panel'), title: $('ptitle'), list: $('pieces'), toggle: $('build'), toast: $('toast') };
    this.ghost = scene.add.image(0, 0, 'plank').setOrigin(.5, 1).setAlpha(.65).setDepth(5600).setVisible(false);
    this.frame = scene.add.image(0, 0, 'cellOk').setOrigin(0).setDepth(5601).setVisible(false);

    this.ui.toggle.onclick = () => { this.toggle(); this.ui.toggle.blur(); };
    for (const b of this.ui.list.children) b.onclick = () => { this.choose(b.dataset.k); b.blur(); };
    addEventListener('keydown', e => {
      if (!state.playing || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.code === 'KeyB') this.toggle();
      if (e.code === 'Escape' && this.on) this.toggle();
      const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      if (e.code === 'KeyX' && this.on) this.choose('remove');
      if (n && this.on) this.choose(this.ui.list.children[(+n[1] || 10) - 1].dataset.k);
    });
    const area = $('game');
    const at = e => { const p = scene.cameras.main.getWorldPoint(e.clientX, e.clientY); return [Math.floor(p.x / T), Math.floor(p.y / T)]; };
    area.addEventListener('pointerdown', e => {
      if (!this.on || this.stroke) return;
      area.setPointerCapture(e.pointerId);
      this.stroke = { id: e.pointerId, del: this.pick === 'remove' || e.button === 2, done: new Set() };
      this.paint(at(e), true);
    });
    area.addEventListener('pointermove', e => {
      if (!this.on) return;
      if (this.stroke?.id === e.pointerId) this.paint(at(e), false);
      else if (e.pointerType === 'mouse') this.cell = at(e);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(t, e => {
      if (this.stroke?.id === e.pointerId) { this.stroke = null; if (e.pointerType !== 'mouse') this.cell = null; }
    });
    this.refresh();
  }

  toggle() {
    if (!this.state.playing) return;
    this.on = !this.on; this.stroke = null; this.cell = null;
    document.body.classList.toggle('building', this.on);
    this.ui.panel.hidden = !this.on;
    this.ui.toggle.lastChild.textContent = this.on ? 'Færdig' : 'Byg';
    if (!this.on) { this.ghost.setVisible(false); this.frame.setVisible(false); }
    this.refresh();
  }
  choose(k) { this.pick = k; this.refresh(); }
  lacks(k) { return Object.entries(PIECES[k].cost).filter(([i, n]) => this.state.bag[i] < n).map(([i, n]) => amount(i, n - this.state.bag[i])); }
  refresh() {
    for (const b of this.ui.list.children) {
      const k = b.dataset.k;
      b.setAttribute('aria-pressed', k === this.pick);
      b.classList.toggle('poor', k !== 'remove' && this.lacks(k).length > 0);
    }
    const p = PIECES[this.pick];
    this.ui.title.textContent = p ? `${p.name}: ${Object.entries(p.cost).map(([i, n]) => amount(i, n)).join(' og ')}` : 'Fjern: du får det hele tilbage';
  }
  say(text, ms = 2000) {
    this.ui.toast.textContent = text; this.ui.toast.hidden = false;
    clearTimeout(this.quiet); this.quiet = setTimeout(() => { this.ui.toast.hidden = true; }, ms);
  }

  // Giver en forklaring, hvis brikken ikke kan stå her, ellers en tom tekst.
  problem(k, tx, ty) {
    const p = PIECES[k], key = tx + ',' + ty, x = tx * T, y = ty * T, { x: hx, y: hy } = this.state;
    if (Math.hypot(x + 8 - hx, y + 8 - hy) > 96) return 'Gå tættere på';
    if (x < 32 || y < 48 || x + T > World.W - 32 || y + T > World.H - 16) return 'Her slutter skoven';
    for (const [a, b] of [[1, 1], [15, 1], [1, 15], [15, 15], [8, 8]]) if (World.shore(x + a, y + b) < 1) return World.here.rooms && !World.wet(x + a, y + b) ? 'Her er klippe' : 'Du kan ikke bygge på vand';
    if (World.byGate(x + 8, y + 8)) return 'Du kan ikke bygge foran porten';
    let gives; if (this.scene.hits(x + 8, y + 8, t => t.k.hw && !t.gone && t.x + t.k.hw > x && t.x - t.k.hw < x + T && t.y + t.k.hh > y && t.y - t.k.hh < y + T && ((gives = t.k.gives), true))) return gives ? 'Der står noget i vejen. Saml det først' : 'Der står noget i vejen';
    if ((p.floor ? this.floor : this.top).has(key)) return 'Her er allerede bygget';
    if (p.solid && hx + 5 > x && hx - 5 < x + T && hy + 3 > y && hy - 4 < y + T) return 'Du står selv i vejen';
    const l = this.lacks(k);
    return l.length ? 'Du mangler ' + l.join(' og ') : '';
  }

  paint([tx, ty], first) {
    this.cell = [tx, ty];
    const key = tx + ',' + ty;
    if (this.stroke.done.has(key)) return;
    this.stroke.done.add(key);
    this.use(tx, ty, first, this.stroke.del);
  }
  use(tx, ty, loud, del = this.pick === 'remove') {
    if (del) {
      if (Math.hypot(tx * T + 8 - this.state.x, ty * T + 8 - this.state.y) > 96) { if (loud) this.say('Gå tættere på'); return; }
      const key = tx + ',' + ty, layer = this.top.has(key) ? this.top : this.floor.has(key) ? this.floor : null;
      if (!layer) { if (loud) this.say('Her er ikke noget at fjerne'); return; }
      if (Object.values(layer.get(key).box?.has || {}).some(n => n > 0)) { if (loud) this.say('Tøm kisten først'); return; }
      for (const [i, n] of Object.entries(PIECES[layer.get(key).k].cost)) this.state.bag[i] += n;
      this.drop(layer, key); Sound.play('undo');
    } else {
      const why = this.problem(this.pick, tx, ty);
      if (why) { if (loud) this.say(why); return; }
      for (const [i, n] of Object.entries(PIECES[this.pick].cost)) this.state.bag[i] -= n;
      this.put(this.pick, tx, ty); Sound.play('place');
    }
    this.refresh(); this.changed();
  }

  put(k, tx, ty) {
    const p = PIECES[k], b = { k, tx, ty }, layer = p.floor ? this.floor : this.top, s = this.scene;
    b.img = s.add.image(tx * T + 8, ty * T + T, this.texture(k, 0)).setOrigin(.5, 1).setDepth(p.floor ? -6 : ty * T + T - (k === 'lamp' ? 3 : 0));
    if (p.glow) b.glow = s.add.image(tx * T + 8, ty * T + (p.floor ? 8 : -2), p.glow).setBlendMode('ADD').setDepth(p.floor ? 3950 : 4000).setScale(p.floor ? .45 : 1.4);
    layer.set(tx + ',' + ty, b);
    if (p.joins) this.join(tx, ty);
    s.cover(tx, ty);
  }
  drop(layer, key) {
    const b = layer.get(key);
    b.img.destroy(); b.glow?.destroy(); layer.delete(key);
    this.join(b.tx, b.ty); this.scene.cover(b.tx, b.ty);
  }
  texture(k, mask, open) { return !PIECES[k].joins ? k : k + mask + (open ? 'open' : ''); }
  // Vægge ved siden af hinanden tegnes som ét stykke.
  join(tx, ty) {
    const wall = (x, y) => { const b = this.top.get(x + ',' + y); return b && PIECES[b.k].joins; };
    for (const [x, y] of [[tx, ty], [tx, ty - 1], [tx + 1, ty], [tx, ty + 1], [tx - 1, ty]]) {
      const b = this.top.get(x + ',' + y);
      if (!b || !PIECES[b.k].joins) continue;
      b.mask = wall(x, y - 1) * 1 | wall(x + 1, y) * 2 | wall(x, y + 1) * 4 | wall(x - 1, y) * 8;
      b.img.setTexture(this.texture(b.k, b.mask, b.open));
    }
  }
  solidAt(x, y) {
    const b = this.top.get(Math.floor(x / T) + ',' + Math.floor(y / T));
    return !!b && !!PIECES[b.k].solid;
  }
  covered(tx, ty) { const k = tx + ',' + ty; return this.floor.has(k) || this.top.has(k); }

  update(look, act) {
    const { x: hx, y: hy } = this.state;
    for (const b of this.top.values()) {
      const cx = b.tx * T + 8, foot = b.ty * T + T;
      if (b.k === 'door') {
        const open = Math.abs(cx - hx) < 15 && Math.abs(foot - 8 - hy) < 19;
        if (open !== !!b.open) { b.open = open; b.img.setTexture(this.texture('door', b.mask || 0, open)); }
      }
      if (b.k === 'hearth') { if (!this.scene.night.calm) b.img.setTexture(Math.floor(performance.now() / 150 + b.tx) % 2 ? 'campfire1' : 'hearth'); continue; }
      const behind = hy < foot - 1 && foot - hy < 38 && Math.abs(cx - hx) < 15;
      b.img.alpha += ((behind ? .5 : 1) - b.img.alpha) * .25;
    }
    if (!this.on) { this.held = null; return; }
    // Uden mus peger man på feltet foran figuren og bygger med mellemrum.
    const [tx, ty] = this.cell || [Math.floor((hx + look.x * 18) / T), Math.floor((hy - 1 + look.y * 18) / T)];
    if (act && this.held !== tx + ',' + ty) { this.use(tx, ty, !this.held); this.held = tx + ',' + ty; }
    if (!act) this.held = null;
    const del = this.pick === 'remove', ok = del ? this.covered(tx, ty) : !this.problem(this.pick, tx, ty);
    this.frame.setTexture(ok ? 'cellOk' : 'cellNo').setPosition(tx * T, ty * T).setVisible(true);
    this.ghost.setVisible(!del && ok);
    if (!del) this.ghost.setTexture(this.texture(this.pick, 0)).setPosition(tx * T + 8, ty * T + T);
  }

  read() {
    const out = {};
    for (const layer of [this.floor, this.top]) for (const [key, b] of layer) out[b.k] = (out[b.k] ? out[b.k] + ' ' : '') + key;
    return out;
  }
  // Det, der ligger i kisterne: antal, hvor gammel maden er, og hvornår der sidst blev kigget.
  chests() {
    const out = {};
    for (const [key, b] of this.top) if (b.box) { const has = Object.fromEntries(Object.entries(b.box.has).filter(([, n]) => n > 0)); if (Object.keys(has).length) out[key] = { has, age: b.box.age, at: b.box.at }; }
    return out;
  }
  fill(data) {
    for (const [key, c] of Object.entries(data || {})) {
      const b = this.top.get(key); if (b?.k !== 'chest') continue;
      const n = v => Math.max(0, Math.floor(+v || 0)), clean = (o, f) => Object.fromEntries(Object.keys(this.state.bag).filter(k => +o?.[k] > 0).map(k => [k, f(o[k])]));
      b.box = { has: clean(c?.has, n), age: clean(c?.age, v => +v), at: Number.isFinite(c?.at) ? c.at : this.state.day + this.state.time };
    }
  }
  load(data) {
    for (const layer of [this.floor, this.top]) for (const key of [...layer.keys()]) this.drop(layer, key);
    for (const [k, list] of Object.entries(data || {})) {
      if (!Object.hasOwn(PIECES, k)) continue;
      for (const c of String(list).split(' ')) {
        const m = /^(\d+),(\d+)$/.exec(c);
        // Stod der noget, hvor der nu er en port, får man materialerne tilbage.
        if (m && World.byGate(m[1] * T + 8, m[2] * T + 8)) { for (const [i, n] of Object.entries(PIECES[k].cost)) this.state.bag[i] += n; continue; }
        if (m && !(PIECES[k].floor ? this.floor : this.top).has(c)) this.put(k, +m[1], +m[2]);
      }
    }
    this.refresh();
  }
}
