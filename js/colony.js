// Kolonierne lever af det, de henter: mad til at leve og få børn, træ og sten til at bygge.
// Alt regnes groft ud to gange i døgnet, også for dem, der er langt væk. Er man tæt på, ser man dem arbejde.
const COLONY = {
  tick: .5,                                          // døgn mellem hver udregning
  birth: 7, young: 4,                                // hvad en unge koster i mad, og hvor mange halve døgn den er lille
  hungry: 2, starve: 5,                              // efter så mange halve døgn uden mad stjæler de fra andre, og så dør en af dem
  home: 6, refound: 12,                              // halve døgn, før de overlevende kommer hjem, og før slægtninge flytter ind
  hut: { wood: 20, stone: 12 }, huts: 10, cave: 5, village: 3, town: 8, // hvad en hytte koster, hvor mange en koloni kan have, og hvornår den er en landsby
  batch: 10, tower: { wood: 25, stone: 15 }, towers: 4, // så mange stykker mur ad gangen, og så tårne ved portene
  ring: { x: 240, y: 200, gap: 34 }, guard: { range: 165, hurt: 11, foe: 4, wait: 2.4 }, land: [1, 1.5, 2.1, 2.8], // muren og tårnenes pile. land: så meget mere mad giver landet en landsby, en med mur og en by
  keep: { food: 40, wood: 60, stone: 45 },           // så meget gemmer de højst
  spread: { folk: 7, wood: 30, stone: 15, food: 8, chance: .25, gap: 420, near: 380, far: 760 },
  most: { forest: 2, wilds: 12, frost: 4, cave: 2, grotto: 2 }, crowd: { forest: 34, wilds: 95, frost: 36, cave: 14, grotto: 14 },
  build: 150, site: 480, start: 420,                 // så langt fra det, man har bygget, holder hytter og nye lejre sig
  food: { cooked: 2, meat: 1.5, berry: .5, fried: 1.5, edible: .7, red: .3, blue: .3 }, hare: 2, deer: 6,
};
// Pr. voksen for hvert halve døgn. land: så meget mad er der højst at finde omkring lejren. eat: hvad hver af dem spiser.
const CLANS = {
  human: { wall: 'stone', walls: 3, food: .58, land: 3.2, eat: .5, wood: .25, stone: .08, crystal: 0, hunt: .05, away: 1, wants: ['berry', 'wood', 'stone'], start: { food: 6, wood: 8, stone: 5, crystal: 1 } },
  goblin: { wall: 'wood', walls: 3, food: .64, land: 4, eat: .5, wood: .4, stone: .18, crystal: .01, hunt: .05, away: 2, wants: ['berry', 'wood'], start: { food: 6, wood: 12, stone: 12, crystal: 1 } },
  orc: { wall: 'wood', walls: 3, food: .66, land: 3.6, eat: .5, wood: .35, stone: .2, crystal: .02, hunt: .13, away: 2, wants: ['wood', 'stone'], start: { food: 8, wood: 14, stone: 18, crystal: 2 } },
  troll: { wall: 'stone', walls: 2, food: 1.25, land: 2.4, eat: 1, wood: .2, stone: .6, crystal: .12, hunt: 0, away: 1, wants: ['stone'], start: { food: 6, wood: 4, stone: 34, crystal: 4 } },
};
// Menneskenes boplads: det første sted på listen, hvor man ikke selv har bygget. Her bor de fra begyndelsen, og de er ens venner.
const HUMANS = { sites: [[1190, 745], [1180, 590], [980, 900], [600, 890], [1750, 420]], folk: 3, rep: 60 };

