// Hver enhed har sin egen verden, som kun bliver gemt på enheden.
// Før fulgte verdenen med i skyen. Den gamle kopi hentes én gang til den enhed, den hører til, og bliver derefter ikke rørt.
// Skyen bruges kun stadig, hvis browseren slet ikke kan gemme noget selv.
const Save = (() => {
  const KEY = 'magisk-skov', OWN = 'magisk-skov-egen', ME = Math.random().toString(36).slice(2), GAP = 4000;
  let read, apply, note, ref, online = false, dirty = false, busy = false, last = 0, seen = 0, t1, t2, localOk = true;

  const works = () => { try { localStorage.setItem('magisk-skov-prøve', '1'); localStorage.removeItem('magisk-skov-prøve'); return true; } catch { return false; } };
  const mark = v => { try { localStorage.setItem(OWN, v); } catch { /* så spørges der bare igen */ } };
  const marked = () => { try { return localStorage.getItem(OWN); } catch { return null; } };
  const local = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const keep = data => { try { localStorage.setItem(KEY, JSON.stringify(data)); localOk = true; } catch { localOk = false; } };
  const pack = () => ({ ...read(), v: 1, t: seen = Math.max(Date.now(), seen + 1), by: ME });
  const tell = () => note(online || localOk ? '' : 'Spillet kan ikke gemme her');

  const push = async () => {
    clearTimeout(t2); t2 = 0;
    if (!online || busy || !dirty) return;
    busy = true; dirty = false;
    let wait = GAP;
    try { await ref.set(pack()); last = Date.now(); } catch (e) {
      dirty = true; wait = 15000;
      if (['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code)) { online = false; tell(); }
    }
    busy = false;
    if (dirty && online) t2 = setTimeout(push, wait);
  };
  const touch = () => {
    dirty = true;
    t1 ||= setTimeout(() => { t1 = 0; keep(pack()); tell(); }, 300);
    t2 ||= setTimeout(push, Math.max(800, last + GAP - Date.now()));
  };
  const flush = () => { if (dirty) { keep(pack()); push(); } };
  addEventListener('visibilitychange', () => document.hidden && flush());
  addEventListener('pagehide', flush);

  // Den gamle kopi i skyen: { data, take }, eller null, hvis der ikke er en, eller en anden enhed allerede har taget den.
  const oldCopy = async () => {
    const db = await claude.use('db'), id = db && await (await claude.use('user'))?.id();
    if (!id) throw Error('ingen sky');
    const doc = k => db.doc(`data/users/${id}/${k}`), [save, taken] = await Promise.all([doc('save').get(), doc('moved').get()]);
    if (save.metadata.fromCache || taken.metadata.fromCache) throw Error('ukendt');
    return save.exists && !taken.exists ? { data: save.data(), take: () => doc('moved').set({ t: Date.now() }).catch(() => {}) } : null;
  };
  const late = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('for sent')), ms))]);

  // Kalder apply én gang med det, der er gemt, eller null.
  const start = async o => {
    ({ read, apply, note } = o);
    const mine = local(), begin = data => { seen = Math.max(seen, data?.t || 0); if (data && localOk) keep(data); apply(data); tell(); };
    if (!works()) { localOk = false; return cloud(mine); }
    if (!window.claude?.use || marked() === 'ja') return begin(mine);
    let old;
    try { old = await late(oldCopy(), 10000); } catch { if (!mine) mark('ukendt'); return begin(mine); }
    if (!old) { mark('ja'); return begin(mine); }
    // Er det tydeligt den samme verden, tages den nyeste. Ellers bestemmer spilleren.
    const same = mine && marked() !== 'ukendt' && old.data.t - mine.t < 60000;
    if (same) { mark('ja'); old.take(); return begin(old.data.t > mine.t ? old.data : mine); }
    const yes = await o.ask(old.data, mine);
    if (yes) old.take();
    mark('ja'); begin(yes ? old.data : mine);
  };

  // Kun når browseren ikke kan gemme selv.
  const cloud = async mine => {
    let begun = false;
    const begin = data => { if (begun) return; begun = true; clearTimeout(timer); seen = Math.max(seen, data?.t || 0); apply(data); tell(); };
    const timer = setTimeout(() => begin(mine), 10000);
    try {
      const db = window.claude?.use && await claude.use('db'), id = db && await (await claude.use('user'))?.id();
      if (!id) return begin(mine);
      ref = db.doc(`data/users/${id}/save`);
      const snap = await ref.get();
      if (snap.metadata.fromCache) return begin(mine);
      online = true; begin(snap.exists ? snap.data() : null);
    } catch { begin(mine); }
  };
  return { start, touch };
})();
