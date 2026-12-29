// Samler tastatur og touch i én tilstand: x og y fra -1 til 1, og act når der samles.
const Controls = (() => {
  const $ = id => document.getElementById(id), keys = new Set();
  const stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
  let press = null;
  const DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  const ACT = ['Space', 'KeyE', 'Enter'];

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !(DIR[e.code] || ACT.includes(e.code))) return;
    if (e.target.closest?.('button')) { if (!DIR[e.code]) return; }
    e.preventDefault(); keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));

  const showTouch = () => { $('touch').hidden = $('hud').hidden; };
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') showTouch(); }, true);
  addEventListener('contextmenu', e => e.preventDefault());

  const pad = $('pad'), ring = $('stick'), knob = ring.firstElementChild, act = $('act'), R = 48;
  const drawStick = () => { knob.style.transform = `translate(${stick.x * R}px,${stick.y * R}px)`; };
  pad.addEventListener('pointerdown', e => {
    if (stick.id !== null) return;
    pad.setPointerCapture(e.pointerId);
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    ring.style.cssText = `left:${e.clientX - 64}px;top:${e.clientY - 64}px;bottom:auto`;
    drawStick();
  });
  pad.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return;
    const dx = (e.clientX - stick.ox) / R, dy = (e.clientY - stick.oy) / R, m = Math.max(1, Math.hypot(dx, dy));
    stick.x = dx / m; stick.y = dy / m; drawStick();
  });
  const endStick = () => { Object.assign(stick, { id: null, x: 0, y: 0 }); ring.style.cssText = ''; drawStick(); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => e.pointerId === stick.id && endStick());

  act.addEventListener('pointerdown', e => { press = e.pointerId; act.setPointerCapture(press); act.classList.add('on'); });
  const endAct = () => { press = null; act.classList.remove('on'); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) act.addEventListener(t, e => e.pointerId === press && endAct());

  addEventListener('blur', () => { keys.clear(); endStick(); endAct(); });

  return {
    showTouch,
    read() {
      let x = stick.x, y = stick.y;
      if (Math.hypot(x, y) < .2) x = y = 0;
      for (const k of keys) if (DIR[k]) { x += DIR[k][0]; y += DIR[k][1]; }
      const m = Math.max(1, Math.hypot(x, y));
      return { x: x / m, y: y / m, act: press !== null || ACT.some(k => keys.has(k)) };
    },
  };
})();