class Colony {
  constructor(scene, state, say) { Object.assign(this, { scene, state, say, camps: {}, sites: {}, owe: {}, at: 0, rings: [], towers: [] }); }
  // Verdener fra før kolonierne: lejrene i startskoven bor nu i Vildskoven, og det, de husker, følger med.
  static upgrade(data) {
    if (!data || data.colony) return data;
    const move = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [/^forest:\d/.test(k) ? k.replace('forest:', 'wilds:') : k, v]));
    return { ...data, folk: data.folk && move(data.folk), dead: move(data.dead), stash: data.stash && move(data.stash) };
  }
  get now() { return Math.floor((this.state.day + this.state.time) / COLONY.tick); }

  load(data) {
    const d = data?.colony, n = (v, hi = 1e6) => Math.max(0, Math.min(hi, +v || 0)), pair = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
    this.camps = {}; this.sites = {}; this.owe = {}; this.at = d ? Math.min(this.now, n(d.at)) : this.now;
    for (const [area, list] of Object.entries(d?.sites || {})) if (World.areas[area] && Array.isArray(list)) this.sites[area] = list.filter(c => CLANS[c?.kind] && Number.isFinite(c.x) && Number.isFinite(c.y));
    if (!this.sites.forest?.length) this.sites.forest = [this.humans(data)];
    World.settle(this.sites);
    for (const [area, a] of Object.entries(World.areas)) a.camps.forEach((c, i) => {
      const id = area + ':' + i, s = d?.camps?.[id], clan = CLANS[c.kind];
      if (s) {
        const who = Object.fromEntries(Object.entries(s.who || {}).filter(([j]) => /^\d+$/.test(j)).map(([j, t]) => [j, n(t)]));
        this.camps[id] = { kind: c.kind, who, away: n(s.away, 9), back: n(s.back), food: n(s.food, 99), wood: n(s.wood, 99), stone: n(s.stone, 99), crystal: n(s.crystal, 9), huts: Math.floor(n(s.huts, COLONY.huts)), at: (s.at || []).filter(pair), hunger: n(s.hunger, 99), hunt: n(s.hunt, 9), live: {}, rich: 1, rocks: 1, last: n(s.last, 1e6), wall: Math.floor(n(s.wall, 400)), towers: Math.floor(n(s.towers, COLONY.towers)), gates: (Array.isArray(s.gates) ? s.gates : []).filter(Number.isInteger) };
      } else {
        const who = {}, gone = [];
        for (let j = 0; j < (c.made ? HUMANS.folk : c.n); j++) { const day = data?.dead?.[`${id}.${j}`]; if (day > 0 && this.state.day - day < 7) gone.push(day); else who[j] = 0; }
        const all = !Object.keys(who).length;
        // Er lejren ryddet, kommer der først nogen hjem efter de syv dage, man blev lovet.
        this.camps[id] = { kind: c.kind, who, away: clan.away, back: all ? (Math.max(...gone) + 7) / COLONY.tick : 0, ...clan.start, huts: 0, at: [], hunger: 0, hunt: 0, live: {}, rich: 1, rocks: 1, last: Object.keys(who).length ? Math.max(...Object.keys(who)) + 1 : c.n, wall: 0, towers: 0, gates: [] };
      }
    });
    for (const [k, v] of Object.entries(d?.owe || {})) this.owe[k] = n(v, 200);
  }
  humans(data) {
    const cells = Object.values(data?.built || {}).flatMap(l => String(l).split(' ')).map(c => c.split(',').map(v => v * T + 8));
    const [x, y] = HUMANS.sites.find(([x, y]) => cells.every(([a, b]) => Math.hypot(a - x, b - y) > 210)) || HUMANS.sites.at(-1);
    return { kind: 'human', x, y };
  }
  save() {
    const r = v => Math.round(v * 100) / 100, owe = Object.fromEntries(Object.entries(this.owe).filter(([, v]) => v > .05).map(([k, v]) => [k, r(v)]));
    return { colony: { at: this.at, sites: this.sites, owe, camps: Object.fromEntries(Object.entries(this.camps).map(([k, c]) => [k, { who: c.who, away: c.away, back: c.back, food: r(c.food), wood: r(c.wood), stone: r(c.stone), crystal: r(c.crystal), huts: c.huts, at: c.at, hunger: c.hunger, hunt: r(c.hunt), last: c.last, wall: c.wall, towers: c.towers, gates: c.gates }])) } };
  }

  // Hvem der er hjemme: { j, young }.
  who(id) { const c = this.camps[id]; return c ? Object.entries(c.who).map(([j, t]) => ({ j: +j, young: t > 0 && this.now - t < COLONY.young })) : []; }
  adults(id) { return this.who(id).filter(w => !w.young); }
  size(c) { return Object.keys(c.who).length + c.away; }
  beds(c) { return (c.kind === 'troll' ? 2 : 4) + c.huts * (c.kind === 'troll' ? 1 : 2); }
  village(id) { return (this.camps[id]?.huts || 0) >= COLONY.village; }
  town(id) { return (this.camps[id]?.huts || 0) >= COLONY.town; }
  rank(id) { const c = this.camps[id]; return !this.village(id) ? 0 : this.town(id) ? 3 : c.wall > 20 ? 2 : 1; }
  most(id) { return World.areas[id.split(':')[0]].deep ? COLONY.cave : COLONY.huts; }
  // Det næste, kolonien skal bygge: hytter, så en mur, så tårne, og så flere hytter.
  project(id) {
    const c = this.camps[id], hut = c.huts < this.most(id) && { do: 'hut', name: 'Næste hytte', done: 'Hytten er færdig', cost: COLONY.hut };
    if (c.huts < CLANS[c.kind].walls || World.areas[id.split(':')[0]].deep) return hut || null;
    if (c.wall < this.pieces(id)) return { do: 'wall', name: 'Næste stykke mur', done: 'Et nyt stykke af muren står', cost: { [CLANS[c.kind].wall]: Math.min(COLONY.batch, this.pieces(id) - c.wall) } };
    if (c.towers < COLONY.towers) return { do: 'tower', name: 'Næste tårn', done: 'Tårnet er færdigt', cost: COLONY.tower };
    return hut || null;
  }
  here(id) { return id.split(':')[0] === this.state.area; }
  close(id, r = 700) { const c = World.camp(id); return this.here(id) && Math.hypot(c.x - this.state.x, c.y - this.state.y) < r; }
  tell(id, text, r) { if (this.state.playing && (this.close(id, r) || (!r && this.camps[id].kind === 'human'))) this.say(text, 5000); }
  add(c, young) { const j = c.last++; c.who[j] = young ? this.now : 0; return j; }

  // En af dem er faldet. Er lejren tom, er der stadig dem, der var ude at samle mad.
  died(f) {
    const id = this.scene.folk.id(f), c = this.camps[id]; if (!c) return;
    delete c.who[String(f.id).split('.').pop()];
    if (!Object.keys(c.who).length) c.back = this.now + (c.away ? COLONY.home : COLONY.refound);
  }
  gave(id, what) { const c = this.camps[id]; if (!c) return; for (const [k, n] of Object.entries(what)) if (k in COLONY.food) c.food += COLONY.food[k] * n; else if (k in c) c[k] += n; }
  // Kan de undvære det, man vil have?
  can(id, what) { const c = this.camps[id]; return !c || Object.entries(what).every(([k, n]) => k in COLONY.food ? c.food >= COLONY.food[k] * n : !(k in c) || Math.floor(c[k] + .001) >= n); }
  take(id, what) { const c = this.camps[id]; if (c) for (const [k, n] of Object.entries(what)) if (k in COLONY.food) c.food = Math.max(0, c.food - COLONY.food[k] * n); else if (k in c) c[k] = Math.max(0, c[k] - n); }

  update() {
    const now = this.now;
    if (now < this.at) this.at = now;
    if (now === this.at) return;
    for (let i = 0; this.at < now && i < 40; i++) { this.at++; for (const id of Object.keys(this.camps)) this.step(id, this.at); this.scene.life.breed(COLONY.tick); }
    this.at = now;
    this.raise(); this.scene.night.settle(); this.scene.life.settle(); Save.touch();
  }

  // Et halvt døgn i en koloni.
  step(id, now) {
    const c = this.camps[id], clan = CLANS[c.kind], area = id.split(':')[0], big = this.village(id), { life, night } = this.scene;
    const home = Object.keys(c.who).length;
    if (!home) return this.empty(id, c, now);
    const young = Object.values(c.who).filter(t => t > 0 && now - t < COLONY.young).length, hands = home - young + c.away;
    // Det, goblingerne har stjålet, bliver spist.
    for (const [k, has] of Object.entries(night.stash)) if (k.startsWith(id + '.')) {
      const f = night.foes.find(f => f.id === k);
      if (f && Math.hypot(f.x - this.state.x, f.y - this.state.y) < 500) continue;
      this.gave(id, has); delete night.stash[k]; if (f) { f.sack = null; f.pouch?.destroy(); f.pouch = null; }
    }
    // Hent: jagten tager rigtige dyr, og lige meget hvor mange de er, giver landet kun så meget.
    let hunted = 0;
    c.hunt += hands * clan.hunt;
    while (c.hunt >= 1) { c.hunt--; const kind = ['deer', 'hare'].find(k => life.spare(area, k) && (c.kind === 'orc' || k === 'hare')); if (kind) { life.lose(area, kind); hunted += COLONY[kind]; } }
    const got = k => Math.max(0, hands * clan[k] - (c.live[k] || 0)), cut = Math.min(got('wood') * c.rich, Math.max(0, COLONY.keep.wood - c.wood)), dug = Math.min(got('stone') * c.rocks, Math.max(0, COLONY.keep.stone - c.stone));
    c.food = Math.min(COLONY.keep.food + home * 2, c.food + hunted + Math.max(0, Math.min(hands * clan.food, clan.land * COLONY.land[this.rank(id)]) - (c.live.food || 0)));
    c.wood += cut; c.stone += dug;
    this.due(id + ':wood', cut); this.due(id + ':stone', dug);
    const caves = area === 'frost' || area === 'grotto' ? 'grotto' : 'cave', gem = hands * clan.crystal * (area === caves ? 2 : 1);
    if (gem && c.crystal < (c.kind === 'troll' ? 6 : 3)) { c.crystal += gem; this.due(caves + ':crystal', gem); }
    c.live = {};
    // Spis.
    c.food -= (hands + young * .5) * clan.eat;
    if (c.food < 0) { c.food = 0; c.hunger++; } else c.hunger = 0;
    if (c.hunger >= COLONY.hungry) this.plunder(id, c);
    if (c.hunger >= COLONY.starve && this.size(c) > 2) {
      c.hunger = COLONY.hungry;
      if (c.away > 1 || home < 2) c.away--; else delete c.who[Object.keys(c.who).pop()];
      this.tell(id, `${RACES[c.kind].many} sulter. En af dem er død af det`);
    }
    // Byg, når der mangler plads.
    const job = this.project(id);
    if (c.huts < this.most(id) && this.size(c) >= this.beds(c)) this.build(id, 'hut'); else if (job && job.do !== 'hut' && (World.areas[area].camps.length >= COLONY.most[area] || Object.entries(job.cost).every(([k, n]) => c[k] >= n + COLONY.spread[k]))) this.build(id, job.do); // de gemmer nok til en ny lejr, så længe der er plads til flere
    // Børn kommer kun, når der er mad og plads.
    if (!c.hunger && home - young > 1 - (c.away > 0) && c.food >= COLONY.birth + home && this.size(c) < this.beds(c) && this.crowd(area) < COLONY.crowd[area]) {
      c.food -= COLONY.birth;
      if (c.away < clan.away && home > 2) c.away++; else { this.add(c, true); this.tell(id, { human: 'Der er født et barn på bopladsen', goblin: 'Der er født en goblinunge i lejren', orc: 'Der er født en orkunge i lejren', troll: 'Der er født en troldeunge i lejren' }[c.kind], 500); }
    }
    this.settlers(id, c, area);
  }
  crowd(area) { return Object.entries(this.camps).reduce((n, [id, c]) => n + (id.startsWith(area + ':') ? Object.keys(c.who).length : 0), 0); }
  due(k, n) { this.owe[k] = (this.owe[k] || 0) + n; }
  empty(id, c, now) {
    if (now < c.back) return;
    if (c.away) { while (c.away > 0) { c.away--; this.add(c); } c.hunger = 0; c.food = Math.max(c.food, 3); this.tell(id, `${RACES[c.kind].many} er kommet hjem til deres lejr igen`); return; }
    // Er der slet ingen tilbage, flytter slægtninge ind, hvis der findes nogen.
    const from = Object.entries(this.camps).filter(([k, o]) => k !== id && o.kind === c.kind && this.size(o) >= 4).sort(([a], [b]) => (b.split(':')[0] === id.split(':')[0]) - (a.split(':')[0] === id.split(':')[0]))[0];
    c.back = now + COLONY.refound; if (!from) return;
    const old = Object.keys(from[1].who).slice(-2); if (old.length < 2) return;
    for (const j of old) { delete from[1].who[j]; this.add(c); }
    c.food = Math.max(c.food, 4); this.tell(id, `${RACES[c.kind].many} fra en anden lejr er flyttet ind i den tomme lejr`);
  }
  // Sultne kolonier stjæler fra den nærmeste rival, der har noget.
  plunder(id, c) {
    const me = World.camp(id), area = id.split(':')[0], rivals = FOES[c.kind].rival || [];
    const from = World.areas[area].camps.map((o, i) => ({ o, c: this.camps[area + ':' + i] })).filter(v => v.c && v.c !== c && rivals.includes(v.c.kind) && v.c.food > 4 && Math.hypot(v.o.x - me.x, v.o.y - me.y) < 1100).sort((a, b) => b.c.food - a.c.food)[0];
    if (!from) return;
    const n = Math.min(4, from.c.food - 2); from.c.food -= n; c.food += n;
    this.tell(id, `${RACES[c.kind].many} er sultne og har plyndret ${RACES[from.c.kind].name.toLowerCase()}`);
  }
  // Bygger det næste, hvis der er materialer nok. Giver true, hvis det blev bygget.
  build(id, what = this.project(id)?.do) {
    const c = this.camps[id], r = RACES[c.kind], clan = CLANS[c.kind];
    const cost = what === 'hut' ? COLONY.hut : what === 'tower' ? COLONY.tower : { [clan.wall]: Math.min(COLONY.batch, this.pieces(id) - c.wall) };
    if (!what || (what === 'hut' && c.huts >= this.most(id)) || Object.entries(cost).some(([k, n]) => c[k] + .001 < n)) return false;
    for (const [k, n] of Object.entries(cost)) c[k] = Math.max(0, c[k] - n);
    if (what === 'hut') {
      const was = this.scene.folk.title(id); c.huts++;
      this.tell(id, c.huts === COLONY.village ? `${r.name} er vokset til en landsby` : c.huts === COLONY.town ? `${was} er vokset til en by` : `${r.many} har bygget en ny hytte`);
    } else if (what === 'tower') { c.towers++; this.tell(id, `${r.many} har bygget et vagttårn`); }
    else { const first = !c.wall; c.wall += cost[clan.wall]; if (first) this.tell(id, `${r.many} er begyndt at bygge en mur`); else if (c.wall >= this.pieces(id)) this.tell(id, `Muren om ${this.scene.folk.title(id).toLowerCase()} er færdig`); }
    return true;
  }

  // Muren er en oval af stykker om lejren. Stykkerne er altid de samme for den samme lejr, så man kun skal huske, hvor mange der er bygget.
  oval(o) {
    if (o.oval) return o.oval;
    const { x: rx, y: ry } = COLONY.ring, out = [];
    for (let a = 0; a < 6.2832; a += .004) { const x = o.x + Math.cos(a) * rx, y = o.y + 14 + Math.sin(a) * ry, p = out.at(-1), q = out[0]; if (!p || ((Math.abs(x - p.x) >= 19 || Math.abs(y - p.y) >= 12) && (out.length < 3 || Math.abs(x - q.x) >= 9 || Math.abs(y - q.y) >= 6))) out.push({ x: Math.round(x), y: Math.round(y), a }); }
    return o.oval = out;
  }
  inside(o, x, y) { return ((x - o.x) / COLONY.ring.x) ** 2 + ((y - o.y - 14) / COLONY.ring.y) ** 2 < 1; }
  pieces(id) { return this.oval(World.camp(id)).length; }
  // Porte i muren: der, hvor en sti går igennem, og ellers hvor der er frit på begge sider.
  openings(o, c) {
    if (c.gates.length) return c.gates;
    const P = this.oval(o), { scene } = this, far = (p, list, d) => list.every(i => Math.hypot(P[i].x - p.x, P[i].y - p.y) > d), gates = [];
    const off = (p, k) => [o.x + (p.x - o.x) * k, o.y + 14 + (p.y - o.y - 14) * k], free = p => [.86, .93, 1, 1.07, 1.14].every(k => !scene.blocked(...off(p, k)));
    P.map((p, i) => [World.pathDist(p.x, p.y), i]).filter(([d]) => d < 14).sort((a, b) => a[0] - b[0]).forEach(([, i]) => { if (far(P[i], gates, 90)) gates.push(i); });
    while (gates.length < 3) {
      const best = P.map((p, i) => [free(p) ? Math.min(1e4, ...gates.map(g => Math.hypot(P[g].x - p.x, P[g].y - p.y))) + (Math.sin(p.a) > .8 ? 1 : 0) : -1, i]).sort((a, b) => b[0] - a[0])[0];
      if (best[0] < 110) break;
      gates.push(best[1]);
    }
    if (!gates.length) gates.push(Math.floor(P.length / 4));
    return c.gates = gates;
  }
  fence(id, i, o, c) {
    const { scene, state } = this, P = this.oval(o), gates = this.openings(o, c).filter(g => P[g]), cells = this.cells(state.area), stone = CLANS[c.kind].wall === 'stone', dist = (p, g) => Math.hypot(P[g].x - p.x, P[g].y - p.y);
    if (!gates.length) return;
    if (!this.rings.some(r => r.i === i)) this.rings.push({ i, o, gates: gates.map(g => { const at = k => ({ x: o.x + (P[g].x - o.x) * k, y: o.y + 14 + (P[g].y - o.y - 14) * k }); return { in: at(.88), out: at(1.13), x: P[g].x, y: P[g].y }; }) });
    const gap = COLONY.ring.gap, order = P.filter(p => gates.every(g => dist(p, g) > gap)).sort((a, b) => Math.min(...gates.map(g => dist(a, g))) - Math.min(...gates.map(g => dist(b, g))));
    // Et tårn på hver side af de første porte. De står lige inden for muren.
    const posts = gates.slice(0, 2).flatMap(g => [-1, 1].map(s => { let n = g; do n = (n + s + P.length) % P.length; while (dist(P[n], g) <= gap + 8 && n !== g); const p = P[n]; return { x: Math.round(o.x + (p.x - o.x) * .9), y: Math.round(o.y + 14 + (p.y - o.y - 14) * .9) }; }));
    const put = (key, kind, p) => {
      if (this.raised.has(key) || (Math.abs(p.x - state.x) < 24 && Math.abs(p.y - state.y) < 20)) return;
      this.raised.add(key);
      // Vand, klipper, stier, porte og det, man selv har bygget, får lov at være i fred.
      if (p.x < 40 || p.y < 60 || p.x > World.W - 40 || p.y > World.H - 20 || World.shore(p.x, p.y) < 4 || World.pathDist(p.x, p.y) < 15 || World.byGate(p.x, p.y, 60) || cells.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < COLONY.build)) return;
      const k = World.KINDS[kind], hit = scene.near(p.x, p.y, 50).filter(t => t.k.hw && !t.k.wall && Math.abs(t.x - p.x) < t.k.hw + k.hw && Math.abs(t.y - p.y) < t.k.hh + k.hh);
      if (hit.some(t => t.k.gives !== 'wood')) return;
      for (const t of hit) scene.uproot(t);
      const t = scene.raise({ kind, x: p.x, y: p.y }); if (k.tower) this.towers.push({ i, id, x: p.x, y: p.y, t, wait: Math.random() * 2 });
      for (const f of scene.night.foes) if (Math.abs(f.x - p.x) < k.hw + 6 && Math.abs(f.y - p.y) < k.hh + 4) f.ghost = 3;
    };
    for (let n = 0; n < c.towers && n < posts.length; n++) put(`${id}/t${n}`, stone ? 'stonetower' : 'tower', posts[n]);
    for (let n = 0; n < c.wall && n < order.length; n++) put(`${id}/w${n}`, stone ? 'stonewall' : 'palisade', order[n]);
  }
  // Er der en mur i vejen, går væsnerne hen til den nærmeste port og igennem. Giver retningen.
  route(f, a, dt) {
    if (!this.rings.length || f.flies) return a;
    if (f.ghost > 0) { f.ghost -= dt; return a; }
    if (f.via) {
      const p = f.via.to[0];
      if ((f.via.left -= dt) <= 0) { f.via = null; f.ghost = 3; return a; }
      if (Math.hypot(p.x - f.x, p.y - f.y) < 9) { f.via.to.shift(); if (!f.via.to.length) { f.via = null; return a; } }
      return Math.atan2(f.via.to[0].y - f.y, f.via.to[0].x - f.x);
    }
    for (const r of this.rings) {
      if (Math.abs(f.x - r.o.x) > 300 || Math.abs(f.y - r.o.y) > 270) continue;
      const x = f.x + Math.cos(a) * 26, y = f.y + Math.sin(a) * 26, now = this.inside(r.o, f.x, f.y);
      if (!this.scene.hits(x, y, t => t.k.wall && Math.abs(t.x - x) < t.k.hw + 8 && Math.abs(t.y - y) < t.k.hh + 8)) continue;
      const g = [...r.gates].sort((p, q) => Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[0];
      if (this.inside(r.o, f.x + Math.cos(a) * 60, f.y + Math.sin(a) * 60) === now) continue;
      f.via = { to: now ? [g.in, g.out] : [g.out, g.in], left: 14 };
      return Math.atan2(f.via.to[0].y - f.y, f.via.to[0].x - f.x);
    }
    return a;
  }
  // Vagterne i tårnene skyder på fjender: på en selv, hvis man er uvenner, og på rivaler og dem, der jager en ven.
  guard(dt) {
    const { scene, state } = this, { night, folk } = scene, G = COLONY.guard;
    for (const w of this.towers) {
      if ((w.wait -= dt) > 0 || Math.hypot(w.x - state.x, w.y - state.y) > 600) continue;
      w.wait = .4;
      const own = night.foes.filter(f => f.camp === w.i && !f.young); if (!own.length) continue;
      const me = own[0], mood = folk.mood(me), m = Math.hypot(state.x - w.x, state.y - w.y), sx = w.x, sy = w.y - 34;
      if ((mood < 0 || own.some(f => f.angry > 0)) && m < G.range) {
        const a = Math.atan2(state.y - w.y, state.x - w.x) + (Math.random() - .5) * .14, v = 210, all = Math.min(1, (m + 25) / v);
        night.rocks.push({ arrow: true, hurt: G.hurt, x: sx, y: w.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, left: all, all, img: scene.add.image(sx, sy, 'dart').setRotation(a) });
        w.wait = G.wait; Sound.play('shoot'); continue;
      }
      const o = night.foes.find(o => o.camp !== w.i && !o.asleep && !o.young && Math.hypot(o.x - w.x, o.y - w.y) < G.range && (me.k.rival?.includes(o.kind) || (mood > 0 && o.hunts && folk.hostile(o))));
      if (!o) continue;
      w.wait = G.wait; const d = scene.add.image(sx, sy, 'dart').setDepth(5200).setRotation(Math.atan2(o.y - 8 - sy, o.x - sx));
      scene.tweens.add({ targets: d, x: o.x, y: o.y - 8, duration: 260, onComplete: () => { d.destroy(); if (!o.gone) night.strike(o, G.foe, o.x - w.x, o.y - w.y, 'foe'); } });
    }
  }
  settlers(id, c, area) {
    const s = COLONY.spread;
    if (!this.village(id) || Object.keys(c.who).length < (c.kind === 'troll' ? 3 : s.folk) || c.wood < s.wood || c.stone < s.stone || c.food < s.food || World.areas[area].camps.length >= COLONY.most[area] || Math.random() > s.chance) return;
    const site = this.site(id, area); if (!site) return;
    c.wood -= s.wood; c.stone -= s.stone; c.food -= s.food / 2;
    (this.sites[area] ||= []).push({ kind: c.kind, ...site }); World.settle(this.sites);
    const nid = area + ':' + (World.areas[area].camps.length - 1), start = CLANS[c.kind].start;
    const n = this.camps[nid] = { kind: c.kind, who: {}, away: 0, back: 0, ...start, food: 4, wood: 6, stone: 4, crystal: 0, huts: 0, wall: 0, towers: 0, gates: [], at: [], hunger: 0, hunt: 0, live: {}, rich: 1, rocks: 1, last: 0 };
    for (const j of Object.entries(c.who).filter(([, t]) => !(t > 0 && this.at - t < COLONY.young)).map(([j]) => j).slice(-(c.kind === 'troll' ? 1 : 3))) { delete c.who[j]; this.add(n); }
    // Den nye lejr har det samme forhold til en som den, de kommer fra.
    const { folk } = this.scene; if (folk.camps[id]) Object.assign(folk.of(nid), { rep: folk.camps[id].rep, sworn: folk.camps[id].sworn });
    this.tell(id, `Nogle af ${RACES[c.kind].many.toLowerCase()} er draget ud for at bygge en ny lejr`);
    if (area === this.state.area) this.scene.found(World.camp(nid));
  }
  // Alt, hvad man har bygget i et område, som midten af felterne.
  cells(area) {
    if (area === this.state.area) return [...this.scene.builder.top.values(), ...this.scene.builder.floor.values()].map(b => [b.tx * T + 8, b.ty * T + 8]);
    return Object.values(this.state.areas[area]?.built || {}).flatMap(l => String(l).split(' ')).filter(Boolean).map(c => c.split(',').map(v => v * T + 8));
  }
  site(id, area) {
    const s = COLONY.spread, me = World.camp(id), a = World.areas[area], cells = this.cells(area), was = this.state.area;
    World.use(area);
    try {
      for (let i = 0; i < 60; i++) {
        const an = Math.random() * 6.28, r = s.near + Math.random() * (s.far - s.near), x = Math.round(me.x + Math.cos(an) * r), y = Math.round(me.y + Math.sin(an) * r), far = (o, d) => Math.hypot(o.x - x, o.y - y) > d;
        if (x < 200 || y < 220 || x > a.w - 200 || y > a.h - 200 || [[0, 0], [60, 0], [-60, 0], [0, 50], [0, -60]].some(([p, q]) => World.shore(x + p, y + q) < 20)) continue;
        if (!a.camps.every(o => far(o, s.gap)) || !a.gates.every(o => far(o, 260)) || (area === 'forest' && !far(World.START, COLONY.start))) continue;
        if (cells.some(([p, q]) => Math.hypot(p - x, q - y) < COLONY.site) || (area === was && !far(this.state, 420))) continue;
        return { x, y };
      }
    } finally { World.use(was); }
    return null;
  }

  // Kaldes, når området er tegnet: hytterne stilles op, og det, der er hentet imens, mangler i naturen.
  enter() { this.raised = new Set(); this.rings = []; this.towers = []; this.raise(); }
  raise() {
    const { scene, state } = this, area = state.area;
    World.here.camps.forEach((o, i) => {
      const id = area + ':' + i, c = this.camps[id]; if (!c) return;
      for (let n = 0; n < c.huts; n++) {
        const key = id + '/' + n; if (this.raised.has(key)) continue;
        c.at[n] ||= this.spot(o); if (!c.at[n]) { c.at.length = n; break; }
        const [x, y] = c.at[n]; this.raised.add(key); for (const t of scene.near(x, y, 60)) if (t.gone && t.k.gives === 'wood' && Math.abs(t.x - x) < 44 && Math.abs(t.y - y) < 36) scene.uproot(t);
        scene.raise({ kind: c.kind === 'human' ? 'cottage' : 'hut', x, y });
        for (const f of scene.night.foes) if (Math.abs(f.x - x) < 30 && Math.abs(f.y - y) < 16) { const p = scene.night.clearSpot({ x, y: y + 24, kind: f.kind }); if (p) { f.x = p.x; f.y = p.y; } }
      }
      if (this.village(id) && !this.raised.has(id)) { this.raised.add(id); scene.raise({ kind: 'banner', x: o.x + 50, y: o.y + 4 }); }
      if (c.wall || c.towers) this.fence(id, i, o, c);
      this.harvest(id, o, c);
    });
    const gems = Math.floor(this.owe[area + ':crystal'] || 0), nodes = scene.gather.filter(t => t.k.holds && t.k.gives === 'crystal' && t.left > 0);
    if (gems && nodes.length) { this.owe[area + ':crystal'] -= gems; for (let i = 0; i < gems; i++) scene.mine(nodes[i % nodes.length], 1); }
  }
  // Træer og sten, som kolonien har hentet, mens ingen så på.
  harvest(id, o, c) {
    const { scene, state } = this, built = this.cells(state.area), free = t => !t.gone && built.every(([x, y]) => Math.hypot(x - t.x, y - t.y) > 90), hidden = t => !t.shown || Math.hypot(t.x - state.x, t.y - state.y) > 420;
    const by = (a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y);
    const trees = scene.near(o.x, o.y, 330).filter(t => t.k.gives === 'wood' && free(t)).sort(by), rocks = scene.near(o.x, o.y, 620).filter(t => t.k.holds && t.k.gives === 'stone' && t.left > 0 && free(t)).sort(by);
    c.rich = Math.min(1, trees.length / 12); c.rocks = rocks.length ? 1 : .35;
    const cut = trees.filter(hidden);
    for (let n = Math.min(14, Math.floor((this.owe[id + ':wood'] || 0) / 4)); n > 0; n--) { this.owe[id + ':wood'] -= 4; const t = cut.shift(); if (t) scene.clear(t, Date.now() - Math.random() * 6e5); }
    const dug = Math.floor(this.owe[id + ':stone'] || 0); if (dug > 0) { this.owe[id + ':stone'] -= dug; if (rocks[0]) scene.mine(rocks[0], dug); }
  }
  // En plads til en hytte rundt om bålet: fri for træer, vand og port og langt fra det, man selv har bygget.
  spot(o) {
    const { scene, state } = this, built = this.cells(state.area);
    for (let r = 78; r < 210; r += 14) for (let k = 0; k < 12; k++) {
      const a = k * .5236 + r * .05, x = Math.round(o.x + Math.cos(a) * r), y = Math.round(o.y + Math.sin(a) * r * .85);
      if (x < 80 || y < 110 || x > World.W - 80 || y > World.H - 70 || Math.abs(x - state.x) < 44 && Math.abs(y - state.y) < 34) continue;
      if ([-26, -13, 0, 13, 26].some(p => [-14, 0, 12].some(q => scene.blocked(x + p, y + q) || World.byGate(x + p, y + q, 60)))) continue;
      if (scene.solid.some(t => !t.gone && Math.abs(t.x - x) < 40 && Math.abs(t.y - y) < 32) || built.some(([p, q]) => Math.hypot(p - x, q - y) < COLONY.build) || World.pathDist(x, y) < 24) continue;
      return [x, y];
    }
    return null;
  }

  // Arbejde, man kan se: en af dem går ud til et træ, en busk eller en sten og bærer det hjem.
  work(f) {
    const id = this.scene.folk.id(f), c = this.camps[id]; if (!c || f.young || !this.here(id)) return;
    const wants = CLANS[f.kind].wants.filter(k => k === 'berry' ? c.food < COLONY.keep.food : c[k] < COLONY.keep[k]);
    let best = null, d = 1e9;
    for (const t of this.scene.near(f.home.x, f.home.y, 250)) {
      if (t.gone || !wants.includes(t.k.gives) || (t.k.gives === 'stone' && !t.k.holds) || this.scene.night.foes.some(o => o.job?.t === t)) continue;
      const m = Math.hypot(t.x - f.x, t.y - f.y) * (.7 + Math.random() * .8);
      if (m < d && this.cells(this.state.area).every(([x, y]) => Math.hypot(x - t.x, y - t.y) > 90)) { d = m; best = t; }
    }
    if (best) f.job = { t: best, left: 45, busy: 5 };
  }
  // Hvor den skal hen lige nu: { x, y, stop }, eller null, når arbejdet er slut.
  toil(f, dt) {
    const j = f.job, { scene } = this;
    if ((j.left -= dt) <= 0) { f.job = null; return null; }
    if (f.load) {
      if (Math.hypot(f.home.x - f.x, f.home.y - f.y) > 24) return f.home;
      const c = this.camps[scene.folk.id(f)], [k, n] = f.load, key = k === 'berry' ? 'food' : k, v = k === 'berry' ? n * COLONY.food.berry : n;
      if (c) { c[key] += v; c.live[key] = (c.live[key] || 0) + v; }
      f.load = null; f.pouch?.destroy(); f.pouch = null; f.job = null; return null;
    }
    const t = j.t; if (t.gone) { f.job = null; return null; }
    if (Math.hypot(t.x - f.x, (t.y - f.y) * 1.3) > 15 + t.k.hw + (f.reach || 0) / 2) return t;
    j.left = Math.max(j.left, 20); j.busy -= dt; const g = t.k.gives;
    if (g !== 'berry' && Math.floor(j.busy) !== j.beat) { j.beat = Math.floor(j.busy); scene.bits(t, 4); if (this.scene.life && Math.hypot(f.x - this.state.x, f.y - this.state.y) < 170) Sound.play(g); }
    if (j.busy > 0) return { x: t.x, y: t.y, stop: true };
    if (g === 'stone') scene.mine(t, 3); else scene.clear(t, Date.now());
    f.load = [g, g === 'wood' ? 4 : g === 'stone' ? 3 : 2]; f.pouch ||= scene.add.image(f.x, f.y, 'item_' + g).setScale(.75); j.left = 40;
    return f.home;
  }
}
