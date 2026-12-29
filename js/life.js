// Dyr og småliv: harer og hjorte, man kan jage, sommerfugle og sne.
const PREY = {
  hare: { hp: 1, meat: 1, pelt: 1, run: 105, fear: 46, tall: 9 },
  deer: { hp: 4, meat: 3, pelt: 2, run: 100, fear: 105, tall: 22 },
};
const WILD = { forest: { hare: ['hare', 22], deer: ['deer', 9] }, wilds: { hare: ['hare', 22], deer: ['deer', 9] }, frost: { hare: ['snowhare', 16], deer: ['reindeer', 6] } };
// Dyr får kun unger, hvis der er mindst to tilbage. BREED: så hurtigt vokser flokken pr. døgn. SPARE: under den del lader kolonierne dem være.
const BREED = { hare: .3, deer: .18 }, SPARE = .4;

class Life {
  constructor(scene, state, calm) { Object.assign(this, { scene, state, calm, all: [], snow: [], herd: {} }); }
  load(data) {
    const now = this.state.day + this.state.time; this.herd = {};
    for (const [area, kinds] of Object.entries(WILD)) { this.herd[area] = {}; for (const [k, [, most]] of Object.entries(kinds)) {
      // Før flokkene blev talt, huskede man kun, hvilke dyr der lige var nedlagt.
      const n = data?.herd?.[area]?.[k], shot = (data?.hunted?.[area]?.[k] || []).filter?.(t => now - t < 2).length || 0;
      this.herd[area][k] = Number.isFinite(n) ? Math.max(0, Math.min(most, n)) : Math.max(2, most - shot);
    } }
  }
  save() { return { herd: Object.fromEntries(Object.entries(this.herd).map(([a, o]) => [a, Object.fromEntries(Object.entries(o).map(([k, n]) => [k, Math.round(n * 100) / 100]))])) }; }
  breed(days) { for (const [a, o] of Object.entries(this.herd)) for (const k of Object.keys(o)) { const most = WILD[a][k][1]; if (o[k] >= 2) o[k] = Math.round(Math.min(most, o[k] + days * Math.max(BREED[k] * o[k] * (1 - o[k] / most), o[k] > most * .8 ? .3 : 0)) * 100) / 100; } }
  spare(area, k) { const most = WILD[area]?.[k][1] || 1; return (this.herd[area]?.[k] || 0) >= Math.max(3, most * SPARE); }
  lose(area, k) { if (this.herd[area]?.[k]) this.herd[area][k] = Math.max(0, this.herd[area][k] - 1); }
  add(kind, tex, n, far = 0) {
    const s = this.scene;
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
      const x = 90 + Math.random() * (World.W - 180), y = 120 + Math.random() * (World.H - 200);
      if (s.blocked(x, y) || Math.hypot(x - this.state.x, y - this.state.y) < far) continue;
      const k = PREY[kind];
      this.all.push({ kind, tex, k, hp: k?.hp, wind: 4, x, y, vx: 0, vy: 0, t: Math.random() * 3, p: Math.random() * 9, img: s.add.image(x, y, tex + '0').setOrigin(.5, 1) }); i++;
    }
  }
  enter() {
    for (const c of [...this.all, ...this.snow]) c.img.destroy();
    this.all = []; this.snow = [];
    const s = this.scene, area = this.state.area;
    this.settle(60);
    if (area === 'forest' || area === 'wilds') { this.add('fly', 'flyA', 20); this.add('fly', 'flyB', 18); }
    if (area === 'frost') this.snow = Array.from({ length: 160 }, (_, i) => ({ x: Math.random() * 1400, y: Math.random() * 900, v: 14 + i % 5 * 5, p: i, img: s.add.image(0, 0, 'flake').setDepth(5000).setScale(i % 4 ? 1 : 2).setAlpha(.85) }));
  }
  // Så mange dyr, som der er i flokken lige nu.
  settle(far = 500) {
    const { area } = this.state;
    for (const [kind, [tex]] of Object.entries(WILD[area] || {})) {
      const want = Math.floor(this.herd[area][kind] + .001), have = this.all.filter(c => c.kind === kind);
      for (const c of have.filter(c => Math.hypot(c.x - this.state.x, c.y - this.state.y) > 600).slice(0, Math.max(0, have.length - want))) { c.gone = true; c.img.destroy(); this.all = this.all.filter(o => o !== c); }
      this.add(kind, tex, want - have.length, far);
    }
  }
  nearest(range) {
    let best = null, d = range;
    for (const c of this.all) if (c.k) { const m = Math.hypot(c.x - this.state.x, c.y - this.state.y); if (m < d) { d = m; best = c; } }
    return best;
  }
  at(x, y) { return this.all.find(c => c.k && Math.abs(c.x - x) < (c.kind === 'deer' ? 12 : 9) && y > c.y - c.k.tall - 3 && y < c.y + 5); }
  strike(c, n, foe) {
    if (c.gone) return;
    const { scene, state } = this;
    c.hp -= n; Sound.play('hit'); scene.sparks.bitWood.explode(c.hp > 0 ? 5 : 12, c.x, c.y - 7);
    if (c.hp > 0) { c.scared = 5; c.wind = 4; c.img.setTint(0xffb0b0); scene.time.delayedCall(120, () => c.gone || c.img.clearTint()); return; }
    c.gone = true; c.img.destroy(); this.all = this.all.filter(o => o !== c); this.lose(state.area, c.kind);
    if (foe) { scene.night.leaveLoot('pelt', c, 0); return; }
    for (let i = 0; i < c.k.meat; i++) scene.night.leaveLoot('meat', c, i);
    for (let i = 0; i < c.k.pelt; i++) scene.night.leaveLoot('pelt', c, c.k.meat + i);
    Save.touch();
  }
  update(dt, now) {
    const { state, scene } = this, day = state.time < NIGHT.dusk || state.time >= NIGHT.dawn;
    for (const c of this.all) {
      c.t -= dt;
      if (Math.abs(c.x - state.x) > 900 || Math.abs(c.y - state.y) > 700) continue;
      if (c.kind === 'fly') {
        c.img.setVisible(day);
        if (this.calm) { c.img.setPosition(c.x, c.y).setDepth(4990); continue; }
        c.img.setPosition(c.x + Math.sin(now / 1900 + c.p) * 40, c.y - 10 + Math.sin(now / 700 + c.p * 3) * 12).setDepth(4990).setTexture(c.tex + Math.floor(now / 130 + c.p) % 2);
        continue;
      }
      let dx = c.x - state.x, dy = c.y - state.y, m = Math.hypot(dx, dy) || 1;
      for (const f of scene.night.foes) if (f.prey === c) { const h = Math.hypot(c.x - f.x, c.y - f.y) || 1; if (h < m && h < 62) { dx = c.x - f.x; dy = c.y - f.y; m = Math.min(h, c.k.fear - 1); } }
      c.scared = Math.max(0, (c.scared || 0) - dt);
      const scared = m < c.k.fear || c.scared > 0;
      // Dyr er hurtige, men bliver forpustede. Så kan man indhente dem.
      c.wind = Math.max(0, Math.min(4, c.wind + (scared ? -dt : dt * .6)));
      if (c.wind <= 0) c.puffed = 2.5;
      c.puffed = Math.max(0, (c.puffed || 0) - dt);
      const run = c.k.run * (c.puffed ? .5 : 1);
      if (scared && c.t < .9) { const off = c.bump ? (c.p > 4.5 ? 1.2 : -1.2) : 0, a = Math.atan2(dy, dx) + off; c.vx = Math.cos(a) * run; c.vy = Math.sin(a) * run; c.t = 1; c.bump = false; }
      else if (c.t <= 0) { const a = Math.random() * 6.28, go = Math.random() < .5; c.vx = go ? Math.cos(a) * 28 : 0; c.vy = go ? Math.sin(a) * 28 : 0; c.t = 1 + Math.random() * 2; }
      const x = c.x + c.vx * dt, y = c.y + c.vy * dt;
      if (scene.blocked(x, c.y)) { c.vx *= -1; c.bump = true; } else c.x = x;
      if (scene.blocked(c.x, y)) { c.vy *= -1; c.bump = true; } else c.y = y;
      const moving = Math.hypot(c.vx, c.vy) > 1, hop = moving && c.kind === 'hare' ? Math.abs(Math.sin(now / 110 + c.p)) * 4 : 0;
      c.img.setTexture(c.tex + (c.kind === 'hare' ? +(hop > 1.5) : moving ? Math.floor(now / (scared ? 90 : 200) + c.p) % 2 : 0)).setPosition(c.x, c.y - hop).setDepth(c.y);
      if (c.vx) c.img.setFlipX(c.vx < 0);
    }
    const v = scene.cameras.main.worldView;
    for (const f of this.snow) {
      if (!this.calm) { f.y += f.v * dt; f.x += Math.sin(now / 900 + f.p) * 9 * dt; }
      const wrap = (a, lo, n) => lo + ((a - lo) % n + n) % n;
      f.img.setPosition(wrap(f.x, v.x, v.width || 1), wrap(f.y, v.y, v.height || 1));
    }
  }
}
