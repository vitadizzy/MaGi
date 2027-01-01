// Værktøj, mana og sværhedsgrad. Tallene her er dem, man skruer på for at gøre spillet lettere eller sværere.
const RULES = { mana: 100, perSecond: .25, life: 60 };
const TOOLS = {
  wand: { name: 'Smadrebesværgelse', text: 'Smadrer træer og sten', pause: 900, magic: 40 },
  axe: { name: 'Økse', cost: { wood: 3, stone: 2 }, pause: 520, hurt: 2 },
  sledge: { name: 'Hammer', cost: { wood: 2, stone: 2 }, pause: 600, hurt: 2 },
  fire: { name: 'Ildkugle', text: 'Flyver mod den nærmeste fjende', cost: { crystal: 2 }, pause: 450, magic: 15, spell: true },
  shield: { name: 'Skjold', text: 'Tager imod slag for dig', cost: { crystal: 4 }, pause: 600, magic: 30, spell: true },
  sprout: { name: 'Vækst', text: 'Får stubbe og planter til at gro igen', cost: { crystal: 3 }, pause: 800, magic: 35, spell: true },
  bow: { name: 'Bue', cost: { wood: 5 }, pause: 750, shot: 2 },
};
// Al magi kommer fra tryllestaven. Står state.tool på en af dem, har man staven i hånden med den besværgelse.
const MAGIC = Object.keys(TOOLS).filter(k => TOOLS[k].magic), BELT = ['wand', 'axe', 'sledge', 'bow'];
const FITS = { wood: 'axe', stone: 'sledge', crystal: 'sledge' };

const TIPS = {
  fire: 'Du har lært Ildkugle. Den flyver selv mod den nærmeste fjende',
  shield: `Du har lært Skjold. Det holder i ${NIGHT.shield} sekunder`,
  sprout: 'Du har lært Vækst. Brug den ved stubbe og plukkede svampe',
};

