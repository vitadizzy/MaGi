// Al grafik i spillet tegnes her i kode, pixel for pixel. Art.build() giver { navn: canvas }.
const Art = (() => {
  const hash = (x, y, s = 0) => {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const make = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  };
  const OUT = '#2a1f3d';

  const PAL = {
    o: OUT, H: '#a274e0', h: '#7147b8', y: '#ffd86b', r: '#b5553c', s: '#ffd9b8', e: '#2a1f3d',
    f: '#b0744a', F: '#74413a', v: '#f3ead9', V: '#b9b3cf',
    p: '#ff9d9d', c: '#38b6a5', C: '#1f8586', b: '#6b4030',
  };
  const hat = [
    '......ooo.......',
    '.....oHhhoo.....',
    '.....oHHhho.....',
    '....oHHhhhho....',
    '....oHHhhhho....',
    '...oyyyyyyyyo...',
    '.ooHHhhhhhhhhoo.',
  ];
  const robe = [
    '..occcccccCCCo..',
    '..ococcccccCoCo.'.slice(0, 13) + 'o..',
    '..ococccccCoCo..',
    '..osoyyyyyyoso..',
    '...occccccCCo...',
    '...occccccCCo...',
    '...occcccCCCo...',
  ];
  robe[1] = robe[2];
  const down = [...hat,
    '..oorrrrrrrroo..',
    '...orssssssro...',
    '...ossessesso...',
    '...ossessesso...',
    '...opsssssspo...',
    '....osssssso....',
    '...occyyyycCo...', ...robe];
  const up = [...hat,
    '..oorrrrrrrroo..',
    '...orrrrrrrro...',
    '...orrrrrrrro...',
    '...orrrrrrrro...',
    '...orrrrrrrro...',
    '....orrrrrro....',
    '...occyyyycCo...', ...robe];
  const side = [...hat,
    '..oorrrrrrssoo..',
    '...orrrrsssso...',
    '...orrrsssseo...'.replace('sssse', 'ssses'),
    '...orrrssseso...',
    '...orrsssspso...',
    '....orssssso....',
    '....occyyyyo....',
    '....occcccCo....',
    '....occoccCo....',
    '....occoccCo....',
    '....oyosoyyo....',
    '....occcccCo....',
    '....occcccCo....',
    '....occcccCo....'];
  const legsFront = [
    ['....obboobbo....', '....obboobbo....', '....oooooooo....'],
    ['....obboobbo....', '....ooooobbo....', '........oooo....'],
    ['....obboobbo....', '....obbooooo....', '....oooo........'],
  ];
  const legsSide = [
    ['.....obbbbo.....', '.....obbbbo.....', '.....oooooo.....'],
    ['....obbobbbo....', '...obbo.obbo....', '...ooo...ooo....'],
    ['.....obbbbo.....', '......obbo......', '......oooo......'],
  ];
  const sprite = rows => {
    const c = make(16, 26), g = c.getContext('2d');
    g.fillStyle = 'rgba(20,30,50,.3)';
    g.fillRect(4, 22, 8, 4); g.fillRect(2, 23, 12, 2);
    rows.forEach((row, y) => {
      if (row.length !== 16) throw Error('Forkert bredde: ' + row);
      [...row].forEach((k, x) => { if (PAL[k]) { g.fillStyle = PAL[k]; g.fillRect(x, y + 1, 1, 1); } });
    });
    return c;
  };

  const shadow = (g, cx, cy, rx, ry) => {
    g.fillStyle = 'rgba(16,30,48,.32)';
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(1 - (y / (ry + .5)) ** 2));
      g.fillRect(cx - w, cy + y, w * 2, 1);
    }
  };
  // Runde klumper med lys fra øverst til venstre: bruges til løv og sten.
  const blobs = (g, W, H, list, tones, rough, seed) => {
    const at = (x, y) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const [cx, cy, rx, ry = rx] = list[i];
        const nx = (x - cx) / rx, ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1 - hash(x >> 1, y >> 1, seed) * .16) return [nx, ny, i];
      }
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      if (!p) continue;
      const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      const lit = .5 - p[0] * .28 - p[1] * .42 + (hash(x >> 1, y, seed + 5) - .5) * rough - (y / H) * .12;
      const t = Math.max(0, Math.min(tones.length - 1, Math.floor(lit * tones.length)));
      g.fillStyle = edge ? OUT : tones[t];
      g.fillRect(x, y, 1, 1);
    }
  };
  const trunk = (g, x, y, w, h) => {
    g.fillStyle = OUT; g.fillRect(x - 1, y, w + 2, h); g.fillRect(x - 3, y + h - 3, w + 6, 3);
    g.fillStyle = '#7d4a3a'; g.fillRect(x, y, w, h - 1); g.fillRect(x - 2, y + h - 2, w + 4, 1);
    g.fillStyle = '#a86a4b'; g.fillRect(x, y, Math.ceil(w / 3), h - 2);
    g.fillStyle = '#5a3335'; g.fillRect(x + w - 2, y, 2, h - 1);
  };
  const leafTree = (tones, seed, bits) => {
    const c = make(56, 68), g = c.getContext('2d', { willReadFrequently: true });
    shadow(g, 28, 62, 19, 5);
    trunk(g, 24, 42, 8, 22);
    blobs(g, 56, 56, [[14, 34, 13, 12], [42, 34, 13, 12], [28, 40, 15, 11], [17, 21, 13], [39, 21, 13], [28, 14, 14], [27, 27, 14, 13]], tones, .42, seed);
    for (let i = 0; i < 16; i++) {
      const x = 8 + Math.floor(hash(i, 1, seed) * 40), y = 8 + Math.floor(hash(i, 2, seed) * 36);
      g.fillStyle = bits; if (g.getImageData(x, y, 1, 1).data[3] > 250) g.fillRect(x, y, 2, 1 + (i & 1));
    }
    return c;
  };
  const pine = (T = ['#144a52', '#1c6660', '#2b8a72', '#55b583'], snow) => {
    const c = make(44, 72), g = c.getContext('2d');
    shadow(g, 22, 66, 15, 4);
    trunk(g, 19, 54, 6, 14);
    for (const [top, bot, half] of [[30, 58, 19], [16, 43, 15], [2, 28, 11]])
      for (let y = top; y < bot; y++) {
        const f = (y - top) / (bot - top), w = Math.round(half * f + ((y % 5) < 2 ? 0 : -1) + 1);
        for (let x = -w; x <= w; x++) {
          const edge = Math.abs(x) >= w || y === bot - 1 || (y === top);
          const lit = .62 - x / half * .33 - f * .4 + (hash(x, y >> 1, 3) - .5) * .4;
          g.fillStyle = edge ? OUT : snow && f > .12 && f < .34 + hash(x >> 1, top, 4) * .28 ? (x > w * .3 ? '#bcd0e6' : '#f4fbff') : T[Math.max(0, Math.min(3, Math.floor(lit * 4)))];
          g.fillRect(22 + x, y, 1, 1);
        }
      }
    return c;
  };
  const snowrock = () => {
    const c = rock(6), g = c.getContext('2d');
    for (let x = 3; x < 27; x++) for (let y = 1; y < 20; y++) {
      const a = g.getImageData(x, y, 1, 1).data, b = g.getImageData(x, y - 1, 1, 1).data;
      if (a[3] > 250 && b[3] < 250) { g.fillStyle = '#f4fbff'; g.fillRect(x, y + 1, 1, 3 + (hash(x >> 1, 3, 5) * 3 | 0)); break; }
    }
    return c;
  };
  const stalag = () => {
    const c = make(24, 38), g = c.getContext('2d'), T = ['#3e3a6a', '#5c5890', '#8683b8'];
    shadow(g, 12, 32, 10, 3);
    const spike = (cx, base, half, h) => { for (let i = 0; i < h; i++) { const w = Math.max(0, Math.round(half * (1 - i / h) ** .7)); for (let x = -w; x <= w; x++) { g.fillStyle = Math.abs(x) === w || !i ? OUT : hash(x, i >> 2, 7) > .85 ? T[0] : x < -w * .2 ? T[2] : x < w * .4 ? T[1] : T[0]; g.fillRect(cx + x, base - i, 1, 1); } } };
    spike(6, 31, 4, 15); spike(18, 32, 4, 12); spike(12, 33, 6, 30);
    return c;
  };
  const gate = light => {
    const c = make(48, 52), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 24, 47, 22, 4);
    for (let y = 10; y < 48; y++) for (let x = 10; x < 38; x++) if (y > 18 || Math.hypot(x - 24, y - 20) < 14) { const w = Math.sin((x - 24) * .5 + y * .35) + Math.sin(y * .5 - x * .2); px(light[w > .8 ? 2 : w > -.4 ? 1 : 0], x, y, 1, 1); }
    const block = (x, y, w, h) => { px(OUT, x, y, w, h); px('#8d93b0', x + 1, y + 1, w - 2, h - 2); px('#b9c0d2', x + 1, y + 1, w - 2, 1); px('#666b8f', x + w - 3, y + 2, 2, h - 3); };
    for (const x of [3, 35]) { for (let y = 16; y < 44; y += 7) block(x, y, 10, 8); block(x - 2, 42, 14, 7); }
    for (const [x, y] of [[4, 9], [11, 3], [19, 0], [27, 3], [34, 9]]) block(x, y, 10, 9);
    px(light[2], 23, 3, 3, 3); px('#6fc29a', 4, 30, 3, 5); px('#6fc29a', 38, 18, 4, 3);
    return c;
  };
  const stump = () => {
    const c = make(24, 18), g = c.getContext('2d');
    shadow(g, 12, 13, 10, 3); trunk(g, 7, 5, 10, 10);
    g.fillStyle = OUT; g.fillRect(6, 3, 12, 5);
    g.fillStyle = '#e8b57c'; g.fillRect(7, 4, 10, 3);
    g.fillStyle = '#b97c52'; g.fillRect(10, 5, 4, 1);
    return c;
  };
  const rock = seed => {
    const c = make(30, 26), g = c.getContext('2d');
    shadow(g, 15, 21, 13, 3);
    blobs(g, 30, 24, [[21, 16, 7, 6], [13, 12, 11, 10]], ['#57567c', '#7a7c9e', '#a3a9c2', '#d3dae2'], .16, seed);
    g.fillStyle = '#57567c'; g.fillRect(14, 8, 1, 4); g.fillRect(15, 11, 1, 3); g.fillRect(9, 15, 3, 1);
    g.fillStyle = '#6fc29a'; g.fillRect(6, 17, 4, 2); g.fillRect(8, 16, 3, 1);
    return c;
  };
  const shard = (g, cx, base, half, h, lean, T) => {
    for (let i = 0; i < h; i++) {
      const f = i / h, w = f > .68 ? Math.max(0, Math.round(half * (1 - f) / .32)) : f < .12 ? half - 1 : half;
      const x0 = cx + Math.round(lean * f);
      for (let x = -w; x <= w; x++) {
        g.fillStyle = Math.abs(x) === w || i === 0 ? OUT : x < -w * .25 ? T[2] : x < w * .4 ? T[1] : T[0];
        g.fillRect(x0 + x, base - i, 1, 1);
      }
    }
    g.fillStyle = '#ffffff'; g.fillRect(cx - half + 2 + Math.round(lean * .4), base - Math.round(h * .6), 1, 3);
  };
  const crystal = T => {
    const c = make(30, 34), g = c.getContext('2d');
    shadow(g, 15, 29, 12, 3);
    shard(g, 8, 29, 3, 14, -4, T); shard(g, 22, 29, 3, 16, 4, T); shard(g, 15, 30, 5, 27, 0, T);
    return c;
  };
  const mushroom = (T, dot) => {
    const c = make(18, 20), g = c.getContext('2d');
    shadow(g, 9, 17, 6, 2);
    g.fillStyle = OUT; g.fillRect(6, 9, 6, 9);
    g.fillStyle = '#f6ecd9'; g.fillRect(7, 9, 4, 8); g.fillStyle = '#c9b6c4'; g.fillRect(10, 9, 1, 8);
    blobs(g, 18, 12, [[9, 7, 8, 6]], T, .05, 4);
    g.fillStyle = dot; g.fillRect(5, 5, 2, 2); g.fillRect(10, 3, 2, 2); g.fillRect(12, 7, 2, 1);
    return c;
  };
  const glow = (r, rgb) => {
    const c = make(r * 2, r * 2), g = c.getContext('2d'), G = g.createRadialGradient(r, r, 0, r, r, r);
    G.addColorStop(0, `rgba(${rgb},.55)`); G.addColorStop(.5, `rgba(${rgb},.16)`); G.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = G; g.fillRect(0, 0, r * 2, r * 2);
    return c;
  };
  const fromRows = (rows, pal) => {
    const c = make(rows[0].length, rows.length), g = c.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((k, x) => { if (pal[k]) { g.fillStyle = pal[k]; g.fillRect(x, y, 1, 1); } }));
    return c;
  };
  const FRIED = ['............', '............', '...oo..oo...', '..oppoopro..', '.oprrloprro.', '.orllrorllo.', 'okkkkkkkkkko', 'oKkkkkkkkkko', '.oKKkkkkkoww', '..oKKKKKo.ow', '...ooooo....', '............'];
  const flask = (a, b) => fromRows(['....oooo....', '....owwo....', '.....oo.....', '....ogGo....', '....ogGo....', '...oglGGo...', '..oglbaaGo..', '.ogbbaaaaGo.', '.oglaaaabGo.', '.ogaaaaaaGo.', '..ogaaaaGo..', '...oooooo...'], { o: OUT, w: '#c98a5c', g: '#e8f4f8', G: '#9fb8c8', l: '#ffffff', a, b });
  const CAP = ['............', '...oooooo...', '..oprrrrro..', '.opwwrrwwro.', '.orwwrrwwRo.', 'orrrrwwrrRRo', 'orrrrwwrRRRo', '.oooooooooo.', '....ollso...', '....ollso...', '....ollso...', '.....ooo....'];
  const icons = {
    item_edible: fromRows(CAP, { o: OUT, p: '#dba56c', r: '#b97c48', R: '#8a5a34', w: '#e8c08c', l: '#f6ecd9', s: '#c9b6a4' }), item_toxic: fromRows(CAP, { o: OUT, p: '#a98ad8', r: '#7d4fb0', R: '#4d2a7a', w: '#c9f04f', l: '#e4e8d0', s: '#a9b894' }),
    item_fried: fromRows(FRIED, { o: OUT, p: '#dba56c', r: '#a8683a', l: '#f6ecd9', k: '#57496c', K: '#857aa0', w: '#a0603f' }),
    item_manabrew: flask('#48b8f0', '#b8f0ff'), item_lifebrew: flask('#e8483c', '#ffb0a0'), item_elixir: flask('#9be03c', '#eaffa0'),
    item_blue: fromRows(CAP, { o: OUT, p: '#a8f4f4', r: '#2fa5cf', R: '#1f6fa8', w: '#eaffff', l: '#f6ecd9', s: '#c9b6c4' }),
    item_red: fromRows(CAP, { o: OUT, p: '#ff9a86', r: '#dc5a6c', R: '#a33a5e', w: '#fff3d8', l: '#f6ecd9', s: '#c9b6c4' }),
    item_wood: fromRows(['............', '.......ooo..', '.....oolllo.', '...oollbbblo', '.oollbbbbdo.', 'oeelbbbddo..', 'eEEebbddo...', 'eEEebdoo....', 'oeeodo......', '.oooo.......', '............', '............'],
      { o: OUT, l: '#c98a5c', b: '#a0603f', d: '#74413a', e: '#e8b57c', E: '#b97c52' }),
    item_stone: fromRows(['............', '....oooo....', '..oolllmo...', '.olllmmmmo..', '.ollmmmmmdo.', 'ollmmmmmddo.', 'olmmmmmdddo.', 'ommmmmddddo.', '.oddddddoo..', '..oooooo....', '............', '............'],
      { o: OUT, l: '#d3dae2', m: '#a3a9c2', d: '#6f7196' }),
    item_crystal: fromRows(['.....oo.....', '....owmo....', '...owlmdo...', '..owllmmdo..', '..olllmmdo..', '..olllmmdo..', '..olllmmdo..', '..olllmddo..', '...ollmdo...', '....olmo....', '.....oo.....', '............'],
      { o: OUT, w: '#ffffff', l: '#a8fff4', m: '#48d8e8', d: '#2b93c9' }),
  };
  const wand = fromRows(['..y..', '.ywy.', 'ywwwy', '.ywy.', '..y..', '..t..', '..t..', '..t..', '..T..', '..T..', '..T..', '..T..'],
    { y: '#ffd86b', w: '#ffffff', t: '#a0603f', T: '#74413a' });
  const TOOL = { o: OUT, s: '#d3dae2', S: '#a3a9c2', D: '#6f7196', w: '#c98a5c', W: '#a0603f', r: '#e0559b' };
  const axe = fromRows(['...oooo....', '.oossSwo...', 'ossSSSwWo..', 'osSSSSwWo..', 'osSSDDwWo..', '.oDDoowWo..', '..oo.owWo..', '.....owWo..', '.....owWo..', '.....orro..', '.....owWo..', '.....owWo..', '.....owWo..', '......oo...'], TOOL);
  const sledge = fromRows(['.ooooooooo.', 'ossssssssDo', 'osSSSSSSSDo', 'osSSSSSSSDo', 'oDDDDDDDDDo', '.oooowWooo.', '....owWo...', '....owWo...', '....owWo...', '....orro...', '....owWo...', '....owWo...', '....owWo...', '.....oo....'], TOOL);
  const house = fromRows(['.....oo.....', '....orRo....', '...orrRRo...', '..orrrRRRo..', '.orrrrRRRRo.', 'oooooooooooo', '.owwwwwwWWo.', '.owooowyyWo.', '.owoDowyyWo.', '.owoDowwwWo.', '.owoDowwwWo.', '.oooooooooo.'], { ...TOOL, r: '#e0559b', R: '#a34f86', y: '#ffd86b', D: '#74413a' });
  const DARK = { o: '#1a1030', v: '#6a3fa0', V: '#4a2a78', l: '#9a6ad0', e: '#ff9ad8', w: '#ffffff', m: '#2c1848' };
  const foes = {
    slime0: fromRows(['................', '................', '.....oooooo.....', '...oollvvvvoo...', '..ollvvvvvvvVo..', '..olvvvvvvvvVo..', '.olvveevveevvVo.', '.ovvvewvvewvvVo.', '.ovvvvvvvvvvvVo.', '.ovvvvmmmmvvVVo.', '.oVvvvvvvvvVVVo.', '..ooooooooooooo.'], DARK),
    slime1: fromRows(['.....oooooo.....', '....ollvvvVo....', '...ollvvvvvVo...', '...olvvvvvvVo...', '..olveevveevVo..', '..ovvewvvewvVo..', '..ovvvvvvvvvVo..', '..ovvvmmmmvvVo..', '..ovvvvvvvvVVo..', '..oVvvvvvvVVVo..', '...oVVvvVVVVo...', '....oooooooo....'], DARK),
    bat0: fromRows(['oo............oo', 'oVoo...oo...ooVo', 'oVVVo.ovvo.oVVVo', '.oVVVovvvvoVVVo.', '.oVVoeevveeoVVo.', '..oooewvvewooo..', '....ovvvvvvo....', '.....ovwwvo.....', '......oooo......', '................'], DARK),
    bat1: fromRows(['................', '.......oo.......', '......ovvo......', '....oovvvvoo....', '..ooVeevveeVoo..', '.oVVVewvvewVVVo.', 'oVVVovvvvvvoVVVo', 'oVoo.ovwwvo.ooVo', 'oo....oooo....oo', '................'], DARK),
  };
  const ICE = { o: '#23406e', a: '#dff4ff', b: '#a9dcf7', c: '#6fb4e0', e: '#1c2f5c', w: '#ffffff' };
  const ghostRows = tail => ['.....oooooo.....', '....oaaaabbo....', '...oawwaabbbo...', '..oawwaaabbbco..', '..oaaaaaabbbco..', '..oaeeaaeebbco..', '..oaeeaaeebbco..', '..oaaaaaabbbco..', '..oaaaeeabbbco..', '..oaaaaaabbbco..', '..oaaaaabbbcco..', ...tail];
  const golem = step => {
    const c = make(40, 42), g = c.getContext('2d');
    shadow(g, 20, 38, 16, 3);
    const T = ['#3e3a6a', '#5c5890', '#8683b8', '#b3b0da'];
    const part = (list, seed) => { const p = make(40, 42); blobs(p.getContext('2d'), 40, 42, list, T, .2, seed); g.drawImage(p, 0, 0); };
    part([[13, 34 - step * 2, 5, 5]], 1); part([[27, 32 + step * 2, 5, 5]], 2);
    part([[6, 23 + step, 5, 8]], 3); part([[34, 24 - step, 5, 8]], 4);
    part([[20, 20, 13, 12]], 5); part([[20, 9, 8, 7]], 6);
    g.fillStyle = '#48d8e8'; g.fillRect(15, 8, 3, 2); g.fillRect(22, 8, 3, 2); g.fillRect(18, 18, 4, 5); g.fillStyle = '#eaffff'; g.fillRect(16, 8, 1, 1); g.fillRect(23, 8, 1, 1); g.fillRect(19, 19, 1, 3);
    return c;
  };
  // Hjorten ses fra siden: krop og hals af klumper, ben og gevir i enkelte pixels.
  const deer = (step, T, horn) => {
    const c = make(30, 30), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 14, 27, 10, 2);
    for (const [x, d] of step ? [[5, 1], [9, -1], [15, 1], [19, -1]] : [[6, 0], [9, 0], [16, 0], [19, 0]]) { px(OUT, x + d - 1, 19, 4, 9); px(T[1], x + d, 19, 2, 8); }
    blobs(g, 30, 30, [[12, 17, 9, 5], [20, 13, 3, 6], [23, 9, 4, 3]], T, .1, 5);
    px(OUT, 27, 9, 2, 2); px(OUT, 24, 8, 1, 1); px(T[3], 2, 14, 2, 3); px(T[3], 9, 14, 1, 1); px(T[3], 13, 15, 1, 1); px(T[3], 7, 17, 1, 1);
    for (const x of [19, 24]) { px(horn, x, 2, 1, 5); px(horn, x - 2, 1, 1, 3); px(horn, x - 1, 3, 1, 1); px(horn, x + 1, 1, 1, 3); }
    return c;
  };
  const bush = (T, berries, dot) => {
    const c = make(26, 21), g = c.getContext('2d');
    shadow(g, 13, 17, 10, 3); blobs(g, 26, 20, [[7, 12, 6, 5], [19, 12, 6, 5], [13, 9, 8, 7]], T, .35, 12);
    if (berries) for (const [x, y] of [[6, 10], [11, 5], [16, 8], [20, 11], [10, 12], [15, 14], [5, 14]]) { g.fillStyle = OUT; g.fillRect(x - 1, y - 1, 4, 4); g.fillStyle = dot; g.fillRect(x, y, 2, 2); g.fillStyle = '#ffffff'; g.fillRect(x, y, 1, 1); }
    return c;
  };
  const chest = () => {
    const c = make(16, 18), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    px(OUT, 0, 2, 16, 16); px(OUT, 1, 1, 14, 1); px('#c98a5c', 1, 3, 14, 5); px('#e8b57c', 1, 2, 14, 2); px('#a0603f', 1, 9, 14, 8); px('#74413a', 1, 15, 14, 2); px(OUT, 1, 8, 14, 1);
    for (const x of [2, 12]) { px('#a3a9c2', x, 2, 2, 15); px('#6f7196', x, 8, 2, 1); }
    px(OUT, 6, 7, 4, 5); px('#ffd86b', 7, 8, 2, 3); px(OUT, 7, 9, 1, 1);
    return c;
  };
  const herb = () => {
    const c = make(16, 15), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 8, 13, 6, 1.5);
    for (const [x, y] of [[8, 5], [4, 7], [12, 7]]) { px('#2a8566', x, y, 1, 13 - y); px('#45aa6d', x - 2, y + 4, 2, 1); px('#86d07a', x + 1, y + 3, 2, 1); }
    for (const [x, y] of [[8, 3], [4, 6], [12, 6]]) { px(OUT, x - 2, y - 1, 5, 3); px(OUT, x - 1, y - 2, 3, 5); px('#ffffff', x - 1, y, 3, 1); px('#ffffff', x, y - 1, 1, 3); px('#ffd86b', x, y, 1, 1); }
    return c;
  };
  const bed = () => {
    const c = make(16, 28), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    px(OUT, 0, 0, 16, 28); px('#8a4f3a', 1, 1, 14, 5); px('#c98a5c', 1, 1, 14, 1); px('#f3ead9', 2, 6, 12, 5); px('#cfc3d6', 2, 10, 12, 1); px('#7147b8', 1, 12, 14, 11); px('#a274e0', 1, 11, 14, 2);
    for (const [x, y] of [[4, 15], [10, 17], [5, 20], [12, 21]]) px('#ffd86b', x, y, 1, 1);
    px('#5a3691', 1, 21, 14, 2); px('#a0603f', 1, 23, 14, 3); px('#74413a', 1, 26, 14, 1);
    return c;
  };
  const GOB = { o: OUT, g: '#8fc04e', G: '#5f8f3a', e: '#fff0a8', E: '#c8323c', n: '#4a7030', m: '#fff6cf', b: '#a0603f', B: '#74413a', y: '#ffd86b', w: '#c98a5c' };
  const goblinRows = legs => ['................', '.....oooooo.....', 'oo..ogggggGo..oo', 'oGooggggggGGooGo', '.oGggggggggGGGo.', '..ogeEggeEgGoo..', '...ogggnggGo....', '...ogmnnnmGo.oo.', '....ooggGoo.owwo', '...obbbbbBo.owwo',
    '..ogobbbbBogowo.', '..ogobyyBBoGowo.', '...oobbbBBoooo..', '....obbbBBo.....', ...legs];
  // Orker og trolde bygges af runde klumper ligesom golemmen, tegnet i rækkefølge bagfra.
  const brute = (w, h, foot, parts, more) => {
    const c = make(w, h), g = c.getContext('2d');
    shadow(g, w >> 1, foot, Math.round(w * .34), 3);
    parts.forEach(([tones, list], i) => { const p = make(w, h); blobs(p.getContext('2d'), w, h, list, tones, .12, i + 3); g.drawImage(p, 0, 0); });
    more((col, x, y, a, b) => { g.fillStyle = col; g.fillRect(x, y, a, b); });
    return c;
  };
  const orc = s => {
    const SKIN = ['#3f5f3e', '#5a8050', '#7ba364', '#9cc07c'], IRON = ['#3d3550', '#574c69', '#75698c', '#a3a9c2'], HIDE = ['#4f2f33', '#6b4030', '#8a4f3a', '#a86a4b'];
    return brute(32, 34, 30, [[HIDE, [[12, 28 - s * 2, 3, 4]]], [HIDE, [[20, 26 + s * 2, 3, 4]]], [SKIN, [[6, 20 + s, 3, 6]]], [HIDE, [[16, 20, 8, 8]]], [IRON, [[8, 14, 5, 4], [24, 14, 5, 4]]], [SKIN, [[16, 9, 7, 7]]], [SKIN, [[26, 21 - s, 3, 5]]]], px => {
      px(OUT, 10, 6, 12, 2); px('#ffb03c', 12, 8, 2, 2); px('#ffb03c', 18, 8, 2, 2); px(OUT, 11, 12, 10, 1);
      px('#fff6cf', 11, 11, 2, 3); px('#fff6cf', 19, 11, 2, 3); px(OUT, 14, 1, 4, 3); px('#b5553c', 15, 0, 2, 4);
      px('#ffd86b', 11, 22, 10, 1); px('#ffd86b', 15, 21, 2, 3);
      const y = 6 - s; px(OUT, 27, y, 3, 22); px('#a0603f', 28, y + 1, 1, 20); px(OUT, 24, y, 8, 8); px('#a3a9c2', 25, y + 1, 6, 6); px('#d3dae2', 25, y + 1, 1, 6); px('#6f7196', 30, y + 1, 1, 6);
    });
  };
  const troll = s => {
    const SKIN = ['#3d4a66', '#566a86', '#7590a4', '#9db8bf'], FUR = ['#4a3240', '#6b4a4a', '#8a6350', '#a87f60'];
    return brute(52, 54, 50, [[SKIN, [[20, 45 - s * 2, 6, 6]]], [SKIN, [[33, 43 + s * 2, 6, 6]]], [SKIN, [[7, 32 + s, 5, 12], [9, 21, 6, 6]]], [SKIN, [[26, 28, 15, 15]]], [FUR, [[26, 39, 12, 6]]], [SKIN, [[26, 13, 11, 10], [15, 13, 4, 2], [37, 13, 4, 2]]], [SKIN, [[26, 16, 3, 5]]], [SKIN, [[44, 31 - s, 5, 11], [42, 21, 6, 6]]]], px => {
      px(OUT, 17, 8, 18, 2); px('#ffe25a', 19, 10, 3, 3); px('#ffe25a', 30, 10, 3, 3); px(OUT, 20, 11, 1, 2); px(OUT, 31, 11, 1, 2);
      px(OUT, 19, 20, 14, 2); px('#fff6cf', 20, 18, 2, 3); px('#fff6cf', 30, 18, 2, 3);
      for (const [x, h] of [[21, 4], [24, 6], [27, 5], [30, 3]]) { px(OUT, x - 1, 5 - h + 1, 4, h + 1); px('#c06a3f', x, 6 - h + 1, 2, h); }
      px('#4f7a4c', 16, 26, 4, 2); px('#4f7a4c', 31, 33, 3, 2); px('#4f7a4c', 19, 33, 2, 1);
      const y = 18 - s; px(OUT, 43, y, 8, 25); px('#a0603f', 44, y + 1, 6, 23); px('#c98a5c', 44, y + 1, 2, 23); px('#74413a', 48, y + 1, 2, 23);
      for (const [x, d] of [[42, 3], [50, 6], [42, 10], [50, 13]]) px('#d3dae2', x, y + d, 2, 2);
    });
  };
  const tent = () => {
    const c = make(42, 40), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 21, 35, 19, 4);
    for (let y = 5; y < 37; y++) { const w = Math.round((y - 4) * .58) + 1; for (let x = -w; x <= w; x++) px(Math.abs(x) === w || y === 36 ? OUT : (x + 60 + (y >> 2)) % 13 < 2 ? '#6b4030' : x < -w * .25 ? '#c98a5c' : x < w * .35 ? '#a86a4b' : '#8a4f3a', 21 + x, y, 1, 1); }
    for (let y = 18; y < 36; y++) { const w = Math.round((y - 17) * .36); px('#2a1f3d', 21 - w, y, w * 2 + 1, 1); }
    px(OUT, 20, 0, 3, 7); px('#e8b57c', 21, 1, 1, 6); px('#dc5a6c', 23, 1, 6, 3); px('#a33a5e', 23, 3, 4, 1);
    px('#6fc29a', 9, 29, 4, 4); px('#e0559b', 29, 27, 4, 3);
    return c;
  };
  const campfire = k => {
    const c = make(20, 24), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 10, 20, 9, 3);
    px(OUT, 2, 17, 16, 4); px('#8a4f3a', 3, 18, 14, 1); px('#5a3335', 3, 19, 14, 1);
    for (const x of [1, 6, 11, 16]) { px(OUT, x, 19, 4, 4); px('#8d93b0', x + 1, 20, 2, 2); }
    g.drawImage(fire, 4, k ? 6 : 5, 12, k ? 12 : 13);
    return c;
  };
  // Hytter: ler og strå hos væsnerne, bjælker og tegl hos menneskene. Begge med dør og en skorsten eller et kranium.
  const hut = () => {
    const c = make(56, 52), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 28, 46, 25, 4);
    px(OUT, 8, 26, 40, 21); px('#a86a4b', 9, 26, 38, 20); px('#c98a5c', 9, 26, 12, 20); px('#8a4f3a', 39, 26, 8, 20);
    for (let i = 0; i < 26; i++) px(hash(i, 1, 3) > .5 ? '#8a4f3a' : '#d9a878', 10 + Math.floor(hash(i, 2, 3) * 35), 28 + Math.floor(hash(i, 3, 3) * 16), 2, 1);
    for (let y = 3; y < 30; y++) { const w = Math.round(4 + (y - 3) * .88); for (let x = -w; x <= w; x++) px(Math.abs(x) === w || y === 29 || y === 3 ? OUT : (y + (x & 2)) % 7 === 0 ? '#8a6a3a' : x < -w * .3 ? '#f0cf82' : x < w * .4 ? '#d6ab5a' : '#b0843f', 28 + x, y, 1, 1); }
    px(OUT, 22, 31, 12, 16); px('#2a1530', 23, 32, 10, 15); px('#dc5a6c', 23, 32, 3, 11); px('#a33a5e', 26, 32, 1, 9);
    px(OUT, 24, 17, 9, 8); px('#f6ecd9', 25, 18, 7, 5); px(OUT, 26, 19, 2, 2); px(OUT, 30, 19, 1, 2); px('#f6ecd9', 26, 23, 4, 1);
    return c;
  };
  const cottage = () => {
    const c = make(56, 54), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 28, 48, 25, 4);
    px(OUT, 38, 2, 8, 16); px('#8d93b0', 39, 3, 6, 15); px('#b9c0d2', 39, 3, 2, 15);
    px(OUT, 7, 26, 42, 23); for (let y = 27; y < 48; y += 4) { px('#c98a5c', 8, y, 40, 3); px('#e8b57c', 8, y, 40, 1); px('#74413a', 8, y + 3, 40, 1); }
    px(OUT, 7, 26, 2, 23); px(OUT, 47, 26, 2, 23);
    for (let y = 8; y < 30; y++) { const w = Math.round(13 + (y - 8) * .62); for (let x = -w; x <= w; x++) px(Math.abs(x) === w || y === 8 || y === 29 ? OUT : (y - 8) % 5 === 4 ? '#8c3450' : (x + 60 + ((y - 8) / 5 | 0) * 3) % 6 === 0 ? '#a33a5e' : x < -w * .2 ? '#f08a8a' : '#dc5a6c', 28 + x, y, 1, 1); }
    px(OUT, 14, 33, 11, 16); px('#7d4a3a', 15, 34, 9, 14); px('#a86a4b', 15, 34, 3, 14); px('#ffd86b', 21, 41, 2, 2);
    px(OUT, 31, 33, 12, 10); px('#ffe9a0', 32, 34, 10, 8); px('#fff8dc', 32, 34, 4, 3); px(OUT, 36, 34, 2, 8); px(OUT, 32, 37, 10, 1); px('#6fc29a', 31, 43, 12, 2); px('#e0559b', 33, 42, 2, 2); px('#ffd86b', 38, 42, 2, 2);
    return c;
  };
  const banner = () => {
    const c = make(20, 40), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 6, 37, 5, 2); px(OUT, 4, 1, 4, 37); px('#c98a5c', 5, 2, 2, 35); px('#ffd86b', 5, 1, 2, 2);
    px(OUT, 8, 4, 12, 13); px('#7147b8', 8, 5, 11, 11); px('#a274e0', 8, 5, 11, 2); px('#ffd86b', 12, 8, 3, 5); px('#ffd86b', 11, 9, 5, 2); px(OUT, 17, 13, 3, 4); g.clearRect(18, 14, 2, 3);
    return c;
  };
  // De store forekomster: en stenblok, og en klippe med krystaller i.
  const boulder = snow => {
    const c = make(56, 44), g = c.getContext('2d');
    shadow(g, 28, 37, 24, 5);
    blobs(g, 56, 41, [[43, 28, 11, 10], [12, 29, 10, 9], [27, 20, 18, 17]], ['#57567c', '#7a7c9e', '#a3a9c2', '#d3dae2'], .16, 21);
    for (const [x, y, w, h] of [[25, 12, 1, 7], [26, 18, 1, 5], [36, 22, 4, 1], [14, 27, 5, 1], [18, 28, 1, 4], [31, 31, 1, 5]]) { g.fillStyle = '#57567c'; g.fillRect(x, y, w, h); }
    if (!snow) { g.fillStyle = '#6fc29a'; g.fillRect(6, 34, 7, 2); g.fillRect(9, 32, 4, 2); g.fillRect(38, 35, 6, 2); }
    else for (let x = 2; x < 54; x++) for (let y = 1; y < 34; y++) if (g.getImageData(x, y, 1, 1).data[3] > 250) { g.fillStyle = '#f4fbff'; g.fillRect(x, y + 1, 1, 3 + (hash(x >> 1, 3, 5) * 4 | 0)); break; }
    return c;
  };
  const geode = T => {
    const c = make(56, 52), g = c.getContext('2d');
    shadow(g, 28, 44, 23, 5);
    blobs(g, 56, 48, [[43, 38, 10, 7], [12, 38, 10, 7], [28, 37, 17, 9]], ['#3e3a6a', '#5c5890', '#8683b8', '#b3b0da'], .16, 8);
    shard(g, 17, 38, 4, 20, -6, T); shard(g, 39, 38, 4, 22, 6, T); shard(g, 23, 40, 4, 28, -2, T); shard(g, 33, 40, 4, 25, 3, T); shard(g, 28, 43, 5, 36, 0, T); shard(g, 9, 41, 2, 10, -3, T); shard(g, 47, 41, 2, 11, 3, T);
    return c;
  };
  const HUM = { o: OUT, r: '#8a4f3a', R: '#6b3a30', s: '#ffd9b8', p: '#ff9d9d', t: '#4f8fd0', T: '#33659c', b: '#6b4030', y: '#ffd86b', a: '#f3ead9' };
  const humanRows = legs => ['.....oooooo.....', '....orrrrrRo....', '...orrrrrrrRo...', '...orssssssRo...', '...ossossoso....', '...ossossoso....', '...opsssspso....', '....osssso......', '...otttttTo.....', '..ottaatttTo....', '..otoaatToTo....', '..osoaattoso....', '...ooyyyyoo.....', '...ottttTTo.....', ...legs];
  // Murene om en landsby: spidse stammer hos goblinger og orker, sten hos mennesker og trolde.
  const palisade = () => {
    const c = make(26, 34), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 13, 30, 12, 3);
    for (const [x, y] of [[0, 3], [6, 1], [12, 4], [18, 2]]) { px(OUT, x + 3, y, 2, 1); px(OUT, x + 2, y + 1, 4, 1); px(OUT, x + 1, y + 2, 6, 2); px(OUT, x, y + 4, 8, 29 - y); px('#e8b57c', x + 3, y + 1, 2, 2); px('#c98a5c', x + 2, y + 3, 4, 2); px('#a0603f', x + 1, y + 5, 6, 26 - y); px('#c98a5c', x + 1, y + 5, 2, 26 - y); px('#74413a', x + 6, y + 5, 1, 26 - y); px('#8a4f3a', x + 3, y + 12 + x % 5, 2, 2); }
    for (const y of [12, 22]) { px(OUT, 0, y - 1, 26, 4); px('#d9b27c', 0, y, 26, 2); px('#a8804f', 0, y + 1, 26, 1); }
    return c;
  };
  const stonewall = () => {
    const c = make(26, 32), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 13, 28, 12, 3); px(OUT, 0, 5, 26, 25); px(OUT, 1, 0, 8, 6); px(OUT, 14, 0, 8, 6);
    for (const x of [2, 15]) { px('#b9c0d2', x, 1, 6, 5); px('#d3dae2', x, 1, 6, 1); px('#8d93b0', x + 5, 2, 1, 4); }
    for (let r = 0; r < 4; r++) for (let x = r % 2 ? -4 : 0; x < 26; x += 9) { const a = Math.max(1, x), w = Math.min(25, x + 8) - a; if (w > 0) { px(['#8d93b0', '#a3a9c2', '#7f86a3'][Math.floor(hash(x, r, 4) * 3)], a, 6 + r * 6, w, 5); px('#c4cbdc', a, 6 + r * 6, w, 1); } }
    px('#6fc29a', 3, 26, 5, 2); px('#6fc29a', 17, 20, 3, 1);
    return c;
  };
  const tower = stone => {
    const c = make(40, 70), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 20, 64, 16, 4);
    if (stone) { px(OUT, 7, 24, 26, 42); for (let r = 0; r < 7; r++) for (let x = r % 2 ? 4 : 8; x < 32; x += 8) { const a = Math.max(8, x), w = Math.min(32, x + 7) - a; if (w > 0) { px(['#8d93b0', '#a3a9c2', '#7f86a3'][Math.floor(hash(x, r, 9) * 3)], a, 25 + r * 6, w, 5); px('#c4cbdc', a, 25 + r * 6, w, 1); } } px(OUT, 17, 38, 6, 9); px('#1d1a33', 18, 39, 4, 7); }
    else { for (const x of [8, 27]) { px(OUT, x - 1, 24, 6, 42); px('#a0603f', x, 25, 4, 40); px('#c98a5c', x, 25, 1, 40); } for (let i = 0; i < 15; i++) { px('#74413a', 12 + i, 34 + i, 2, 2); px('#8a4f3a', 26 - i, 34 + i, 2, 2); } px(OUT, 9, 50, 22, 4); px('#c98a5c', 10, 51, 20, 2); }
    px(OUT, 3, 17, 34, 10); px(stone ? '#a3a9c2' : '#a86a4b', 4, 18, 32, 8); px(stone ? '#d3dae2' : '#d9a878', 4, 18, 32, 2);
    for (let x = 9; x < 36; x += 6) px(stone ? '#7f86a3' : '#74413a', x, 20, 1, 6);
    for (const x of [6, 31]) { px(OUT, x - 1, 8, 4, 10); px('#a0603f', x, 9, 2, 9); }
    for (let y = 0; y < 11; y++) { const w = Math.round(3 + y * 1.5); for (let x = -w; x <= w; x++) px(Math.abs(x) === w || !y || y === 10 ? OUT : stone ? (x < 0 ? '#f08a8a' : '#c44a5e') : x < 0 ? '#f0cf82' : '#c49748', 20 + x, y, 1, 1); }
    px('#ffd86b', 18, 12, 4, 4); px('#fff6cf', 19, 13, 2, 2);
    return c;
  };
  const totem = () => {
    const c = make(16, 44), g = c.getContext('2d'), px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    shadow(g, 8, 41, 6, 2);
    px(OUT, 5, 12, 6, 30); px('#a0603f', 6, 13, 4, 28); px('#c98a5c', 6, 13, 1, 28); px('#dc5a6c', 6, 20, 4, 2); px('#ffd86b', 6, 28, 4, 2); px('#48d8e8', 6, 35, 4, 1);
    px(OUT, 2, 3, 12, 10); px('#f6ecd9', 3, 4, 10, 8); px('#c9b6c4', 11, 4, 2, 8); px(OUT, 4, 6, 3, 3); px(OUT, 9, 6, 3, 3); px(OUT, 6, 11, 1, 2); px(OUT, 9, 11, 1, 2);
    px(OUT, 0, 0, 3, 6); px('#e8b57c', 1, 1, 1, 4); px(OUT, 13, 0, 3, 6); px('#e8b57c', 14, 1, 1, 4);
    return c;
  };
  const hare = (up, H) => fromRows(up
    ? ['.........oo.oo.', '........oaoao..', '........oaoao..', '.oooooooaaaao..', 'owaaaaaaaaeao..', 'ooaaaaaaaaaapo.', '.oaaabbaaaaoo..', 'oabo...oobaao..', 'oo.......oooo..']
    : ['...............', '.......oo.oo...', '.......oaoao...', '.......oaoao...', '..ooooooaaaao..', '.oaaaaaaaaeao..', 'owaaaaaaaaaapo.', 'ooaabbaaaaaoo..', '.oooooooooo....'], { o: OUT, w: '#ffffff', e: OUT, p: '#ff9d9d', ...H });
  const fly = (open, a, b) => fromRows(open ? ['aa.o.aa', 'abbobba', 'abbobba', '.aboba.', '..a.a..'] : ['...o...', '..aoa..', '..bob..', '..aoa..', '.......'], { o: OUT, a, b });
  const fire = fromRows(['.....oo.....', '....oro.....', '....orro....', '...orrro.o..', '..oorrrooro.', '.oroffrrrro.', '.orrfffrrro.', 'orrffyffrrro', 'orrfyyyffrro', '.orfyyyyfro.', '..offyyffo..', '...oooooo...'], { o: OUT, r: '#e8483c', f: '#ff9a3c', y: '#fff0a8' });
  const shield = fromRows(['.oooooooooo.', 'olllllmmmmmo', 'olwwllmmmmdo', 'olwlllmmmmdo', 'olllllmmmmdo', 'ollllymmmmdo', '.ollyyymmdo.', '.ollyyymmdo.', '..ollymmdo..', '...olmmdo...', '....omdo....', '.....oo.....'], { o: OUT, l: '#a8fff4', w: '#ffffff', m: '#48d8e8', d: '#2b93c9', y: '#ffd86b' });
  const sprout = fromRows(['............', '.ooo....ooo.', 'olgGo..olgGo', 'olggGoolggGo', '.oggGGoggGo.', '..oooGGooo..', '....ogGo....', '....ogGo....', '....ogGo....', '..oooggooo..', '.obbbbbbbBo.', '..oooooooo..'], { o: OUT, l: '#c9f08f', g: '#86d07a', G: '#45aa6d', b: '#a86a4b', B: '#7d4a3a' });
  const flame = fromRows(['..rrrr..', '.rffffr.', 'rffyyffr', 'rfyywyfr', 'rfywwyfr', 'rffyyffr', '.rffffr.', '..rrrr..'], { r: '#e8483c', f: '#ff9a3c', y: '#fff0a8', w: '#ffffff' });
  const pouch = fromRows(['....oooo....', '...oywwyo...', '....oyyo....', '...obbbbo...', '..obBbbbbo..', '.obBbbbbbdo.', '.obbbyybbdo.', '.obbbyybbdo.', '.obbbbbbddo.', '..oddddddo..', '...oooooo...'], { o: OUT, y: '#ffd86b', w: '#fff6cf', b: '#a86a4b', B: '#c98a5c', d: '#7d4a3a' });
  const sun = fromRows(['.....yy.....', '.y...yy...y.', '..y......y..', '....yyyy....', '...ywwyyy...', 'yy.ywyyyy.yy', 'yy.yyyyyy.yy', '...yyyyyy...', '....yyyy....', '..y......y..', '.y...yy...y.', '.....yy.....'], { y: '#ffd86b', w: '#fff6cf' });
  const moon = fromRows(['....wwww....', '..wwww......', '.www........', '.ww......y..', 'www.....yyy.', 'www......y..', 'www.........', 'www.........', '.www......w.', '.wwww....ww.', '..wwwwwwww..', '....wwww....'], { w: '#d8e4ff', y: '#ffd86b' });
  const bubble = () => {
    const c = make(40, 40), g = c.getContext('2d');
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
      const d = Math.hypot(x - 19.5, y - 19.5);
      g.fillStyle = d > 19 ? 'rgba(0,0,0,0)' : d > 17.5 ? '#a8fff4' : d > 16 ? 'rgba(72,216,232,.7)' : 'rgba(110,240,255,.16)';
      g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = '#ffffff'; g.fillRect(9, 10, 2, 4); g.fillRect(11, 8, 3, 2);
    return c;
  };
  const dot = (w, col) => { const c = make(w, w), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, w, w); return c; };
  const arrow = fromRows(['ooooooooo', 'oyyyyyyyo', '.oyyyyyo.', '..oyyyo..', '...oyo...', '....o....'], { o: OUT, y: '#ffd86b' });
  const tuft = fromRows(['..a.....a.', '..a..b..a.', 'a.ab.b.ab.', 'ab.bab.b.a', '.bab.bab.b'], { a: '#7fd69a', b: '#3f9c7c' });

  // Vægge: 16 brede og 34 høje. mask siger, hvor der er naboer: 1 nord, 2 øst, 4 syd, 8 vest.
  const WALL = {
    log: { top: ['#c98a5c', '#b97650'], front: ['#a0603f', '#8a4f3a', '#74413a'] },
    brick: { top: ['#b9c0d2', '#a3a9c2'], front: ['#8d93b0', '#7a7c9e', '#57567c'] },
    door: { top: ['#e8b57c', '#d39a63'], front: ['#a0603f', '#8a4f3a', '#74413a'] },
  };
  const wall = (kind, mask, open) => {
    const c = make(16, 34), g = c.getContext('2d'), { top, front } = WALL[kind];
    const px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(top[kind === 'brick' ? +(hash(x >> 2, y >> 2, 8) > .5) : +(y % 5 === 4 || hash(x >> 2, y, 8) > .85)], x, y, 1, 1);
    if (kind === 'brick') for (let y = 0; y < 17; y++) for (let x = 0; x < 16; x++) {
      const row = y >> 2, seam = y % 4 === 3 || (x + (row & 1) * 4) % 8 === 7;
      px(seam ? front[2] : hash((x + (row & 1) * 4) >> 3, row, 5) > .6 ? front[0] : front[1], x, 16 + y, 1, 1);
    } else if (kind === 'log') for (let y = 0; y < 17; y++) px(front[[0, 0, 1, 1, 2][y % 5]], 0, 16 + y, 16, 1);
    else if (open) { px('#74413a', 0, 16, 2, 17); px('#74413a', 14, 16, 2, 17); px('#a0603f', 2, 17, 2, 15); g.fillStyle = 'rgba(20,16,40,.35)'; g.fillRect(4, 16, 10, 3); }
    else {
      px('#74413a', 0, 16, 16, 17);
      for (let x = 2; x < 14; x++) px(x % 4 === 1 ? '#6b3a5e' : x % 4 === 2 ? '#c06a9f' : '#a34f86', x, 18, 1, 15);
      px('#ffd86b', 11, 25, 2, 2); px('#ffd86b', 2, 20, 4, 1); px('#ffd86b', 2, 29, 4, 1);
    }
    g.globalAlpha = .35; if (!open) px(OUT, 0, 16, 16, 1); g.globalAlpha = 1;
    if (!(mask & 1)) px(OUT, 0, 0, 16, 1);
    if (!(mask & 4) && !open) px(OUT, 0, 33, 16, 1);
    if (!(mask & 2)) px(OUT, 15, 0, 1, 34);
    if (!(mask & 8)) px(OUT, 0, 0, 1, 34);
    return c;
  };
  const floor = kind => {
    const c = make(16, 16), g = c.getContext('2d');
    const px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (kind === 'plank') for (let r = 0; r < 4; r++) {
      px(['#d8a070', '#cc9162', '#dba778', '#c98c5e'][r], 0, r * 4, 16, 4); px('#9c6248', 0, r * 4 + 3, 16, 1);
      px('#9c6248', [5, 12, 2, 9][r], r * 4, 1, 3); px('#e8b98a', [7, 1, 5, 11][r], r * 4 + 1, 3, 1);
    } else {
      px(kind === 'slab' ? '#666b8f' : '#4b4a78', 0, 0, 16, 16);
      if (kind === 'slab') for (const [x, y, w, h, t] of [[0, 0, 7, 7, 0], [8, 0, 7, 4, 1], [8, 5, 7, 5, 0], [0, 8, 7, 7, 1], [8, 11, 7, 4, 1]]) { px(['#a3a9c2', '#959bb8'][t], x, y, w, h); px('#bfc5d6', x, y, w, 1); }
      else {
        px('#7a78ad', 0, 0, 15, 15); px('#8f8dc2', 0, 0, 15, 1);
        for (const [x, y] of [[7, 2], [6, 3], [8, 3], [5, 4], [9, 4], [4, 5], [10, 5], [3, 6], [11, 6], [2, 7], [12, 7], [3, 8], [11, 8], [4, 9], [10, 9], [5, 10], [9, 10], [6, 11], [8, 11], [7, 12], [7, 6], [7, 7], [7, 8], [6, 7], [8, 7]]) px('#ffc4e4', x, y, 1, 1);
      }
    }
    return c;
  };
  const lamp = () => {
    const c = make(16, 34), g = c.getContext('2d');
    shadow(g, 8, 30, 6, 2);
    g.fillStyle = OUT; g.fillRect(3, 27, 10, 5); g.fillRect(5, 18, 6, 10);
    g.fillStyle = '#a3a9c2'; g.fillRect(4, 28, 8, 3); g.fillRect(6, 19, 4, 9);
    g.fillStyle = '#d3dae2'; g.fillRect(6, 19, 1, 9); g.fillStyle = '#ffd86b'; g.fillRect(5, 18, 6, 1); g.fillRect(6, 23, 4, 1);
    shard(g, 8, 16, 4, 15, 0, ['#2b93c9', '#48d8e8', '#a8fff4']);
    return c;
  };
  const cell = (line, fill) => { const c = make(16, 16), g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, 16, 16); g.strokeStyle = line; g.strokeRect(.5, .5, 15, 15); return c; };
  const hammer = fromRows(['..oooooo....', '.osssssSo...', '.osssssSoo..', '.oSSSSSSSSo.', '..oooowoSSo.', '....owwo.oo.', '....owWo....', '....owWo....', '....owWo....', '....owWo....', '....oWWo....', '.....oo.....'], { o: OUT, s: '#d3dae2', S: '#a3a9c2', w: '#c98a5c', W: '#a0603f' });
  const remove = fromRows(['............', '..oo....oo..', '.orro..orro.', '.orrrooRro..', '..orrrrRo...', '...orrRo....', '...orrRo....', '..orrrrRo...', '.orrRooRro..', '.orRo..oRRo.', '..oo....oo..', '............'], { o: OUT, r: '#ff8a86', R: '#dc5a6c' });

  const build = () => {
    const out = {};
    for (let i = 0; i < 3; i++) {
      out['down' + i] = sprite([...down, ...legsFront[i]]);
      out['up' + i] = sprite([...up, ...legsFront[i]]);
      out['side' + i] = sprite([...side, ...legsSide[i]]);
      // Kappen af skind: først brun, så den tykke hvide vinterkappe.
      for (const [n, a, b] of [[1, 'f', 'F'], [2, 'v', 'V']]) for (const [k, body, legs] of [['down', down, legsFront], ['up', up, legsFront], ['side', side, legsSide]]) out[`${k}${i}_${n}`] = sprite([...body, ...legs[i]].map(r => r.replaceAll('c', a).replaceAll('C', b)));
    }
    for (const k of ['log', 'brick', 'door']) for (let m = 0; m < 16; m++) {
      out[k + m] = wall(k, m);
      if (k === 'door') out[k + m + 'open'] = wall(k, m, true);
    }
    return Object.assign(out, {
      plank: floor('plank'), slab: floor('slab'), sigil: floor('sigil'), lamp: lamp(), hammer, remove,
      cellOk: cell('#eafff0', 'rgba(160,255,200,.22)'), cellNo: cell('#ff8a86', 'rgba(255,90,100,.25)'),
      oak: leafTree(['#1d6158', '#2a8566', '#45aa6d', '#86d07a'], 11, '#c9f08f'),
      blossom: leafTree(['#7a3b8c', '#b04fa5', '#e27ab8', '#ffb3cf'], 23, '#fff0d8'),
      pine: pine(), stump: stump(), rock1: rock(2), rock2: rock(9),
      crystal: crystal(['#2b93c9', '#48d8e8', '#a8fff4']), rose: crystal(['#a8449f', '#f074c0', '#ffc4e4']),
      shroomA: mushroom(['#1f6fa8', '#2fa5cf', '#6fe3ea'], '#eaffff'), shroomB: mushroom(['#a33a5e', '#dc5a6c', '#ff9a86'], '#fff3d8'), shroomC: mushroom(['#8a5a34', '#b97c48', '#dba56c'], '#e8c08c'), shroomD: mushroom(['#4d2a7a', '#7d4fb0', '#a98ad8'], '#c9f04f'),
      palisade: palisade(), stonewall: stonewall(), tower: tower(false), stonetower: tower(true),
      glowBlue: glow(40, '110,240,255'), glowPink: glow(40, '255,130,210'), glowGold: glow(12, '255,235,140'),
      ...icons, ...foes,
      ghost0: fromRows(ghostRows(['..obaaabbbbco...', '...obbobbocco...', '....oo.oo.oo....']), ICE), ghost1: fromRows(ghostRows(['...obaaabbbbco..', '...occobbobbo...', '....oo.oo.oo....']), ICE),
      human0: fromRows(humanRows(['...obbo.obbo....', '...obbo.obbo....', '...oooo.oooo....']), HUM), human1: fromRows(humanRows(['....obboobo.....', '....obbobbo.....', '....ooooooo.....']), HUM),
      hut: hut(), cottage: cottage(), banner: banner(), boulder: boulder(), snowboulder: boulder(true), geode: geode(['#2b93c9', '#48d8e8', '#a8fff4']), geodeRose: geode(['#a8449f', '#f074c0', '#ffc4e4']),
      gate_wilds: gate(['#4a2a1f', '#a8562f', '#ffc05a']), gate_grotto: gate(['#1f4f8a', '#4f9ae0', '#d6f2ff']),
      goblin0: fromRows(goblinRows(['...oGo..oGo.....', '...oBBo.oBBo....', '...oooo.oooo....']), GOB), goblin1: fromRows(goblinRows(['....oGooGo......', '....oBBBBo......', '....oooooo......']), GOB),
      orc0: orc(0), orc1: orc(1), troll0: troll(0), troll1: troll(1), tent: tent(), campfire: campfire(0), campfire1: campfire(1), totem: totem(),
      golem0: golem(0), golem1: golem(1), hare0: hare(0, { a: '#c98a5c', b: '#a0603f' }), hare1: hare(1, { a: '#c98a5c', b: '#a0603f' }), snowhare0: hare(0, { a: '#eaf3fb', b: '#bcd0e6' }), snowhare1: hare(1, { a: '#eaf3fb', b: '#bcd0e6' }),
      flyA0: fly(1, '#ffb3cf', '#e0559b'), flyA1: fly(0, '#ffb3cf', '#e0559b'), flyB0: fly(1, '#fff0a8', '#ff9a3c'), flyB1: fly(0, '#fff0a8', '#ff9a3c'), flake: dot(1, '#ffffff'),
      frostpine: pine(['#1d4a66', '#2a6480', '#3d8299', '#6bb0bd'], true), snowrock: snowrock(), stalag: stalag(),
      gate_cave: gate(['#4a2a78', '#7147b8', '#c9a0ff']), gate_frost: gate(['#2b93c9', '#6fd0ff', '#eaffff']), gate_forest: gate(['#1d6158', '#45aa6d', '#c9f08f']),
      deer0: deer(0, ['#6b4030', '#a0603f', '#c98a5c', '#f0d2a8'], '#f0d2a8'), deer1: deer(1, ['#6b4030', '#a0603f', '#c98a5c', '#f0d2a8'], '#f0d2a8'), reindeer0: deer(0, ['#7a6f86', '#a3a0b8', '#cfd3e2', '#ffffff'], '#8a6350'), reindeer1: deer(1, ['#7a6f86', '#a3a0b8', '#cfd3e2', '#ffffff'], '#8a6350'),
      bush: bush(['#1d6158', '#2a8566', '#45aa6d', '#86d07a'], 1, '#e8483c'), bushBare: bush(['#1d6158', '#2a8566', '#45aa6d', '#86d07a']), frostbush: bush(['#3d6a80', '#6b9db0', '#bcd6e6', '#f4fbff'], 1, '#7147b8'), frostbushBare: bush(['#3d6a80', '#6b9db0', '#bcd6e6', '#f4fbff']),
      // Det, man ikke kan se, når man er træt eller fryser: klart i midten, tæt fra 45 pixels og ud.
      veil: (() => { const c = make(1024, 1024), g = c.getContext('2d'), r = g.createRadialGradient(512, 512, 18, 512, 512, 45); r.addColorStop(0, '#ffffff00'); r.addColorStop(.55, '#ffffff80'); r.addColorStop(1, '#ffffff'); g.fillStyle = r; g.fillRect(0, 0, 1024, 1024); return c; })(),
      chest: chest(), herb: herb(),
      item_herb: fromRows(['....ooo.....', '...owwwo....', '..oowywoo...', '..owwwwwo...', '...oowoo.oo.', '.oo.oGo.oGo.', 'ogGooGooGgo.', '.oggGGGggo..', '..ooogGoo...', '....oGo.....', '....oGo.....', '.....o......'], { o: OUT, w: '#ffffff', y: '#ffd86b', g: '#86d07a', G: '#45aa6d' }),
      item_pelt: fromRows(['.oo......oo.', 'offo....offo', 'offfoooofffo', '.offffffffo.', '..offFfffo..', '..offffFfo..', '..offFfffo..', '.offffffffo.', 'offfoooofffo', 'offo.oFo.ofo', '.oo..oFo..o.', '......o.....'], { o: OUT, f: '#c98a5c', F: '#8a4f3a' }),
      need_warm: fromRows(['....o....', '...oro...', '..orro.o.', '..orrooro', '.orryrrro', 'orryyyrro', 'oryywyyro', '.orywyro.', '..ooooo..'], { o: OUT, r: '#ff6a4d', y: '#ffd86b', w: '#ffffff' }),
      ill_cold: fromRows(['....c....', '.c.ccc.c.', '..c.c.c..', '.c.ccc.c.', 'ccccwcccc', '.c.ccc.c.', '..c.c.c..', '.c.ccc.c.', '....c....'], { c: '#8fdcff', w: '#ffffff' }),
      ill_belly: fromRows(['..ogo....', '..ogo....', '..oggooo.', '..oggGggo', '.ogggggGo', 'oggGgggGo', 'ogggggGo.', '.ogGGGo..', '..oooo...'], { o: OUT, g: '#9fd65c', G: '#5d8f3c' }),
      ill_wound: fromRows(['......oo.', '.....owwo', '....orrwo', '...orwrro', '..owrrwo.', '.owwrwo..', 'owwwwo...', 'owwwo....', '.ooo.....'], { o: OUT, w: '#ffd9b8', r: '#e8483c' }),
      bed: bed(), hearth: campfire(0),
      item_berry: fromRows(['............', '......gg....', '....ggGg....', '..oo.G..oo..', '.orro..orro.', 'orwrRoorwrRo', 'orrrRoorrrRo', '.oRRoooooRo.', '..ooorro.o..', '...orwrRo...', '...orrRRo...', '....oooo....'], { o: OUT, r: '#e8483c', R: '#a33a5e', w: '#ffffff', g: '#86d07a', G: '#2a8566' }),
      item_meat: fromRows(['............', '...oooo.....', '..orrrroo...', '.orrpprrro..', '.orpwwprrRo.', '.orpwwprrRo.', '.orrpprrrRo.', '..orrrrrRRo.', '...orrRRRo..', '....ooooowo.', '........owwo', '.........oo.'], { o: OUT, r: '#e2637a', R: '#a33a5e', p: '#ffb3c0', w: '#fff6e8' }),
      item_cooked: fromRows(['............', '...oooo.....', '..orrrroo...', '.orrpprrro..', '.orpwwprrRo.', '.orpwwprrRo.', '.orrpprrrRo.', '..orrrrrRRo.', '...orrRRRo..', '....ooooowo.', '........owwo', '.........oo.'], { o: OUT, r: '#a0603f', R: '#6b4030', p: '#c98a5c', w: '#fff6e8' }),
      need_food: fromRows(['.ooooo...', 'orrrrro..', 'orpprRo..', 'orprrRo..', 'orrrRRo..', '.oRRRooo.', '..ooo.owo', '......owo', '.......o.'], { o: OUT, r: '#c98a5c', R: '#8a4f3a', p: '#f0c99a', w: '#fff6e8' }),
      need_water: fromRows(['....o....', '...obo...', '...obo...', '..obbbo..', '.owbbbbo.', '.owbbbbo.', '.obbbbBo.', '..obBBo..', '...ooo...'], { o: OUT, b: '#54b9d2', B: '#2b7fae', w: '#ffffff' }),
      need_rest: fromRows(['.oooooo..', '.owwwwo..', '.oooowo..', '...owo...', '..owooooo', '.owwwowwo', '.ooooooow', '.....owo.', '.....owwo'], { o: OUT, w: '#d8e4ff' }),
      bow: fromRows(['.oo.....', 'owwo....', '.oowo...', '...owo..', '...sowo.', '...s.owo', '...s.oro', '...s.oro', '...s.owo', '...sowo.', '...owo..', '.oowo...', 'owwo....', '.oo.....'], { o: OUT, w: '#c98a5c', r: '#e0559b', s: '#f3ead9' }),
      dart: fromRows(['r........s.', 'rwwwwwwwwss', 'r........s.'], { r: '#ff8a86', w: '#e8b57c', s: '#eaf6ff' }),
      musicOn: fromRows(['....wwwwwww.','....wwwwwww.','....w.....w.','....w.....w.','....w.....w.','....w.....w.','....w.....w.','..www...www.','.wwww..wwww.','.www...www..','............'], { w: '#f3ffe9' }), musicOff: fromRows(['....wwwwwww.','....wwwwwww.','....w.....w.','....w.....w.','....w..r..r.','....w..rrrr.','....w...rr..','..www...rr..','.wwww..rrrr.','.www...r..r.','............'], { w: '#8fb0a5', r: '#ff8a86' }),
      soundOn: fromRows(['.....ww.....', '....www..w..', '...wwww...w.', 'wwwwwww.w..w', 'wwwwwww..w.w', 'wwwwwww..w.w', 'wwwwwww..w.w', 'wwwwwww.w..w', '...wwww...w.', '....www..w..', '.....ww.....'], { w: '#f3ffe9' }),
      soundOff: fromRows(['.....ww.....', '....www.....', '...wwww.....', 'wwwwwww.r..r', 'wwwwwww.rrrr', 'wwwwwww..rr.', 'wwwwwww..rr.', 'wwwwwww.rrrr', '...wwww.r..r', '....www.....', '.....ww.....'], { w: '#8fb0a5', r: '#ff8a86' }), fire, shield, sprout, smash: fromRows(['.....pp.....', '.p...pp...p.', '..p..ww..p..', '...wwwwww...', '...wyyyyw...', 'pppwyyyywppp', 'pppwyyyywppp', '...wyyyyw...', '...wwwwww...', '..p..ww..p..', '.p...pp...p.', '.....pp.....'], { p: '#e0559b', w: '#ffb3d6', y: '#fff6cf' }), flame, pouch, sun, moon, bubble: bubble(), glowFire: glow(24, '255,150,60'), bitDark: dot(2, '#9a6ad0'), bitFire: dot(2, '#ff9a3c'), bitGreen: dot(2, '#c9f08f'), wand, axe, sledge, house, arrow, arrowNo: fromRows(['ooooooooo', 'oyyyyyyyo', '.oyyyyyo.', '..oyyyo..', '...oyo...', '....o....'], { o: OUT, y: '#8d93b0' }), tuft,
      bitWood: dot(2, '#c98a5c'), bitStone: dot(2, '#d3dae2'), bitCrystal: dot(2, '#a8fff4'), bitLeaf: dot(2, '#ffc4e4'), bitWater: dot(1, '#e4fff8'),
    });
  };
  return { hash, make, build };
})();
