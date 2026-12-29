// Gemmer verdenen to steder: på enheden med det samme, og i skyen, så tablet og computer deler den samme verden.
const Save = (() => {
  const KEY = 'magisk-skov', ME = Math.random().toString(36).slice(2), GAP = 4000;
  let read, apply, note, ref, online = false, dirty = false, busy = false, last = 0, seen = 0, t1, t2, localOk = true;

  const local = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const keep = data => { try { localStorage.setItem(KEY, JSON.stringify(data)); localOk = true; } catch { localOk = false; } };
  const pack = () => ({ ...read(), v: 1, t: seen = Math.max(Date.now(), seen + 1), by: ME });
  const tell = () => note(online ? '' : localOk ? '' : 'Spillet kan ikke gemme her');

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

  // Kalder apply én gang med det nyeste, der er gemt, eller null. Venter højst 10 sekunder på skyen.
  const start = async o => {
    ({ read, apply, note } = o);
    const mine = local();
    let begun = false;
    const base = mine?.t || 0;
    const begin = data => { if (begun) return; begun = true; clearTimeout(timer); seen = Math.max(seen, data?.t || 0); apply(data); tell(); };
    const timer = setTimeout(() => begin(mine), 10000);
    const got = snap => {
      if (snap.metadata.fromCache) return;
      const data = snap.exists ? snap.data() : null, first = !online;
      online = true;
      if (!begun) {
        const useMine = base > (data?.t || 0);
        begin(useMine ? mine : data);
        if (useMine) touch();
      } else if (data && data.by !== ME && data.t > (first ? base : seen) && (first || !dirty)) {
        seen = Math.max(seen, data.t); dirty = false; apply(data); keep(data);
      } else if (first) touch();
      tell();
    };
    try {
      const db = window.claude?.use && await claude.use('db'), id = db && await (await claude.use('user'))?.id();
      if (!id) return begin(mine);
      ref = db.doc(`data/users/${id}/save`);
      ref.onSnapshot(got, () => { online = false; begin(mine); tell(); });
    } catch { begin(mine); }
  };
  return { start, touch };
})();