class Toolbelt {
  constructor(state, say, changed) {
    Object.assign(this, { state, say, changed });
    this.row = document.getElementById('tools');
    this.bar = document.getElementById('mana');
    this.menu = document.getElementById('spells');
    for (const b of this.row.children) b.onclick = () => { this.grab(b.dataset.k); b.blur(); };
    for (const b of this.menu.children) b.onclick = () => { this.choose(b.dataset.k); b.blur(); };
    addEventListener('keydown', e => {
      if (!state.playing || document.body.classList.contains('building') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (n) { if (this.menu.hidden) this.grab(BELT[n[1] - 1]); else this.choose(MAGIC[n[1] - 1]); }
    });
  }
  // Tager noget fra bæltet. Tryllestaven åbner menuen med besværgelser, og et tryk mere lukker den.
  grab(k) {
    const { state } = this;
    if (k !== 'wand') { this.close(); return this.choose(k); }
    if (!this.menu.hidden) return this.close();
    if (!MAGIC.includes(state.tool)) { state.tool = this.has(state.spell) ? state.spell : 'wand'; this.changed(); }
    this.menu.hidden = false; this.draw(); Sound.play('place');
  }
  close() { this.menu.hidden = true; }
  missing(k) { return Object.entries(TOOLS[k].cost || {}).filter(([i, n]) => this.state.bag[i] < n).map(([i, n]) => amount(i, n - this.state.bag[i])); }
  price(k) { return Object.entries(TOOLS[k].cost).map(([i, n]) => amount(i, n)).join(' og '); }
  has(k) { return !!TOOLS[k] && (k === 'wand' || (TOOLS[k].spell ? !!this.state.known[k] : this.state.tools[k] > 0)); }

  // Vælger værktøjet, eller laver det, hvis man ikke har det og har råd.
  choose(k) {
    const { state } = this;
    if (!this.has(k)) {
      const lack = this.missing(k);
      if (lack.length) Sound.play('no');
      if (lack.length) return this.say(`${TOOLS[k].name} koster ${this.price(k)}${TOOLS[k].spell ? ' at lære' : ''}. Du mangler ${lack.join(' og ')}`, 3500);
      for (const [i, n] of Object.entries(TOOLS[k].cost)) state.bag[i] -= n;
      Sound.play(TOOLS[k].spell ? 'learn' : 'craft');
      if (TOOLS[k].spell) { state.known[k] = true; this.say(TIPS[k], 5000); } else { state.tools[k] = RULES.life; this.say(k === 'bow' ? 'Du har lavet en bue. Den rammer selv det nærmeste dyr eller væsen' : `Du har lavet en ${TOOLS[k].name.toLowerCase()}`, k === 'bow' ? 4500 : 2000); }
    }
    state.tool = k; if (MAGIC.includes(k)) state.spell = k;
    this.close(); this.changed();
  }
  // Hvorfor værktøjet i hånden ikke kan bruges på tingen, ellers en tom tekst.
  problem(gives) {
    if (gives === 'shroom' || gives === 'berry' || gives === 'herb') return '';
    const k = this.fit(gives);
    if (!this.has(k)) return `Du har ingen ${TOOLS[k].name.toLowerCase()}. Den koster ${this.price(k)}, eller smadr med tryllestaven`;
    return k === 'wand' ? this.short(k) : '';
  }
  // Det værktøj, der passer til materialet. Har man selv valgt besværgelsen, gælder det valg.
  fit(gives) { return this.state.tool === 'wand' ? 'wand' : FITS[gives]; }
  // Når man kommer ind i spillet, har man sit værktøj i hånden, så det første slag ikke koster mana ved et uheld.
  rearm() { const { state } = this; if (state.tool === 'wand') state.tool = ['axe', 'sledge'].find(k => state.tools[k] > 0) || 'wand'; }
  short(k) { return TOOLS[k].magic > this.state.mana ? `${TOOLS[k].name} koster ${TOOLS[k].magic} mana. Vent, eller drik en manabryg` : ''; }
  pay(k) { this.state.mana -= TOOLS[k].magic; this.draw(); Save.touch(); }
  wear(k) {
    const { state } = this;
    if (--state.tools[k] > 0) return this.draw();
    Sound.play('broke');
    this.say(`Din ${TOOLS[k].name.toLowerCase()} gik i stykker`, 3000);
    this.changed();
  }
  rest(dt, rate = 1) {
    const { state } = this, old = Math.floor(state.mana);
    state.mana = Math.min(RULES.mana, state.mana + RULES.perSecond * dt * rate);
    if (Math.floor(state.mana) !== old) this.drawMana();
  }
  drawMana() {
    const m = Math.floor(this.state.mana);
    this.bar.firstElementChild.style.width = m / RULES.mana * 100 + '%';
    this.bar.lastElementChild.textContent = `Mana ${m}`;
    this.bar.classList.toggle('low', m < TOOLS.fire.magic);
    for (const b of [...this.row.children, ...this.menu.children]) { const k = this.real(b); b.classList.toggle('poor', this.has(k) && !!this.short(k)); }
  }
  // Det, en knap står for lige nu: knappen med staven viser den besværgelse, staven er sat til.
  real(b) { const k = b.dataset.k; return b.parentNode === this.menu || k !== 'wand' ? k : this.now(); }
  now() { const { tool, spell } = this.state; return MAGIC.includes(tool) ? tool : this.has(spell) && MAGIC.includes(spell) ? spell : 'wand'; }
  draw() {
    const { state } = this;
    for (const b of [...this.row.children, ...this.menu.children]) {
      const k = this.real(b), own = this.has(k), low = b.querySelector('small');
      b.setAttribute('aria-pressed', own && k === state.tool);
      b.classList.toggle('none', !own);
      b.classList.toggle('ready', !own && !this.missing(k).length);
      b.setAttribute('aria-label', (b.dataset.k === 'wand' && b.parentNode === this.row ? 'Tryllestav med ' + TOOLS[k].name.toLowerCase() : TOOLS[k].name) + (own ? '' : `, koster ${this.price(k)}`));
      if (own && TOOLS[k].magic) { low.textContent = b.parentNode === this.menu ? `${TOOLS[k].magic} mana` : TOOLS[k].magic; low.className = 'magic'; }
      else if (own) { low.innerHTML = '<i></i>'; low.firstChild.style.width = state.tools[k] / RULES.life * 100 + '%'; low.className = 'life'; }
      else { low.textContent = this.missing(k).length ? 'Mangler' : TOOLS[k].spell ? 'Lær' : 'Lav'; if (b.parentNode === this.menu) low.textContent = `Lær for ${this.price(k)}`; low.className = ''; }
    }
    const look = (img, k) => { const src = (this.menu.querySelector(`[data-k=${k}] img`) || this.row.querySelector(`[data-k=${k}] img`)).src; if (img.src !== src) img.src = src; };
    look(document.querySelector('#act img'), state.tool);
    const badge = this.row.querySelector('.badge'), k = this.now(); badge.hidden = k === 'wand'; look(badge, k);
    this.row.firstElementChild.setAttribute('aria-expanded', !this.menu.hidden);
    this.drawMana();
  }
}
