// The "Go crazy" button: stunts for the whole page. They only move the frame around a design and paint on a
// canvas above it, so they work with every design and never touch its code. Two stunts can run together: one that
// moves the page and one that throws things at it.
const Crazy = (() => {
  const page = document.querySelector('#page'), back = document.querySelector('#back-side'), name = document.querySelector('#stunt');
  const layers = ['#over', '#over2'].map((id) => { const canvas = document.querySelector(id); return { canvas, x: canvas.getContext('2d') }; });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const COLOURS = ['#ffd21a', '#ff4f8b', '#19c9b8', '#ff7a1f', '#5a17c8', '#93dd1f', '#1f6bff', '#e5311d'];
  const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), any = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - Math.pow(1 - clamp(t), 3), wave = (t) => (1 - Math.cos(clamp(t) * Math.PI)) / 2;
  let W = 0, H = 0, bag = [], round = 0;
  const still = () => {}; // for the stunt that must not move the page, because another one does

  const move = ({ x: dx = 0, y: dy = 0, r = 0, sx = 1, sy = sx, k = 0, turn = 0, at = '50% 50%' } = {}) => {
    page.style.transformOrigin = at;
    page.style.transform = `${turn ? 'perspective(1800px) ' : ''}translate(${dx}px, ${dy}px) rotate(${r}rad) skewX(${k}rad) scale(${sx}, ${sy})${turn ? ` rotateY(${turn}rad)` : ''}`;
  };
  const stops = new Set();
  // step(t, dt) is called for every picture with true seconds, until it answers true.
  const loop = (step) => new Promise((done) => {
    let last = 0, t = 0, raf = 0;
    const over = () => { cancelAnimationFrame(raf); stops.delete(over); done(); };
    const frame = (now) => {
      const real = last ? Math.min(0.25, (now - last) / 1000) : 0.016; last = now;
      // true time, in steps small enough for the bouncing
      const parts = Math.ceil(real / 0.034); let end = false;
      for (let i = 0; i < parts && !end; i++) { t += real / parts; end = step(t, real / parts); }
      if (end) over(); else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    stops.add(over);
  });
  // The page drops in from above and bounces.
  const dropIn = (place) => { let y = -H * 1.1, v = 0, hit = 0; return (dt) => {
    v += 5200 * dt; y += v * dt;
    if (y > 0) { y = 0; v = -v * 0.42; hit++; if (hit > 4) { place(); return true; } }
    place({ y, sy: y === 0 ? 1 - 0.05 / hit : 1, at: '50% 100%' }); return false;
  }; };

  /* ---- the stunts ---- */
  // The nail breaks: the page swings from one corner, then falls.
  function nail(x, place) {
    const rest = Math.PI / 2 - Math.atan2(H, W); let a = 0, v = 0, y = 0, vy = 0, drop = null;
    return loop((t, dt) => {
      if (drop) return drop(dt);
      if (t < 2.7) { v += (-26 * Math.sin(a - rest) - 1.5 * v) * dt; a += v * dt; place({ r: a, at: '14px 14px' }); }
      else { vy += 4200 * dt; y += vy * dt; a += (v + 0.8) * dt; place({ y, r: a, at: '14px 14px' }); if (y > H * 2.2) drop = dropIn(place); }
      x.clearRect(0, 0, W, H);
      const ny = t < 2.7 ? 0 : (t - 2.7) ** 2 * 1600; x.save(); x.translate(14 + (t < 2.7 ? 0 : (t - 2.7) * 90), 14 + ny); x.rotate(ny / 90); x.fillStyle = '#d9dde3'; x.strokeStyle = '#4a4f58'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(-3, -4, 3.5, 0, 7); x.fill(); x.restore();
    });
  }
  // The page becomes a rocket and comes back under a parachute.
  function rocket(x, place) {
    const small = 0.42, smoke = []; let y = 0, v = 0, phase = 0, t0 = 0, land = 0;
    return loop((t, dt) => {
      x.clearRect(0, 0, W, H);
      const bottom = () => H / 2 + y + (H * small) / 2;
      if (phase === 0) { const s = 1 - (1 - small) * ease(t / 0.6); place({ sx: s, x: rnd(3, -3) * clamp(t - 0.6), y: rnd(3, -3) * clamp(t - 0.6) }); if (t > 1.5) phase = 1; }
      if (phase === 1) { v -= 2600 * dt; y += v * dt; place({ sx: small, y, x: rnd(2, -2) }); if (y < -H * 1.2) { phase = 2; t0 = t; } }
      if (phase < 2 && t > 0.6) {
        const w = W * small;
        for (const side of [-0.28, 0, 0.28]) { const fx = W / 2 + side * w, fy = bottom(), long = (phase ? 210 : 90) * rnd(1.15, 0.8);
          for (const [c, k] of [['#ff5a1f', 1], ['#ffc21a', 0.68], ['#fffbe0', 0.36]]) { x.fillStyle = c; x.beginPath(); x.moveTo(fx - 34 * k, fy - 4); x.quadraticCurveTo(fx - 30 * k, fy + long * k * 0.5, fx, fy + long * k); x.quadraticCurveTo(fx + 30 * k, fy + long * k * 0.5, fx + 34 * k, fy - 4); x.fill(); }
          if (smoke.length < 160) smoke.push({ x: fx + rnd(20, -20), y: Math.min(H, fy + long * 0.8), r: rnd(30, 12), a: 1, vx: rnd(160, -160) }); }
      }
      for (const s of smoke) { s.a -= dt * 0.7; s.r += dt * 70; s.x += s.vx * dt; if (s.a > 0) { x.globalAlpha = s.a * 0.8; x.fillStyle = '#fff'; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill(); } } x.globalAlpha = 1;
      if (phase === 2 && t - t0 > 0.35) { // down again, swinging
        const u = (t - t0 - 0.35) / 2.9, yy = -H * 1.1 + H * 1.32 * u, sway = Math.sin(t * 2.6) * 0.16 * (1 - u * 0.7), cx = W / 2 + Math.sin(t * 2.6) * 60 * (1 - u), top = H / 2 + yy - (H * small) / 2, cw = Math.min(W * 0.4, 360), cy = top - cw * 0.3;
        x.strokeStyle = '#2a2233'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(cx - cw / 2 + (cw / 4) * i, cy); x.lineTo(cx + (i < 2.5 ? -1 : 1) * W * small * 0.42, top + 6); x.stroke(); }
        for (let i = 0; i < 6; i++) { x.fillStyle = COLOURS[i]; x.beginPath(); x.moveTo(cx, cy - cw * 0.42); const l = cx - cw / 2 + (cw / 6) * i, r = l + cw / 6; x.quadraticCurveTo(l + (cx - l) * 0.12, cy - cw * 0.4, l, cy); x.quadraticCurveTo((l + r) / 2, cy - cw * 0.05, r, cy); x.quadraticCurveTo(r + (cx - r) * 0.12, cy - cw * 0.4, cx, cy - cw * 0.42); x.fill(); }
        place({ sx: small, y: yy, x: cx - W / 2, r: sway * 0.5 }); if (u >= 1) { phase = 3; land = t; }
      }
      if (phase === 3) { const u = (t - land) / 0.9, s = small + (1 - small) * ease(u), wob = Math.sin(u * 14) * 0.08 * (1 - u); place({ sx: s * (1 + wob), sy: s * (1 - wob), y: H * 0.22 * (1 - ease(u)) }); return u >= 1; }
    });
  }
  // Paint bombs, then a rubber wiper.
  function paint(x, place) {
    const n = W < 700 ? 16 : 30, blobs = Array.from({ length: n }, (_, i) => ({ at: 0.15 + (i / n) * 1.7, x: rnd(W), y: rnd(H * 0.85), r: rnd(0.16, 0.07) * Math.min(1400, W + 300), c: COLOURS[i % COLOURS.length], seed: Array.from({ length: 16 }, () => rnd(1.35, 0.62)), drips: Array.from({ length: 4 }, () => [rnd(0.7, -0.7), rnd(1.5, 0.5), rnd(13, 6)]), done: 0 }));
    const shape = (b, s) => { const p = b.seed.map((k, i) => { const a = (i / 16) * Math.PI * 2; return [b.x + Math.cos(a) * b.r * k * s, b.y + Math.sin(a) * b.r * k * s]; }); x.beginPath(); p.forEach((q, i) => { const m = p[(i + 1) % 16]; const mx = (q[0] + m[0]) / 2, my = (q[1] + m[1]) / 2; i ? x.quadraticCurveTo(q[0], q[1], mx, my) : x.moveTo(mx, my); }); x.quadraticCurveTo(p[0][0], p[0][1], (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2); x.fill(); };
    let shake = 0;
    return loop((t, dt) => {
      if (t < 2.9) for (const b of blobs) { const u = t - b.at; if (u < 0) continue; if (!b.done) { b.done = 1; shake = 1; for (let i = 0; i < 9; i++) { x.fillStyle = b.c; const a = rnd(6.3), d = b.r * rnd(2.3, 1.2); x.beginPath(); x.arc(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, rnd(b.r * 0.13, 3), 0, 7); x.fill(); } }
        x.fillStyle = b.c; if (u < 0.2) shape(b, ease(u / 0.14));
        else for (const [dx, len, w] of b.drips) { const y = b.y + b.r * 0.5 + b.r * len * ease((u - 0.2) / 1.6); x.lineWidth = w * 2; x.lineCap = 'round'; x.strokeStyle = b.c; x.beginPath(); x.moveTo(b.x + dx * b.r, b.y + b.r * 0.4); x.lineTo(b.x + dx * b.r, y); x.stroke(); }
        if (u > 0.14 && b.done === 1) { b.done = 2; x.fillStyle = 'rgb(255 255 255 / .55)'; x.beginPath(); x.ellipse(b.x - b.r * 0.3, b.y - b.r * 0.38, b.r * 0.22, b.r * 0.08, -0.5, 0, 7); x.fill(); } }
      shake *= Math.exp(-dt * 9); place({ x: rnd(9, -9) * shake, y: rnd(9, -9) * shake, r: rnd(0.012, -0.012) * shake });
      if (t > 2.9) { const u = (t - 2.9) / 1.25, wx = -60 + (W + 160) * wave(u), lean = Math.sin(u * 6) * 26; x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(-200, -20); x.lineTo(wx + lean, -20); x.lineTo(wx - lean, H + 20); x.lineTo(-200, H + 20); x.fill(); x.restore();
        x.lineWidth = 16; x.lineCap = 'round'; x.strokeStyle = '#1b1722'; x.beginPath(); x.moveTo(wx + lean + 6, 0); x.lineTo(wx - lean + 6, H); x.stroke(); return u >= 1; }
    });
  }
  // Rubber ducks. Many.
  function ducks(x, place) {
    const none = [];
    const n = W < 700 ? 60 : 150, art = COLOURS.slice(0, 6).map(duck);
    const all = Array.from({ length: n }, (_, i) => ({ x: rnd(W), y: -60 - rnd(H * 1.9), vx: rnd(120, -120), vy: 0, r: rnd(46, 24), a: rnd(6), w: rnd(5, -5), c: art[Math.random() < 0.6 ? 0 : i % 6] }));
    return loop((t, dt) => {
      const open = t > 4; x.clearRect(0, 0, W, H);
      for (const d of all) { d.vy += 1900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.w * dt;
        if (d.x < d.r) { d.x = d.r; d.vx = Math.abs(d.vx) * 0.7; } if (d.x > W - d.r) { d.x = W - d.r; d.vx = -Math.abs(d.vx) * 0.7; }
        if (!open && d.y > H - d.r) { d.y = H - d.r; d.vy *= -0.52; d.vx *= 0.93; d.w = d.vx / d.r; } }
      if (!open) { const cell = 96, grid = new Map(); all.forEach((d, i) => { const k = Math.floor(d.x / cell) * 1000 + Math.floor(d.y / cell); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
        all.forEach((d, i) => { const cx = Math.floor(d.x / cell), cy = Math.floor(d.y / cell); for (let gx = -1; gx < 2; gx++) for (let gy = -1; gy < 2; gy++) for (const j of grid.get((cx + gx) * 1000 + cy + gy) || none) { if (j <= i) continue; const e = all[j], dx = e.x - d.x, dy = e.y - d.y, min = (d.r + e.r) * 0.86, q = Math.hypot(dx, dy) || 1; if (q >= min) continue; const p = (min - q) / 2, nx = dx / q, ny = dy / q; d.x -= nx * p; d.y -= ny * p; e.x += nx * p; e.y += ny * p; const rel = (e.vx - d.vx) * nx + (e.vy - d.vy) * ny; if (rel < 0) { d.vx += rel * nx * 0.7; d.vy += rel * ny * 0.7; e.vx -= rel * nx * 0.7; e.vy -= rel * ny * 0.7; } } }); }
      for (const d of all) if (d.y > -80 && d.y < H + 80) { x.save(); x.translate(d.x, d.y); x.rotate(d.a); x.drawImage(d.c, -d.r * 1.3, -d.r * 1.3, d.r * 2.6, d.r * 2.6); x.restore(); }
      const u = clamp(t / 4.6); place({ r: Math.sin(t * 9) * 0.014 * (1 - u), y: Math.abs(Math.sin(t * 9)) * -8 * (1 - u) });
      return open && all.every((d) => d.y > H + 70);
    });
  }
  function duck(colour) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const d = c.getContext('2d'); d.translate(64, 66);
    const light = d.createRadialGradient(-14, -22, 4, 0, 0, 62); light.addColorStop(0, '#fff'); light.addColorStop(0.22, colour); light.addColorStop(1, colour);
    d.fillStyle = light; d.beginPath(); d.moveTo(-50, 2); d.quadraticCurveTo(-54, -18, -40, -10); d.quadraticCurveTo(-22, 2, 4, -4); d.quadraticCurveTo(46, -6, 44, 18); d.quadraticCurveTo(40, 44, -4, 44); d.quadraticCurveTo(-46, 44, -50, 2); d.fill();
    d.beginPath(); d.arc(20, -26, 25, 0, 7); d.fill(); d.strokeStyle = 'rgb(0 0 0 / .25)'; d.lineWidth = 3; d.beginPath(); d.arc(-8, 14, 17, 0.2, 2.9); d.stroke();
    d.fillStyle = colour === '#ff7a1f' ? '#ffd21a' : '#ff6a13'; d.beginPath(); d.ellipse(48, -21, 14, 7, 0.1, 0, 7); d.fill(); d.fillStyle = '#17121d'; d.beginPath(); d.arc(29, -34, 5, 0, 7); d.fill(); d.fillStyle = '#fff'; d.beginPath(); d.arc(31, -36, 1.8, 0, 7); d.fill();
    return c;
  }
  // The page turns round, and the visitor sees its back.
  function flip(x, place) {
    return loop((t) => { const a = t < 0.9 ? wave(t / 0.9) : t < 3.3 ? 1 : 1 + wave((t - 3.3) / 0.9), turn = a * Math.PI, s = 1 - 0.28 * Math.sin(clamp(t / 4.2) * Math.PI) ** 0.5;
      const behind = Math.cos(turn) < 0; back.hidden = !behind; place({ turn: turn || 0.0001, sx: s, r: Math.sin(t * 3) * 0.02 }); return t >= 4.2; }).then(() => { back.hidden = true; });
  }
  // Jelly.
  function jelly(x, place) {
    let s = 0, v = 7, k = 0, kv = 5, kicks = 0;
    return loop((t, dt) => { if (t > kicks * 0.95 && kicks < 4) { v += 5.5; kv += (kicks % 2 ? 1 : -1) * 5; kicks++; }
      v += (-210 * s - 5 * v) * dt; s += v * dt; kv += (-150 * k - 4.5 * kv) * dt; k += kv * dt; const end = clamp((5 - t) / 0.7);
      place({ sx: 1 - s * 0.42 * end - 0.1 * end, sy: 1 + s * 0.42 * end - 0.1 * end, k: k * 0.5 * end, at: '50% 100%' }); page.style.borderRadius = `${80 * end}px`; return t >= 5; }).then(() => { page.style.borderRadius = ''; });
  }
  // Cracks, and a sticking plaster.
  function quake(x, place) {
    const lines = [], cx = W * rnd(0.7, 0.3), cy = H * rnd(0.6, 0.3);
    for (let i = 0; i < 13; i++) { let a = (i / 13) * 6.283 + rnd(0.3, -0.3), px = cx, py = cy; const p = [[px, py]]; for (let j = 0; j < 16; j++) { a += rnd(0.5, -0.5); const l = rnd(0.085, 0.03) * Math.max(W, H); px += Math.cos(a) * l; py += Math.sin(a) * l; p.push([px, py]); if (Math.random() < 0.28) lines.push({ p: [[px, py], [px + Math.cos(a + 1) * l, py + Math.sin(a + 1) * l], [px + Math.cos(a + 1.3) * l * 2, py + Math.sin(a + 1.3) * l * 2]], from: (j + 1) / 16 }); } lines.push({ p, from: 0 }); }
    return loop((t) => { x.clearRect(0, 0, W, H); const grow = ease(t / 0.7), heal = clamp((t - 3.4) / 0.6), shake = t < 1.5 ? 1 - t / 1.5 : 0;
      x.lineJoin = 'round'; for (const [c, w, o] of [['#120d1a', 5, 0], ['rgb(255 255 255 / .8)', 1.6, 2.5]]) { x.strokeStyle = c; x.lineWidth = w * (1 - heal); x.beginPath(); for (const l of lines) { const show = clamp((grow - l.from) / (1 - l.from)) * (l.p.length - 1); if (show <= 0) continue; x.moveTo(l.p[0][0] + o, l.p[0][1] + o); for (let i = 1; i <= Math.ceil(show); i++) { const f = Math.min(1, show - i + 1), a = l.p[i - 1], b = l.p[i]; x.lineTo(a[0] + (b[0] - a[0]) * f + o, a[1] + (b[1] - a[1]) * f + o); } } if (heal < 1) x.stroke(); }
      if (t > 1.7) { const u = ease((t - 1.7) / 0.22), off = clamp((t - 4) / 0.5), s = (2.6 - 1.6 * u) * Math.min(1.3, W / 900), wob = t < 2.4 ? Math.sin((t - 1.9) * 40) * 0.03 * (2.4 - t) : 0; x.save(); x.globalAlpha = u; x.translate(cx, cy + off * off * H * 1.4); x.rotate(-0.35 + wob + off * 2); x.scale(s, s); x.fillStyle = 'rgb(0 0 0 / .25)'; pill(x, -206, -52, 420, 118); x.fillStyle = '#f0a878'; pill(x, -210, -60, 420, 118); x.fillStyle = '#ffd9bd'; x.fillRect(-72, -60, 144, 118); x.fillStyle = 'rgb(140 70 30 / .45)'; for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(sx * (98 + i * 25), -32 + j * 31, 4, 0, 7); x.fill(); } x.restore(); }
      place({ x: rnd(16, -16) * shake, y: rnd(16, -16) * shake, r: rnd(0.02, -0.02) * shake }); return t >= 4.6; });
  }
  const pill = (x, px, py, w, h) => { x.beginPath(); x.roundRect(px, py, w, h, h / 2); x.fill(); };
  // Three turns with the windmill.
  function spin(x, place) { return loop((t) => { const u = clamp(t / 3.4), s = u < 0.5 ? 1 - 0.8 * wave(u * 2) : 0.2 + 0.8 * wave(u * 2 - 1) + 0.1 * Math.sin((u - 0.5) * 6.283); place({ sx: Math.max(0.1, s), r: wave(u) * Math.PI * 6 }); return u >= 1; }); }

  const movers = { nail: [nail, 'The nail broke'], rocket: [rocket, 'Rocket'], flip: [flip, 'The back side'], jelly: [jelly, 'Jelly'], spin: [spin, 'Windmill'] };
  const throwers = { ducks: [ducks, 'Rubber ducks'], paint: [paint, 'Paint bombs'], quake: [quake, 'Earthquake'] };
  const all = { ...movers, ...throwers };
  const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  let running = null;
  const stop = () => { for (const over of [...stops]) over(); };

  // One stunt, then another one, then a combination of two, and so on. go('rocket', 'ducks') plays these.
  async function go(...wanted) {
    if (running) { stop(); await running; }
    if (calm.matches) return; // no wild movement for people who asked for calm
    round++;
    if (!bag.length) bag = shuffle(Object.keys(all));
    const pick = wanted.length ? wanted : round % 3 === 0 ? [shuffle(Object.keys(movers))[0], shuffle(Object.keys(throwers))[0]] : [bag.pop()];
    const box = page.parentElement.getBoundingClientRect(), px = Math.min(1.25, devicePixelRatio || 1);
    W = box.width; H = box.height;
    pick.forEach((_, i) => { const { canvas, x } = layers[i]; canvas.width = W * px; canvas.height = H * px; x.setTransform(px, 0, 0, px, 0, 0); canvas.hidden = false; });
    name.textContent = (pick.length > 1 ? 'Combo: ' : '') + pick.map((key) => all[key][1]).join(' + '); name.hidden = false;
    document.body.classList.add('crazy');
    running = Promise.all(pick.map((key, i) => all[key][0](layers[i].x, i ? still : move)));
    await running; running = null;
    page.style.transform = page.style.transformOrigin = page.style.borderRadius = '';
    for (const { canvas } of layers) { canvas.hidden = true; canvas.width = canvas.height = 1; }
    back.hidden = name.hidden = true; document.body.classList.remove('crazy');
    return pick;
  }
  return { go, stop, names: Object.keys(all), get busy() { return !!running; } };
})();
