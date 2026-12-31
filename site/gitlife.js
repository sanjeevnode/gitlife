// What the designs share: the numbers in a handy form, a drawing loop that never hangs and is sharp at rest,
// a panel that behaves, and the plain project list. Load it after data.js and about.js.
const G = (() => {
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const num = (n) => n.toLocaleString('en-US');
  const many = (n, word) => `${num(n)} ${word}${n === 1 ? '' : 's'}`;
  const date = (iso, month = 'long') => new Date(iso + 'T00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' });
  const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children.filter((c) => c != null && c !== '')); return e; };

  /* ---- numbers ---- */
  const years = Object.keys(D.years).map(Number);
  const projects = D.projects.map((p) => {
    const [name, text, live] = ABOUT[p.id] || [];
    return { ...p, name: name || p.id, text: text || '', live: live || '', repo: `https://github.com/sanjeevnode/${p.id}` };
  });
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  const langs = [...new Set(projects.map((p) => p.lang))].map((name) => {
    const own = projects.filter((p) => p.lang === name);
    return { name, projects: own, commits: own.reduce((a, p) => a + p.n, 0) };
  }).sort((a, b) => (a.name === 'Other') - (b.name === 'Other') || b.commits - a.commits);
  // Everything as it was at the end of a year. Projects carry the commits they had by then in "had".
  const at = (year) => ({
    year,
    added: D.years[year], addedPrivate: D.priv[year],
    total: years.filter((y) => y <= year).reduce((a, y) => a + D.years[y], 0),
    private: years.filter((y) => y <= year).reduce((a, y) => a + D.priv[y], 0),
    projects: projects.map((p) => ({ ...p, had: Object.entries(p.by).reduce((a, [d, n]) => a + (+d.slice(0, 4) <= year ? n : 0), 0) })).filter((p) => p.had),
  });

  /* ---- the same "random" on every visit ---- */
  const hash = (text) => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  const random = (seed) => { let s = hash(seed); return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // colours = { TypeScript: ..., Python: ... }. A language without an entry always gets the same one of the spares.
  const pick = (colours, name, spares = Object.values(colours)) => colours[name] ?? spares[hash(name) % spares.length];

  /* ---- drawing ---- */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  // Until the visitor does something, a slow computer loses effects but never sharpness.
  let used = false;
  for (const type of ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'keydown', 'click']) addEventListener(type, () => { used = true; }, { capture: true, once: true, passive: true });
  let told = false;
  const ready = () => { if (told) return; told = true; requestAnimationFrame(() => requestAnimationFrame(() => { if (parent !== self) parent.postMessage('gitlife:ready', '*'); })); };

  /* stage(canvas, { draw, size, gl })
     draw({ dt, w, h, px, still, lite }) paints one picture and answers: true = something moves, 'idle' = only a gentle
       movement nobody asked for, anything else = nothing moves.
         dt     true seconds since the last picture (0 when still, never above 0.5)
         w, h   size in CSS pixels;  px  drawn pixels per CSS pixel (2D: ctx.setTransform(px, 0, 0, px, 0, 0))
         still  this picture stays on the screen: paint it complete and as beautiful as possible
         lite   the computer is slow: leave out costly effects
     size({ w, h, px }) is called after the canvas got a new size.
     gl is the WebGL context, if there is one: then a slow graphics chip is never given more work than it can do.
     Call wake() whenever something starts to move. The loop stops by itself. */
  function stage(canvas, { draw, size, gl, max = 1.5 }) {
    const full = () => Math.min(max, Math.max(1, devicePixelRatio || 1));
    const least = () => (touch.matches ? 0.8 : 0.6);
    let w = 0, h = 0, px = 0, moving = 0, lite = false, raf = 0, last = 0, begun = 0, slow = 0, rest = 0, idleFrom = 0, seen = true, fence = null, timer = 0;
    const set = (next) => {
      const cw = Math.max(1, Math.round(w * next)), ch = Math.max(1, Math.round(h * next));
      if (px === next && canvas.width === cw && canvas.height === ch) return;
      px = next; canvas.width = cw; canvas.height = ch; size?.({ w, h, px });
    };
    const paint = (dt, still) => draw({ dt, w, h, px, still, lite: lite && !still });
    const settle = () => { set(full()); paint(0, true); last = 0; rest = 0; };
    const measure = () => { const b = canvas.getBoundingClientRect(); const cw = Math.round(b.width), ch = Math.round(b.height); if (!cw || !ch || (cw === w && ch === h)) return false; w = cw; h = ch; px = 0; return true; };
    function frame(now) {
      raf = 0;
      if (document.hidden || !seen) { last = 0; return; }
      if (fence && gl && !gl.isContextLost()) {               // the chip still works on the last picture: do not pile up
        if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) { raf = requestAnimationFrame(frame); return; }
        gl.deleteSync(fence); fence = null;
      }
      const real = last ? Math.min(0.5, (now - last) / 1000) : 1 / 60;
      last = now; begun ||= now;
      if (now - begun > 1000) slow = real > 0.03 ? slow + real : Math.max(0, slow - real);
      if (slow > 0.3) { slow = 0; if (!lite) lite = true; else if (used) moving = Math.max(least(), (moving || full()) * 0.75); }
      set(Math.min(full(), moving || full()));
      const answer = paint(real, false);
      if (gl?.fenceSync) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
      if (answer === 'idle') idleFrom ||= now; else idleFrom = 0;
      const goes = answer === true || (answer === 'idle' && !lite && !calm.matches && now - idleFrom < 12000);
      if (goes) rest = 0; else rest ||= now;
      if (rest && now - rest > 350) { settle(); return; }
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { rest = 0; idleFrom = 0; if (!raf && w) { last = 0; raf = requestAnimationFrame(frame); } };
    const start = () => { if (measure()) { settle(); ready(); return true; } };
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (measure()) { settle(); ready(); if (raf) last = 0; } }, w ? 120 : 0); }).observe(canvas);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && w) wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && w) wake(); });
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    return {
      wake, start,
      redraw: () => { if (w && !raf) settle(); else wake(); }, // one new still picture, for example after a colour change
      get w() { return w; }, get h() { return h; }, get slow() { return lite; },
    };
  }

  /* ---- a panel that opens over the picture ---- */
  // const p = G.panel(element, { onclose }); p.open(opener); p.close(). Escape closes it and the focus goes back.
  function panel(box, { onclose } = {}) {
    let opener = null;
    box.hidden = true; box.tabIndex = -1;
    const close = (back = true) => { if (box.hidden) return; box.hidden = true; onclose?.(); if (back && opener?.isConnected) opener.focus({ preventScroll: true }); opener = null; };
    const open = (from) => { if (box.hidden) opener = from || document.activeElement; box.hidden = false; box.focus({ preventScroll: true }); };
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); close(); } });
    return { open, close, get isOpen() { return !box.hidden; } };
  }

  /* ---- plain text for everyone: all projects by language, and the footer ---- */
  function list(box) {
    box.append(...langs.map((l) => el('section', { className: 'g-group' },
      el('h3', {}, l.name === 'Other' ? 'Other files' : l.name, el('small', {}, ` ${many(l.projects.length, 'project')}`)),
      el('ul', {}, ...[...l.projects].sort((a, b) => b.n - a.n).map((p) => el('li', {},
        el('a', { href: p.repo, className: 'g-name' }, p.name),
        p.text && el('p', {}, p.text),
        el('p', { className: 'g-facts' }, `${many(p.n, 'commit')}, ${p.from === p.to ? date(p.from, 'short') : `${date(p.from, 'short')} to ${date(p.to, 'short')}`}`),
        p.live && el('a', { href: p.live, className: 'g-live' }, `Open ${p.name}`)))))));
  }
  function footer(box) {
    box.append(el('p', {}, el('a', { href: 'https://sanjeevnode.in' }, 'sanjeevnode.in'), ' ', el('a', { href: 'https://github.com/sanjeevnode' }, 'github.com/sanjeevnode')), el('p', {}, `Updated ${date(D.updated)}`));
  }

  // If a page stops with an error, the cover of the site still has to go.
  addEventListener('error', ready);
  addEventListener('load', () => setTimeout(ready, 4000));

  // The "Go crazy" button of the site: crazy(play) lets a design answer with its own stunt.
  function crazy(play) {
    addEventListener('message', (e) => { if (e.source === parent && e.data === 'gitlife:crazy' && !calm.matches) { parent.postMessage('gitlife:wow', '*'); play(); } });
  }

  return { crazy, sum, num, many, date, el, years, first: years[0], now: years.at(-1), projects, byId, langs, at, total: sum(D.years), private: sum(D.priv), publicCommits: projects.reduce((a, p) => a + p.n, 0), hash, random, pick, calm, touch, stage, panel, list, footer, ready };
})();
