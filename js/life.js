// Småliv uden betydning for spillet: harer, sommerfugle og sne.
class Life {
  constructor(scene, state, calm) { Object.assign(this, { scene, state, calm, all: [], snow: [] }); }
  enter() {
    for (const c of [...this.all, ...this.snow]) c.img.destroy();
    this.all = []; this.snow = [];
    const s = this.scene, area = this.state.area, add = (kind, tex, n) => {
      for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
        const x = 90 + Math.random() * (World.W - 180), y = 120 + Math.random() * (World.H - 200);
        if (s.blocked(x, y)) continue;
        this.all.push({ kind, tex, x, y, vx: 0, vy: 0, t: Math.random() * 3, p: Math.random() * 9, img: s.add.image(x, y, tex + '0').setOrigin(.5, 1) }); i++;
      }
    };
    if (area === 'forest') { add('hare', 'hare', 22); add('fly', 'flyA', 20); add('fly', 'flyB', 18); }
    if (area === 'frost') {
      add('hare', 'snowhare', 16);
      this.snow = Array.from({ length: 160 }, (_, i) => ({ x: Math.random() * 1400, y: Math.random() * 900, v: 14 + i % 5 * 5, p: i, img: s.add.image(0, 0, 'flake').setDepth(5000).setScale(i % 4 ? 1 : 2).setAlpha(.85) }));
    }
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
      const dx = c.x - state.x, dy = c.y - state.y, m = Math.hypot(dx, dy) || 1, scared = m < 46;
      if (scared && c.t < .9) { c.vx = dx / m * 105; c.vy = dy / m * 105; c.t = 1; }
      else if (c.t <= 0) { const a = Math.random() * 6.28, go = Math.random() < .5; c.vx = go ? Math.cos(a) * 28 : 0; c.vy = go ? Math.sin(a) * 28 : 0; c.t = 1 + Math.random() * 2; }
      const x = c.x + c.vx * dt, y = c.y + c.vy * dt;
      if (scene.blocked(x, c.y)) c.vx *= -1; else c.x = x;
      if (scene.blocked(c.x, y)) c.vy *= -1; else c.y = y;
      const moving = Math.hypot(c.vx, c.vy) > 1, hop = moving ? Math.abs(Math.sin(now / 110 + c.p)) * 4 : 0;
      c.img.setTexture(c.tex + (hop > 1.5 ? 1 : 0)).setPosition(c.x, c.y - hop).setDepth(c.y);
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
