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
    forest: { name: 'Hjemskoven', ponds: FOREST_PONDS, paths: FOREST_PATHS, gates: [{ x: 560, y: 128, to: 'cave' }, { x: 1332, y: 896, to: 'frost' }, { x: 2350, y: 890, to: 'wilds' }], w: 2880, h: 2240,
      morePonds: [[2050, 680, 170, 95], [1350, 1450, 190, 120], [2560, 1350, 150, 170], [300, 1480, 130, 90], [1750, 2060, 180, 80]],
      morePaths: [
        [[1340, 900], [1560, 1010], [1900, 1000], [2350, 900]], [[1900, 1000], [1900, 1430]],
        [[700, 960], [690, 1200], [620, 1480], [900, 1750], [1100, 1930]], [[900, 1750], [1500, 1800], [2250, 2030]],
        [[1560, 1010], [1700, 700], [1750, 440], [2200, 380], [2540, 360]],
      ],
      // Her boede goblinger, orker og trolde før. De er flyttet til Vildskoven, men lysningerne ligger, hvor de lå, så alt andet i skoven står, hvor det stod.
      camps: [], raids: 'wilds', gen: [['goblin', 1750, 420, 3], ['goblin', 620, 1500, 3], ['goblin', 2350, 900, 4], ['orc', 1900, 1450, 3], ['orc', 1100, 1950, 3], ['orc', 2600, 1800, 4], ['troll', 2550, 350, 1], ['troll', 350, 2050, 1], ['troll', 2250, 2050, 2]],
      stray: { slime: 8, bat: 6 } },
    // Vildskoven: de samme ni lejre i samme rækkefølge, som de havde i startskoven, så venskaber og fjendskaber følger med.
    wilds: { name: 'Vildskoven', wild: true, w: 2880, h: 2240, gates: [{ x: 180, y: 1130, to: 'forest' }],
      ponds: [[1000, 1130, 170, 105], [1750, 1500, 190, 110], [620, 560, 130, 85], [2380, 640, 160, 100], [2620, 1500, 110, 150], [1350, 420, 130, 80], [900, 1890, 150, 80]],
      paths: [[[180, 1142], [480, 1100], [760, 1180], [1100, 1330], [1420, 1200], [1950, 1050], [2300, 1000]], [[480, 1100], [420, 800], [480, 330]], [[1420, 1200], [1500, 850], [1780, 420], [2200, 330], [2560, 340]], [[760, 1180], [640, 1500], [600, 1760], [1250, 1980], [2250, 2030]], [[1950, 1050], [2150, 1400], [2560, 1800]]],
      camps: [['goblin', 480, 330, 3], ['goblin', 640, 1560, 3], ['goblin', 1950, 1040, 4], ['orc', 1500, 850, 3], ['orc', 1250, 1970, 3], ['orc', 2560, 1800, 4], ['troll', 2560, 340, 1], ['troll', 330, 2050, 1], ['troll', 2250, 2050, 2]],
      stray: { slime: 8, bat: 8 } },
    grotto: { name: 'Isgrotten', deep: true, ponds: [[330, 690, 74, 44]], gates: [{ x: 720, y: 190, to: 'frost' }],
      camps: [['orc', 1130, 760, 3]], stray: { ghost: 4, bat: 2 },
      paths: [[[720, 200], [700, 480], [360, 660]], [[700, 480], [1130, 760]], [[1130, 760], [800, 950], [420, 940]], [[700, 480], [1120, 360]]],
      rooms: [[720, 210, 150, 90], [700, 500, 190, 120], [340, 690, 190, 130], [1130, 760, 200, 140], [1130, 340, 180, 115], [560, 950, 250, 100]] },
    cave: {
      name: 'Krystalhulen', deep: true, ponds: [[1120, 690, 80, 44]], gates: [{ x: 720, y: 930, to: 'forest' }],
      camps: [['goblin', 270, 620, 3]], stray: { bat: 4, slime: 2 },
      paths: [[[720, 940], [640, 700], [300, 620]], [[640, 700], [980, 760]], [[640, 700], [620, 360], [1080, 300]]],
      rooms: [[720, 960, 150, 90], [640, 700, 190, 120], [300, 620, 160, 115], [1090, 700, 210, 145], [610, 350, 170, 110], [1090, 300, 185, 125]],
      golem: { x: 1100, y: 290 },
    },
    frost: { name: 'Frostsletten', ponds: [[930, 330, 155, 92], [400, 850, 175, 90]], gates: [{ x: 150, y: 560, to: 'forest' }, { x: 1990, y: 1180, to: 'grotto' }], w: 2160, h: 1680,
      morePonds: [[1800, 880, 150, 90], [900, 1400, 200, 100]], morePaths: [[[1280, 900], [1500, 1100], [1800, 1340]], [[1100, 700], [1500, 560], [1750, 500]]],
      camps: [['orc', 1750, 500, 3], ['troll', 1800, 1350, 1]], stray: { ghost: 6 },
      paths: [[[150, 572], [450, 520], [760, 600], [1100, 700], [1280, 900]], [[760, 600], [700, 300], [500, 180]]] },
  };
  const full = a => ({ w: W, h: H, camps: [], ...a, ponds: [...a.ponds, ...(a.morePonds || [])], paths: [...a.paths, ...(a.morePaths || [])] });
  const FULL = Object.fromEntries(Object.entries(AREAS).map(([k, a]) => [k, full(a)]));
  const camp = ([kind, x, y, n = 0]) => ({ kind, x, y, n, r: kind === 'troll' ? 62 : 54 });
  // gen: de lejre, verdenen blev lavet med. first: de lejre, der bor her fra begyndelsen. Nye lejre kommer efter dem.
  for (const a of Object.values(FULL)) { a.first = a.camps.map(camp); a.gen = a.gen ? a.gen.map(camp) : a.first; a.camps = a.first; }
  const settleSites = sites => { for (const [id, a] of Object.entries(FULL)) a.camps = [...a.first, ...(sites?.[id] || []).map(c => ({ ...camp([c.kind, c.x, c.y]), made: true }))]; };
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
    // Store forekomster: de kan mines længe. hits slag giver n stumper, og der er holds i alt. De kommer ikke igen.
    geode: { gives: 'crystal', hits: 8, n: 2, holds: 60, hw: 19, hh: 7, base: 43, glow: 'glowBlue' }, geodeRose: { gives: 'crystal', hits: 8, n: 2, holds: 60, hw: 19, hh: 7, base: 43, glow: 'glowPink' },
    boulder: { gives: 'stone', hits: 5, n: 3, holds: 150, hw: 20, hh: 8, base: 36 }, snowboulder: { gives: 'stone', hits: 5, n: 3, holds: 150, hw: 20, hh: 8, base: 36 },
    // Det, kolonierne bygger.
    hut: { hw: 21, hh: 8, base: 44 }, cottage: { hw: 21, hh: 8, base: 46 }, palisade: { hw: 11, hh: 6, base: 29, wall: true }, stonewall: { hw: 11, hh: 6, base: 27, wall: true }, tower: { hw: 14, hh: 7, base: 64, wall: true, tower: true }, stonetower: { hw: 15, hh: 8, base: 64, wall: true, tower: true },
    banner: { hw: 0, hh: 0, base: 37 },
    oak: { gives: 'wood', hits: 6, n: 4, hw: 6, hh: 4, base: 62 }, blossom: { gives: 'wood', hits: 6, n: 4, hw: 6, hh: 4, base: 62 },
    pine: { gives: 'wood', hits: 6, n: 4, hw: 5, hh: 4, base: 66 },
    rock1: { gives: 'stone', hits: 5, n: 3, hw: 11, hh: 5, base: 20 }, rock2: { gives: 'stone', hits: 5, n: 3, hw: 11, hh: 5, base: 20 },
    crystal: { gives: 'crystal', hits: 4, n: 2, hw: 10, hh: 4, base: 29, glow: 'glowBlue' }, rose: { gives: 'crystal', hits: 4, n: 2, hw: 10, hh: 4, base: 29, glow: 'glowPink' },
    shroomA: { gives: 'shroom', item: 'blue', hits: 1, n: 1, hw: 0, hh: 0, base: 17, glow: 'glowBlue' }, shroomB: { gives: 'shroom', item: 'red', hits: 1, n: 1, hw: 0, hh: 0, base: 17 },
    shroomC: { gives: 'shroom', item: 'edible', hits: 1, n: 1, hw: 0, hh: 0, base: 17 }, shroomD: { gives: 'shroom', item: 'toxic', hits: 1, n: 1, hw: 0, hh: 0, base: 17 },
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
    const list = [], seed = now === 'cave' ? 901 : now === 'grotto' ? 903 : 902;
    let n = 0;
    const rnd = () => hash(n++, 78, seed), g0 = A.gates[0];
    const add = (kind, x, y) => list.push({ kind, x: Math.round(x), y: Math.round(y) });
    if (now === 'frost') {
      for (let x = 14; x < W; x += 31) for (const y of [34, 62, H - 26, H - 4]) add('frostpine', x + (y % 4) * 5 + rnd() * 6, y + rnd() * 5);
      for (let y = 92; y < H - 40; y += 27) for (const x of [12, 40, W - 40, W - 12]) add('frostpine', x + rnd() * 5, y + rnd() * 8);
    } else if (now === 'cave') { add('crystal', 1050, 250); add('rose', 1150, 262); add('crystal', 1180, 330); add('rose', 1030, 345); }
    const some = (kinds, want, gap, solid, ok = () => true) => {
      for (let i = 0, got = 0; i < 4000 && got < want; i++) {
        const x = 70 + rnd() * (W - 140), y = 96 + rnd() * (H - 160), k = kinds[Math.floor(rnd() * kinds.length)];
        if (shore(x, y) < (solid ? 17 : 9) || pathDist(x, y) < (solid ? 24 : 12) || Math.hypot(x - g0.x, y - g0.y) < 70 || !ok(x, y)) continue;
        if (A.golem && Math.hypot(x - A.golem.x, y - A.golem.y) < 90) continue;
        if (list.some(o => Math.hypot(o.x - x, (o.y - y) * 1.3) < (o.kind === kinds[0] ? gap : Math.min(gap, 34)))) continue;
        add(k, x, y); got++;
      }
    };
    if (now === 'grotto') {
      some(['crystal'], 5, 230, true); some(['stalag'], 5, 170, true); some(['shroomA'], 3, 200, false); some(['stalag', 'snowrock'], 34, 38, true);
    } else if (now === 'cave') {
      some(['crystal'], 2, 300, true); some(['rose'], 2, 300, true); some(['shroomA'], 4, 200, false);
      some(['stalag', 'rock1', 'rock2'], 46, 38, true); some(['shroomB'], 6, 90, false);
    } else {
      some(['crystal'], 3, 320, true); some(['shroomA'], 3, 300, false); some(['snowrock'], 48, 50, true);
      some(['frostpine'], 150, 38, true, (x, y) => noise(x, y, 130, 71) > .4); some(['shroomB'], 12, 90, false);
    }
    return list;
  };

  const placeOld = () => {
    if (now === 'wilds') return [];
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
  const placeGen = () => {
    const list = placeAll();
    if (A.deep) return list;
    let n = 0;
    const rnd = () => hash(n++, 91, now === 'wilds' ? 77 : now.length), bushes = []; let kind = now === 'frost' ? 'frostbush' : 'bush';
    const put = (want, gap, at) => { for (let i = 0, got = 0; i < 1500 && got < want; i++) {
      const [x, y] = at().map(Math.round);
      if (x < 70 || y < 96 || x > A.w - 70 || y > A.h - 60 || shore(x, y) < 10 || pathDist(x, y) < 18 || A.camps.some(c => Math.hypot(c.x - x, c.y - y) < 120)) continue;
      if (now === 'forest' && Math.hypot(x - RUNE.x, (y - RUNE.y) * 1.2) < 75) continue;
      if (bushes.some(o => Math.hypot(o.x - x, o.y - y) < gap) || list.some(o => o.kind !== 'tuft' && Math.hypot(o.x - x, (o.y - y) * 1.3) < 24)) continue;
      bushes.push({ kind, x, y }); got++;
    } };
    if (now === 'forest') put(9, 70, () => { const a = rnd() * 6.28, r = 90 + rnd() * 300; return [START.x + Math.cos(a) * r, START.y + Math.sin(a) * r]; });
    put(now !== 'frost' ? 42 : 14, 210, () => [rnd() * A.w, rnd() * A.h]);
    // Lægeurter er sjældne, men et par stykker gror inden for rækkevidde af starten.
    kind = 'herb';
    if (now === 'forest') put(3, 60, () => { const a = rnd() * 6.28, r = 160 + rnd() * 330; return [START.x + Math.cos(a) * r, START.y + Math.sin(a) * r]; });
    put(now !== 'frost' ? 18 : 6, 150, () => [rnd() * A.w, rnd() * A.h]);
    return [...list, ...bushes];
  };
  // Verdenen laves først, som den altid er blevet lavet. Bagefter fjernes det, der ikke skal være der mere, så resten står, hvor det stod.
  const place = () => {
    const all = A; let list;
    A = { ...all, camps: all.gen, gates: all.gates.slice(0, now === 'forest' ? 2 : 1) };
    try { list = placeGen(); } finally { A = all; }
    const rock = o => ['rock1', 'rock2', 'snowrock', 'stalag'].includes(o.kind), solid = o => KINDS[o.kind].hw > 0;
    const alone = (o, gap) => list.every(p => p === o || !solid(p) || Math.hypot(p.x - o.x, (p.y - o.y) * 1.3) > gap);
    if (now === 'forest') list = list.filter(o => !['campfire', 'tent', 'totem'].includes(o.kind));
    if (!A.deep) {
      // Krystaller findes kun i grotter, og oven på jorden ligger der omkring halvt så mange sten.
      list = list.filter(o => o.kind !== 'crystal' && o.kind !== 'rose' && (!rock(o) || hash(o.x, o.y, 55) < .5 || (now === 'forest' && Math.hypot(o.x - START.x, o.y - START.y) < 330)));
    }
    list = list.map(o => {
      if (o.kind === 'crystal' || o.kind === 'rose') return { ...o, kind: o.kind === 'rose' ? 'geodeRose' : 'geode' };
      if (!A.deep && rock(o) && hash(o.x, o.y, 56) < .16 && shore(o.x, o.y) > 30 && pathDist(o.x, o.y) > 40 && alone(o, 50)) return { ...o, kind: now === 'frost' ? 'snowboulder' : 'boulder' };
      return o;
    });
    if (A.deep) {
      // I grotterne er der store stenforekomster. De små sten lige omkring dem viger pladsen.
      const big = [], keep = list.filter(o => !rock(o) && KINDS[o.kind].hw);
      for (const o of list.filter(rock).sort((a, b) => hash(a.x, a.y, 56) - hash(b.x, b.y, 56))) if (big.length < 7 && shore(o.x, o.y) > 24 && pathDist(o.x, o.y) > 36 && [...keep, ...big].every(p => Math.hypot(p.x - o.x, (p.y - o.y) * 1.3) > 52) && big.every(p => Math.hypot(p.x - o.x, p.y - o.y) > 130)) big.push(o);
      list = list.filter(o => big.includes(o) || !rock(o) || big.every(p => Math.hypot(p.x - o.x, (p.y - o.y) * 1.3) > 46)).map(o => big.includes(o) ? { ...o, kind: now === 'grotto' ? 'snowboulder' : 'boulder' } : o);
    }
    // Der er halvt så mange røde svampe som før, og så gror der spisesvampe og giftsvampe, som er kommet til siden.
    list = list.filter(o => o.kind !== 'shroomB' || hash(o.x, o.y, 57) < .5);
    let m = 0; const dice = () => hash(m++, 95, now.length * 7 + now.charCodeAt(0)), fungi = [];
    const sow = (kind, want, gap) => { for (let i = 0, got = 0; i < 2500 && got < want; i++) {
      const x = Math.round(70 + dice() * (A.w - 140)), y = Math.round(96 + dice() * (A.h - 156));
      if (shore(x, y) < 9 || pathDist(x, y) < 13 || (now === 'forest' && Math.hypot(x - START.x, y - START.y) < (kind === 'shroomD' ? 700 : 130)) || A.gen.some(c => Math.hypot(c.x - x, c.y - y) < 80)) continue;
      if (fungi.some(o => Math.hypot(o.x - x, o.y - y) < gap) || list.some(o => o.kind !== 'tuft' && Math.hypot(o.x - x, (o.y - y) * 1.3) < 22)) continue;
      fungi.push({ kind, x, y }); got++;
    } };
    sow('shroomC', { forest: 16, wilds: 18, frost: 6, cave: 3, grotto: 2 }[now], 170); sow('shroomD', { forest: 4, wilds: 9, frost: 3, cave: 4, grotto: 4 }[now], 150);
    list.push(...fungi);
    // Plads til porte og nye lejre, som er kommet til efter, at verdenen blev lavet.
    const made = A.camps.filter(c => c.made), gates = A.gates.slice(now === 'forest' ? 2 : 1);
    list = list.filter(o => !gates.some(g => Math.abs(g.x - o.x) < 46 && o.y > g.y - 34 && o.y < g.y + 60) && !(solid(o) && made.some(c => Math.hypot(c.x - o.x, c.y - o.y) < c.r + 6)));
    for (const c of made) for (const o of campThings(c)) list.push(o);
    return list;
  };
  const campThings = c => [{ kind: 'campfire', x: c.x, y: c.y }, { kind: 'tent', x: c.x - 34, y: c.y - 24 }, ...(c.kind === 'troll' ? [] : [{ kind: 'tent', x: c.x + 32, y: c.y - 28 }]), ...(['orc', 'troll'].includes(c.kind) ? [{ kind: 'totem', x: c.x + (c.kind === 'orc' ? 0 : 34), y: c.y - 40 }] : [])];
  const placeAll = () => {
    const all = A, { w, h, camps } = all, bigger = w > W, W0 = now === 'wilds' ? 0 : 1398, H0 = now === 'wilds' ? 0 : 1092;
    A = { ...AREAS[now], gates: all.gates };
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
      if (c.kind === 'troll' && now !== 'wilds') add(now === 'frost' ? 'crystal' : 'rose', c.x + 40, c.y + 10); // trolden vogter en krystal
    }
    if (!bigger) return list;
    let n = 0;
    const rnd = () => hash(n++, 79, now === 'forest' ? 4321 : now === 'wilds' ? 4323 : 4322), frost = now === 'frost';
    const treeAt = (x, y) => { if (frost) return 'frostpine'; const zone = noise(x, y, 330, 31); return zone > .56 ? 'blossom' : zone < .38 ? 'pine' : rnd() < .12 ? 'blossom' : 'oak'; };
    for (let x = 14; x < w; x += 31) for (const y of [34, 62, h - 26, h - 4]) if (x >= W0 || y > H) add(treeAt(x, y), x + (y % 4) * 5 + rnd() * 6, y + rnd() * 5);
    for (let y = 92; y < h - 40; y += 27) for (const x of [12, 40, w - 40, w - 12]) if (y >= H0 || x > W) add(treeAt(x, y), x + rnd() * 5, y + rnd() * 8);
    const scatter = (tries, gap, isSolid, pick, apart = 0) => {
      for (let i = 0; i < tries; i++) {
        const x = 70 + rnd() * (w - 140), y = 96 + rnd() * (h - 150);
        if (x < W0 && y < H0) continue;
        if (shore(x, y) < (isSolid ? 17 : 8) || pathDist(x, y) < (isSolid ? 28 : 14) || camped(x, y, 14) || !clear(x, y, gap)) continue;
        if (apart && list.some(o => rare(o) && (o.kind === 'shroomA') === (apart < 400) && Math.hypot(o.x - x, o.y - y) < apart)) continue;
        const k = pick(x, y); if (k) add(k, x, y);
      }
    };
    const big = w * h / (W * H);
    if (now !== 'wilds') scatter(500, 60, true, () => frost || rnd() < .5 ? 'crystal' : 'rose', 430);
    scatter(500, 18, false, () => 'shroomA', 390);
    scatter(170 * big, 40, true, () => frost ? 'snowrock' : rnd() < .5 ? 'rock1' : 'rock2');
    scatter((frost ? 420 : 900) * big, 38, true, (x, y) => noise(x, y, 130, frost ? 71 : 61) > .4 && treeAt(x, y));
    scatter(70 * big, 18, false, () => rnd() < .5 && 'shroomB');
    if (!frost) scatter(420 * big, 13, false, () => 'tuft');
    return list;
  };

  // Alle, der bor i området. De har faste navne, så man kan huske, hvem der er slået ihjel.
  // who(i) giver dem, der bor i lejr nummer i lige nu. Uden den er det dem, der boede der fra begyndelsen.
  const residents = who => {
    const out = [];
    A.camps.forEach((c, i) => {
      for (const { j, young } of who ? who(i) : Array.from({ length: c.n }, (_, j) => ({ j }))) {
        const old = j < c.n, a = old ? .6 + j / c.n * 6.28 : j * 2.4, r = old ? 28 : 34 + j % 3 * 7;
        out.push({ id: `${now}:${i}.${j}`, camp: i, kind: c.kind, young, x: c.x + Math.cos(a) * r, y: c.y + 10 + Math.sin(a) * r * .78 });
      }
    });
    if (A.golem) out.push({ id: now + ':golem', kind: 'golem', ...A.golem });
    let n = 0;
    const rnd = () => hash(n++, 83, now === 'wilds' ? 99 : now === 'grotto' ? 98 : now.length), g0 = now === 'forest' ? START : A.gates[0];
    for (const [kind, want] of Object.entries(A.stray)) for (let i = 0, tries = 0; i < want && tries < 900; tries++) {
      const x = 80 + rnd() * (A.w - 160), y = 100 + rnd() * (A.h - 170);
      if (shore(x, y) < 14 || Math.hypot(x - g0.x, y - g0.y) < (now === 'forest' ? 560 : 330) || A.gen.some(c => Math.hypot(c.x - x, c.y - y) < 200) || out.some(o => Math.hypot(o.x - x, o.y - y) < 150)) continue;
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
  PAINT.wilds = colors({ ...GREEN, g0: '#2f7a63', g1: '#388a68', g2: '#46996c', blade: '#64b37a', dark: '#256457', p0: '#a8846a', p1: '#b99679', p2: '#8b6a58', fA: '#c9b6ff', fB: '#ff9a86', fC: '#ffd0e6' });
  PAINT.grotto = colors({ ...GREEN, g0: '#4f6c94', g1: '#5c7ba3', g2: '#6b8cb3', blade: '#9cc0de', dark: '#3f597e', p0: '#7d8cab', p1: '#8d9cba', p2: '#667596', bank: '#3d5478', bankD: '#2c3d5c', sand: '#bcd6ea', w0: '#1d5f86', w1: '#2a80a5', w2: '#4fb0cc', foam: '#e0fbff', fA: '#dff4ff', fB: '#a8fff4', fC: '#9fd4f5' });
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
  return { get W() { return A.w; }, get H() { return A.h; }, START, RUNE, KINDS, place, residents, campThings, settle: settleSites, camp: id => { const [a, i] = id.split(':'); return FULL[a]?.camps[i]; }, areas: FULL, pathDist, paint, water, shore, wet, byGate, AREAS, use(id) { now = id; A = FULL[id]; }, get here() { return A; } };
})();
