// Verdenen: hvor der er vand og sti, hvor tingene står, og hvordan jorden tegnes.
const World = (() => {
  // W og H er den oprindelige verden i øverste venstre hjørne. Den laves altid først og ens, så gemte verdener passer.
  const W = 1440, H = 1120, { hash } = Art;
  const START = { x: 720, y: 600 }, RUNE = { x: 720, y: 530 };
  const FOREST_PONDS = [[1070, 380, 165, 100], [360, 790, 135, 90], [420, 250, 90, 58]];
  const FOREST_PATHS = [
    [[720, 530], [600, 600], [430, 610], [240, 540], [90, 560]],
    [[720, 530], [790, 440], [800, 300], [710, 170], [560, 120]],
    [[720, 530], [850, 640], [1050, 690], [1200, 860], [1340, 900]],
    [[600, 600], [600, 790], [700, 960]],
  ];
  // Hvert område har sine egne søer, stier og porte. En port står mellem to søjler, og man kommer ud foran den, den fører til.
  const AREAS = {
    forest: { name: 'Den magiske skov', ponds: FOREST_PONDS, paths: FOREST_PATHS, gates: [{ x: 560, y: 128, to: 'cave' }, { x: 1332, y: 896, to: 'frost' }], w: 2880, h: 2240,
      morePonds: [[2050, 680, 170, 95], [1350, 1450, 190, 120], [2560, 1350, 150, 170], [300, 1480, 130, 90], [1750, 2060, 180, 80]],
      morePaths: [
        [[1340, 900], [1560, 1010], [1900, 1000], [2350, 900]], [[1900, 1000], [1900, 1430]],
        [[700, 960], [690, 1200], [620, 1480], [900, 1750], [1100, 1930]], [[900, 1750], [1500, 1800], [2250, 2030]],
        [[1560, 1010], [1700, 700], [1750, 440], [2200, 380], [2540, 360]],
      ],
      // Lejre: hvem der bor der, og hvor mange. Alle ligger uden for den gamle del af skoven.
      camps: [['goblin', 1750, 420, 3], ['goblin', 620, 1500, 3], ['goblin', 2350, 900, 4], ['orc', 1900, 1450, 3], ['orc', 1100, 1950, 3], ['orc', 2600, 1800, 4], ['troll', 2550, 350, 1], ['troll', 350, 2050, 1], ['troll', 2250, 2050, 2]],
      stray: { slime: 8, bat: 6 } },
    cave: {
      name: 'Krystalhulen', deep: true, ponds: [[1120, 690, 80, 44]], gates: [{ x: 720, y: 930, to: 'forest' }],
      camps: [['goblin', 270, 620, 3]], stray: { bat: 4, slime: 2 },
      paths: [[[720, 940], [640, 700], [300, 620]], [[640, 700], [980, 760]], [[640, 700], [620, 360], [1080, 300]]],
      rooms: [[720, 960, 150, 90], [640, 700, 190, 120], [300, 620, 160, 115], [1090, 700, 210, 145], [610, 350, 170, 110], [1090, 300, 185, 125]],
      golem: { x: 1100, y: 290 },
    },
    frost: { name: 'Frostsletten', ponds: [[930, 330, 155, 92], [400, 850, 175, 90]], gates: [{ x: 150, y: 560, to: 'forest' }], w: 2160, h: 1680,
      morePonds: [[1800, 880, 150, 90], [900, 1400, 200, 100]], morePaths: [[[1280, 900], [1500, 1100], [1800, 1340]], [[1100, 700], [1500, 560], [1750, 500]]],
      camps: [['orc', 1750, 500, 3], ['troll', 1800, 1350, 1]], stray: { ghost: 6 },
      paths: [[[150, 572], [450, 520], [760, 600], [1100, 700], [1280, 900]], [[760, 600], [700, 300], [500, 180]]] },
  };
  const full = a => ({ w: W, h: H, camps: [], ...a, ponds: [...a.ponds, ...(a.morePonds || [])], paths: [...a.paths, ...(a.morePaths || [])] });
  const FULL = Object.fromEntries(Object.entries(AREAS).map(([k, a]) => [k, full(a)]));
  for (const a of Object.values(FULL)) a.camps = a.camps.map(([kind, x, y, n]) => ({ kind, x, y, n, r: kind === 'troll' ? 62 : 54 }));
  let A = FULL.forest, now = 'forest';
  const smooth = t => t * t * (3 - 2 * t);
  const noise = (x, y, size, seed) => {
    x /= size; y /= size;
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    const a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  // Under 0 er vand. Værdien er cirka afstanden til bredden i pixels.
  const pond = (x, y) => {
    let best = 1e9;
    for (const [cx, cy, rx, ry] of A.ponds) {
      const d = (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
      if (d < best) best = d;
    }
    return best > 60 ? best : best + (noise(x, y, 34, 7) - .5) * 34;
  };
  // I hulen er alt uden for rummene og gangene klippe. Over 0 kan man gå.
  const room = (x, y) => {
    if (!A.rooms) return 1e9;
    let v = 32 - pathDist(x, y);
    for (const [cx, cy, rx, ry] of A.rooms) v = Math.max(v, (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * Math.min(rx, ry));
    return v + (noise(x, y, 30, 17) - .5) * 22;
  };
  const shore = (x, y) => Math.min(pond(x, y), room(x, y));
  const wet = (x, y) => pond(x, y) < 0 && room(x, y) > 0;
  const byGate = (x, y, r = 26) => A.gates.some(g => Math.abs(g.x - x) < r && y > g.y - 20 && y < g.y + 34);
  const pathDist = (x, y) => {
    let best = 1e18;
    for (const line of A.paths) for (let i = 1; i < line.length; i++) {
      const ax = line[i - 1][0], ay = line[i - 1][1], dx = line[i][0] - ax, dy = line[i][1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), ex = x - ax - dx * t, ey = y - ay - dy * t;
      best = Math.min(best, ex * ex + ey * ey);
    }
    return Math.sqrt(best);
  };
  const water = (x, y) => shore(x, y) < 0;

  // hw/hh: halv bredde og højde af det, man støder ind i. base: hvor foden er i billedet.
  const KINDS = {
    oak: { gives: 'wood', hits: 6, n: 4, hw: 6, hh: 4, base: 62 }, blossom: { gives: 'wood', hits: 6, n: 4, hw: 6, hh: 4, base: 62 },
    pine: { gives: 'wood', hits: 6, n: 4, hw: 5, hh: 4, base: 66 },
    rock1: { gives: 'stone', hits: 5, n: 3, hw: 11, hh: 5, base: 20 }, rock2: { gives: 'stone', hits: 5, n: 3, hw: 11, hh: 5, base: 20 },
    crystal: { gives: 'crystal', hits: 4, n: 2, hw: 10, hh: 4, base: 29, glow: 'glowBlue' }, rose: { gives: 'crystal', hits: 4, n: 2, hw: 10, hh: 4, base: 29, glow: 'glowPink' },
    shroomA: { gives: 'shroom', item: 'blue', hits: 1, n: 1, hw: 0, hh: 0, base: 17, glow: 'glowBlue' }, shroomB: { gives: 'shroom', item: 'red', hits: 1, n: 1, hw: 0, hh: 0, base: 17 },
    herb: { gives: 'herb', item: 'herb', hits: 1, n: 1, hw: 0, hh: 0, base: 13 },
    bush: { gives: 'berry', item: 'berry', yield: 2, hits: 1, n: 1, hw: 0, hh: 0, base: 17, bare: 'bushBare' }, frostbush: { gives: 'berry', item: 'berry', yield: 2, hits: 1, n: 1, hw: 0, hh: 0, base: 17, bare: 'frostbushBare' },
    tuft: { hw: 0, hh: 0, base: 5 },
    frostpine: { gives: 'wood', hits: 7, n: 4, hw: 5, hh: 4, base: 66 }, snowrock: { gives: 'stone', hits: 5, n: 3, hw: 11, hh: 5, base: 20 },
    // Lejrenes ting kan ikke samles.
    tent: { hw: 17, hh: 6, base: 34 }, campfire: { hw: 7, hh: 3, base: 19, glow: 'glowFire', flicker: true }, totem: { hw: 5, hh: 3, base: 41 },
    stalag: { gives: 'stone', hits: 5, n: 3, hw: 8, hh: 4, base: 32 },
  };

  // Hulen og sletten: et antal af hver slags, de sjældne først og langt fra hinanden.
  const placeRest = () => {
    const list = [], seed = now === 'cave' ? 901 : 902;
    let n = 0;
    const rnd = () => hash(n++, 78, seed), g0 = A.gates[0];
    const add = (kind, x, y) => list.push({ kind, x: Math.round(x), y: Math.round(y) });
    if (now === 'frost') {
      for (let x = 14; x < W; x += 31) for (const y of [34, 62, H - 26, H - 4]) add('frostpine', x + (y % 4) * 5 + rnd() * 6, y + rnd() * 5);
      for (let y = 92; y < H - 40; y += 27) for (const x of [12, 40, W - 40, W - 12]) add('frostpine', x + rnd() * 5, y + rnd() * 8);
    } else { add('crystal', 1050, 250); add('rose', 1150, 262); add('crystal', 1180, 330); add('rose', 1030, 345); }
    const some = (kinds, want, gap, solid, ok = () => true) => {
      for (let i = 0, got = 0; i < 4000 && got < want; i++) {
        const x = 70 + rnd() * (W - 140), y = 96 + rnd() * (H - 160), k = kinds[Math.floor(rnd() * kinds.length)];
        if (shore(x, y) < (solid ? 17 : 9) || pathDist(x, y) < (solid ? 24 : 12) || Math.hypot(x - g0.x, y - g0.y) < 70 || !ok(x, y)) continue;
        if (A.golem && Math.hypot(x - A.golem.x, y - A.golem.y) < 90) continue;
        if (list.some(o => Math.hypot(o.x - x, (o.y - y) * 1.3) < (o.kind === kinds[0] ? gap : Math.min(gap, 34)))) continue;
        add(k, x, y); got++;
      }
    };
    if (now === 'cave') {
      some(['crystal'], 2, 300, true); some(['rose'], 2, 300, true); some(['shroomA'], 4, 200, false);
      some(['stalag', 'rock1', 'rock2'], 46, 38, true); some(['shroomB'], 6, 90, false);
    } else {
      some(['crystal'], 3, 320, true); some(['shroomA'], 3, 300, false); some(['snowrock'], 48, 50, true);
      some(['frostpine'], 150, 38, true, (x, y) => noise(x, y, 130, 71) > .4); some(['shroomB'], 12, 90, false);
    }
    return list;
  };

  const placeOld = () => {
    if (now !== 'forest') return placeRest();
    const list = [];
    let n = 0;
    const rnd = () => hash(n++, 77, 1234);
    const free = (x, y, gap, solid) => {
      if (shore(x, y) < (solid ? 16 : 6) || pathDist(x, y) < (solid ? 28 : 14)) return false;
      if (Math.hypot(x - RUNE.x, (y - RUNE.y) * 1.2) < (solid ? 105 : 60)) return false;
      return list.every(o => Math.hypot(o.x - x, (o.y - y) * 1.3) > gap);
    };
    const add = (kind, x, y) => list.push({ kind, x: Math.round(x), y: Math.round(y) });
    const treeAt = (x, y) => {
      const zone = noise(x, y, 330, 31);
      return zone > .56 ? 'blossom' : zone < .38 ? 'pine' : rnd() < .12 ? 'blossom' : 'oak';
    };
    for (let x = 14; x < W; x += 31) for (const y of [34, 62, H - 26, H - 4]) add(treeAt(x, y), x + (y % 4) * 5 + rnd() * 6, y + rnd() * 5);
    for (let y = 92; y < H - 40; y += 27) for (const x of [12, 40, W - 40, W - 12]) add(treeAt(x, y), x + rnd() * 5, y + rnd() * 8);
    // Et par ting tæt på starten, så man straks har noget at samle.
    add('crystal', 640, 470); add('rock1', 806, 566); add('oak', 632, 660); add('rose', 832, 490);
    const scatter = (tries, gap, solid, pick) => {
      for (let i = 0; i < tries; i++) {
        const x = 70 + rnd() * (W - 140), y = 96 + rnd() * (H - 150);
        if (free(x, y, gap, solid)) { const k = pick(x, y); if (k) add(k, x, y); }
      }
    };
    scatter(90, 60, true, () => rnd() < .5 ? 'crystal' : 'rose');
    list.splice(0, list.length, ...list.filter((o, i) => i < 400));
    scatter(170, 40, true, () => rnd() < .5 ? 'rock1' : 'rock2');
    scatter(900, 38, true, (x, y) => noise(x, y, 130, 61) > .4 && treeAt(x, y));
    scatter(140, 18, false, () => rnd() < .55 ? 'shroomA' : 'shroomB');
    scatter(420, 13, false, () => 'tuft');
    // Krystaller og blå svampe er sjældne: kun dem, der ligger langt fra start og langt fra hinanden, bliver.
    // De sorteres fra til sidst, så alt andet står, hvor det stod i gemte verdener.
    const RARE = { crystal: [230, 260], rose: [230, 260], shroomA: [250, 200] }, kept = [];
    return list.filter(o => {
      const rule = RARE[o.kind];
      if (!rule) return true;
      const same = kept.filter(k => (k.kind === 'shroomA') === (o.kind === 'shroomA'));
      if (Math.hypot(o.x - START.x, o.y - START.y) < rule[1] || same.some(k => Math.hypot(k.x - o.x, k.y - o.y) < rule[0])) return false;
      kept.push(o);
      return true;
    });
  };

  // Hele området: den gamle del, som den altid har været, og så det nye land mod øst og syd og lejrene.
  // Bærbuske: flest omkring starten, så man kan klare sig tæt på hjemmet.
  const place = () => {
    const list = placeAll();
    if (now === 'cave') return list;
    let n = 0;
    const rnd = () => hash(n++, 91, now.length), bushes = []; let kind = now === 'frost' ? 'frostbush' : 'bush';
    const put = (want, gap, at) => { for (let i = 0, got = 0; i < 1500 && got < want; i++) {
      const [x, y] = at().map(Math.round);
      if (x < 70 || y < 96 || x > A.w - 70 || y > A.h - 60 || shore(x, y) < 10 || pathDist(x, y) < 18 || A.camps.some(c => Math.hypot(c.x - x, c.y - y) < 120)) continue;
      if (now === 'forest' && Math.hypot(x - RUNE.x, (y - RUNE.y) * 1.2) < 75) continue;
      if (bushes.some(o => Math.hypot(o.x - x, o.y - y) < gap) || list.some(o => o.kind !== 'tuft' && Math.hypot(o.x - x, (o.y - y) * 1.3) < 24)) continue;
      bushes.push({ kind, x, y }); got++;
    } };
    if (now === 'forest') put(9, 70, () => { const a = rnd() * 6.28, r = 90 + rnd() * 300; return [START.x + Math.cos(a) * r, START.y + Math.sin(a) * r]; });
    put(now === 'forest' ? 42 : 14, 210, () => [rnd() * A.w, rnd() * A.h]);
    // Lægeurter er sjældne, men et par stykker gror inden for rækkevidde af starten.
    kind = 'herb';
    if (now === 'forest') put(3, 60, () => { const a = rnd() * 6.28, r = 160 + rnd() * 330; return [START.x + Math.cos(a) * r, START.y + Math.sin(a) * r]; });
    put(now === 'forest' ? 18 : 6, 150, () => [rnd() * A.w, rnd() * A.h]);
    return [...list, ...bushes];
  };
  const placeAll = () => {
    const all = A, { w, h, camps } = all, bigger = w > W;
    A = { ...AREAS[now] };
    let list; try { list = placeOld(); } finally { A = all; }
    const rare = o => ['crystal', 'rose', 'shroomA'].includes(o.kind), solid = o => KINDS[o.kind].hw > 0;
    const camped = (x, y, more = 0) => camps.some(c => Math.hypot(c.x - x, c.y - y) < c.r + more);
    list = list.filter(o => !(bigger && (o.x >= 1398 || o.y >= 1092)) && (rare(o) || !solid(o) || !(camped(o.x, o.y) || (bigger && pathDist(o.x, o.y) < 20))));
    const cells = new Map(), key = (x, y) => (x >> 6) * 1000 + (y >> 6);
    const note = o => { const k = key(o.x, o.y); cells.has(k) ? cells.get(k).push(o) : cells.set(k, [o]); };
    list.forEach(note);
    const add = (kind, x, y) => { const o = { kind, x: Math.round(x), y: Math.round(y) }; list.push(o); note(o); };
    const clear = (x, y, gap) => {
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of cells.get(key(x, y) + i * 1000 + j) || []) if (Math.hypot(o.x - x, (o.y - y) * 1.3) <= gap) return false;
      return true;
    };
    for (const c of camps) {
      add('campfire', c.x, c.y); add('tent', c.x - 34, c.y - 24);
      if (c.kind !== 'troll') add('tent', c.x + 32, c.y - 28);
      if (c.kind !== 'goblin') add('totem', c.x + (c.kind === 'orc' ? 0 : 34), c.y - 40);
      if (c.kind === 'troll') add(now === 'frost' ? 'crystal' : 'rose', c.x + 40, c.y + 10); // trolden vogter en krystal
    }
    if (!bigger) return list;
    let n = 0;
    const rnd = () => hash(n++, 79, now === 'forest' ? 4321 : 4322), frost = now === 'frost';
    const treeAt = (x, y) => { if (frost) return 'frostpine'; const zone = noise(x, y, 330, 31); return zone > .56 ? 'blossom' : zone < .38 ? 'pine' : rnd() < .12 ? 'blossom' : 'oak'; };
    for (let x = 14; x < w; x += 31) for (const y of [34, 62, h - 26, h - 4]) if (x >= 1398 || y > H) add(treeAt(x, y), x + (y % 4) * 5 + rnd() * 6, y + rnd() * 5);
    for (let y = 92; y < h - 40; y += 27) for (const x of [12, 40, w - 40, w - 12]) if (y >= 1092 || x > W) add(treeAt(x, y), x + rnd() * 5, y + rnd() * 8);
    const scatter = (tries, gap, isSolid, pick, apart = 0) => {
      for (let i = 0; i < tries; i++) {
        const x = 70 + rnd() * (w - 140), y = 96 + rnd() * (h - 150);
        if (x < 1398 && y < 1092) continue;
        if (shore(x, y) < (isSolid ? 17 : 8) || pathDist(x, y) < (isSolid ? 28 : 14) || camped(x, y, 14) || !clear(x, y, gap)) continue;
        if (apart && list.some(o => rare(o) && (o.kind === 'shroomA') === (apart < 400) && Math.hypot(o.x - x, o.y - y) < apart)) continue;
        const k = pick(x, y); if (k) add(k, x, y);
      }
    };
    const big = w * h / (W * H);
    scatter(500, 60, true, () => frost || rnd() < .5 ? 'crystal' : 'rose', 430);
    scatter(500, 18, false, () => 'shroomA', 390);
    scatter(170 * big, 40, true, () => frost ? 'snowrock' : rnd() < .5 ? 'rock1' : 'rock2');
    scatter((frost ? 420 : 900) * big, 38, true, (x, y) => noise(x, y, 130, frost ? 71 : 61) > .4 && treeAt(x, y));
    scatter(70 * big, 18, false, () => rnd() < .5 && 'shroomB');
    if (!frost) scatter(420 * big, 13, false, () => 'tuft');
    return list;
  };

  // Alle, der bor i området. De har faste navne, så man kan huske, hvem der er slået ihjel.
  const residents = () => {
    const out = [];
    A.camps.forEach((c, i) => { for (let j = 0; j < c.n; j++) { const a = .6 + j / c.n * 6.28; out.push({ id: `${now}:${i}.${j}`, camp: i, kind: c.kind, x: c.x + Math.cos(a) * 28, y: c.y + 10 + Math.sin(a) * 22 }); } });
    if (A.golem) out.push({ id: now + ':golem', kind: 'golem', ...A.golem });
    let n = 0;
    const rnd = () => hash(n++, 83, now.length), g0 = now === 'forest' ? START : A.gates[0];
    for (const [kind, want] of Object.entries(A.stray)) for (let i = 0, tries = 0; i < want && tries < 900; tries++) {
      const x = 80 + rnd() * (A.w - 160), y = 100 + rnd() * (A.h - 170);
      if (shore(x, y) < 14 || Math.hypot(x - g0.x, y - g0.y) < (now === 'forest' ? 560 : 330) || A.camps.some(c => Math.hypot(c.x - x, c.y - y) < 200) || out.some(o => Math.hypot(o.x - x, o.y - y) < 150)) continue;
      out.push({ id: `${now}:${kind}${i++}`, kind, x, y });
    }
    return out;
  };

  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const colors = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rgb(v)]));
  const GREEN = {
    g0: '#3a9273', g1: '#46a47a', g2: '#58b581', blade: '#79cc8d', dark: '#2f7f6b',
    p0: '#c79a75', p1: '#d9b087', p2: '#a97a62', bank: '#8a5f58', bankD: '#5f4452', sand: '#e6cf9f',
    w0: '#2b7fae', w1: '#3597c0', w2: '#54b9d2', foam: '#c9f7ee', fA: '#ffd0e6', fB: '#fff0a8', fC: '#c9b6ff', stone: '#8d93b0', stoneD: '#666b8f',
  };
  const PAINT = {
    forest: colors(GREEN),
    cave: colors({ ...GREEN, g0: '#454368', g1: '#504e76', g2: '#5c5a85', blade: '#7876a5', dark: '#39375a', p0: '#6b5f7c', p1: '#7a6d8a', p2: '#574c69',
      bank: '#3d3a60', bankD: '#2c2a48', sand: '#8d8ab8', w0: '#1d5f86', w1: '#25789c', w2: '#3aa3b8', foam: '#8ff0e6', fA: '#48d8e8', fB: '#a8fff4', fC: '#f074c0' }),
    frost: colors({ ...GREEN, g0: '#bcd0e6', g1: '#d0e0f0', g2: '#e4eff9', blade: '#ffffff', dark: '#a5bdd9', p0: '#a9a8c6', p1: '#bbbad4', p2: '#8d8bb0',
      bank: '#7f93b5', bankD: '#5d7096', sand: '#f4fbff', w0: '#4a86b8', w1: '#5f9dca', w2: '#8cc4e2', foam: '#ffffff', fA: '#ffffff', fB: '#eaf6ff', fC: '#9fd4f5' }),
  };
  const WALL = colors({ top: '#1d1a33', edge: '#4b4776', a: '#33305a', b: '#2a2749', c: '#3e3a6a' });
  // Jorden males i felter, efterhånden som man nærmer sig. paint(x, y, size) giver { c, step }, og step(ms) maler videre, til feltet er færdigt.
  const paint = (x0, y0, size) => {
    const c = Art.make(size, size), g = c.getContext('2d'), img = g.createImageData(size, size), all = A, area = now;
    // Kun de søer og stier, der ligger tæt på feltet, skal regnes med.
    const x1 = x0 + size, y1 = y0 + size, M = 70, near = { ...all,
      ponds: all.ponds.filter(([x, y, rx, ry]) => x + rx + M > x0 && x - rx - M < x1 && y + ry + M > y0 && y - ry - M < y1),
      paths: all.paths.flatMap(l => l.slice(1).map((b, i) => [l[i], b])).filter(([a, b]) => Math.max(a[0], b[0]) + M > x0 && Math.min(a[0], b[0]) - M < x1 && Math.max(a[1], b[1]) + M > y0 && Math.min(a[1], b[1]) - M < y1),
      camps: all.camps.filter(o => o.x + o.r + M > x0 && o.x - o.r - M < x1 && o.y + o.r + M > y0 && o.y - o.r - M < y1) };
    let y = 0, map;
    const step = ms => {
      const end = performance.now() + ms;
      A = near;
      try {
        if (all.rooms && !map) { map = new Float32Array(size * (size + 32)); for (let j = 0; j < size + 32; j++) for (let i = 0; i < size; i++) map[j * size + i] = shore(x0 + i, y0 + j - 8); }
        const at = map ? (x, y) => map[(y - y0 + 8) * size + x - x0] : shore;
        while (y < size && performance.now() < end) paintInto(img.data, PAINT[area], at, x0, y0, size, y++);
      } finally { A = all; }
      if (y < size) return false;
      g.putImageData(img, 0, 0);
      return true;
    };
    return { c, step };
  };
  const paintInto = (d, C, shore, x0, y0, size, row) => {
    const y = y0 + row;
    for (let x = x0; x < x0 + size; x++) {
      const r = hash(x, y, 3), s = shore(x, y);
      let col;
      if (s < 0 && A.rooms && !(pond(x, y) < 0 && room(x, y) > 0)) {
        // Klippe: lodret væg der, hvor der er gulv lige nedenfor, ellers toppen af klippen.
        const face = [4, 9, 14, 19].some(k => shore(x, y + k) > 0);
        col = face ? (shore(x, y + 19) > 0 && shore(x, y + 18) <= 0 ? WALL.edge : (y + Math.floor(noise(x, y, 9, 81) * 5)) % 6 === 0 ? WALL.b : r > .9 ? WALL.c : WALL.a) : s > -2 ? WALL.edge : WALL.top;
      } else if (s < 0) {
        const above = shore(x, y - 7) >= 0;
        if (above) col = shore(x, y - 5) >= 0 ? (shore(x, y - 1) >= 0 ? C.sand : C.bank) : C.bankD;
        else if (s > -2.2) col = C.foam;
        else {
          const n = noise(x, y * 2.2, 22, 15) + (r - .5) * .05;
          col = s > -9 || n > .72 ? C.w2 : n > .42 ? C.w1 : C.w0;
        }
      } else {
        const pd = pathDist(x, y) + (noise(x, y, 11, 21) - .5) * 9;
        const rd = Math.hypot(x - RUNE.x, (y - RUNE.y) * 1.35);
        if (now === 'forest' && rd < 58) {
          const ring = rd > 53 || (rd > 38 && rd < 41);
          const a = Math.atan2((y - RUNE.y) * 1.35, x - RUNE.x) / Math.PI * 9;
          col = ring || (rd > 41 && Math.abs(a - Math.round(a)) < .06) ? C.stoneD : r > .93 ? C.g1 : C.stone;
        } else if (A.camps.some(o => Math.hypot(x - o.x, (y - o.y) * 1.2) < o.r - 6 + (noise(x, y, 14, 23) - .5) * 26)) col = r > .95 ? C.p2 : noise(x, y, 11, 43) > .55 ? C.p1 : C.p0;
        else if (pd < 11) col = pd > 9 ? C.p2 : r > .96 ? C.p2 : noise(x, y, 9, 41) > .58 ? C.p1 : C.p0;
        else {
          const n = noise(x, y, 60, 5) * .7 + noise(x, y, 14, 6) * .3;
          col = n > .58 ? C.g2 : n > .4 ? C.g1 : C.g0;
          const cell = hash(x >> 2, y >> 2, 9), ix = x & 3, iy = y & 3;
          if (cell > .93 && ((ix === 1 && iy < 3) || (ix === 3 && iy === 1))) col = C.blade;
          else if (cell < .05 && iy === 2 && ix < 3) col = C.dark;
          else if (cell > .915 && cell <= .93 && noise(x, y, 80, 51) > .45) {
            const f = cell > .925 ? C.fA : cell > .92 ? C.fB : C.fC;
            if ((ix === 1 && iy < 3) || (iy === 1 && ix < 3)) col = ix === 1 && iy === 1 ? C.fB : f;
          }
        }
      }
      const i = (row * size + x - x0) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  };
  return { get W() { return A.w; }, get H() { return A.h; }, START, RUNE, KINDS, place, residents, paint, water, shore, wet, byGate, AREAS, use(id) { now = id; A = FULL[id]; }, get here() { return A; } };
})();
