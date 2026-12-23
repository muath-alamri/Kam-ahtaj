/*
 * The mountain scene. Every course is a mountain as high as the total it can still reach.
 * A camp stands at the marks earned so far, a flag at the target, and a trail joins them.
 * The geometry at the top is plain maths, and poster.js uses it too.
 */
const LOW = .3, NS = 'http://www.w3.org/2000/svg';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

/** Height, 0 to 1, for a total of `m`. Totals under `foot` are squeezed so that the grades get the room. */
export const lift = (m, foot) => m <= foot ? m / foot * LOW : LOW + (m - foot) / (100 - foot) * (1 - LOW);
export const unlift = (h, foot) => h <= LOW ? h / LOW * foot : foot + (h - LOW) / (1 - LOW) * (100 - foot);

/** The same seed always gives the same mountain. */
export function random(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = (h + 0x6D2B79F5) | 0; let x = Math.imul(h ^ (h >>> 15), 1 | h); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

/** Outline, shaded side and width of one mountain. `light` is 1 when the sun is on the right, -1 on the left. */
export function mountain({ x, half, top, base, seed, light }) {
  const r = random(seed), h = base - top, cuts = [.14, .33, .57, .8];
  const side = s => [...cuts.map(f => [x + s * half * f ** 1.1 * (.88 + r() * .24), top + h * (f + (r() - .5) * .06)]), [x + s * half, base]];
  const left = side(-1), right = side(1), bright = light > 0 ? right : left;
  const ridge = [[x, top], ...cuts.map((f, i) => [x + (i % 2 ? -1 : 1) * light * half * (.04 + .1 * f) * (.7 + r() * .6), top + h * f]), [x - light * half * .1, base]];
  return {
    outline: [[x, top], ...right, ...left.slice().reverse()],
    shade: [...ridge, ...(light > 0 ? left : right).slice().reverse()],
    // Two smaller faces on the sunny side: one catches the light, one turns away from it
    glint: [ridge[0], ridge[1], ridge[2], ridge[3], bright[1], bright[0]],
    fold: [ridge[3], bright[3], bright[4], ridge[5]],
    width: y => half * Math.max(0, (y - top) / h) ** 1.1,
  };
}

/** The zigzag from the camp up to the flag. */
export function trail({ x, from, to, width, light }) {
  const n = clamp(Math.round((from - to) / 15), 2, 9);
  return [...Array(n + 1)].map((_, i) => { const f = i / n, y = mix(from, to, f); return [i === n ? x : x + (i % 2 ? 1 : -1) * light * width(y) * .36 * (1 - f * .4), y]; });
}
export const path = (pts, close = true) => 'M' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + (close ? 'Z' : '');
export const wave = (w, y, base, seed) => { const r = random(seed), n = Math.max(4, Math.round(w / 150)), s = w / n; let d = `M0 ${base}V${y}`; for (let i = 0; i < n; i++) { const a = y + (r() - .5) * 14; d += `Q${(i + .5) * s} ${a - 8} ${(i + 1) * s} ${y + (r() - .5) * 10}`; } return `${d}V${base}Z`; };

export const ROCK = { open: '#fbd9b4', need: '#f2703a', earned: '#85301f', shade: 'rgba(50,10,14,.26)', glint: 'rgba(255,240,214,.2)', fold: 'rgba(50,10,14,.1)', line: 'rgba(255,255,255,.34)' };
const SKY = [[0, ['#0a1c3f', '#17386b', '#2b5583', '#4d78a3']], [.6, ['#122f5e', '#2a5a92', '#e09a8c', '#ffc78e']], [1, ['#0e5f98', '#1678b5', '#8fd0e8', '#ffe9b8']]];
/** Sky from night (0) to day (1): the top, behind the words, over the peaks, the horizon. */
export function sky(t) {
  const i = t < SKY[1][0] ? 0 : 1, [a, A] = SKY[i], [b, B] = SKY[i + 1], k = clamp((t - a) / (b - a)), rgb = h => [1, 3, 5].map(n => parseInt(h.slice(n, n + 2), 16));
  return A.map((c, j) => `rgb(${rgb(c).map((v, n) => Math.round(mix(v, rgb(B[j])[n], k))).join(',')})`);
}

const svg = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.append(n); return n; };

/**
 * Draws into the page and moves between states. `show` takes
 * { rtl, foot, mins, letters, light, sink, on, courses: [{ id, got, max, to, mins, letter, sure, lock }] }.
 */
export function createScene(el) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), nodes = new Map(), now = new Map(), air = {};
  const lines = svg('path', { class: 'marks' }, el.art), hills = svg('g', {}, el.art), dune = svg('path', { class: 'dune' }, el.art);
  let to = null, G = null, raf = 0;

  function measure() {
    const box = el.range.clientWidth, slim = box < 620, n = to.courses.length, gut = slim ? 36 : 58, end = slim ? 12 : 28, full = el.zone.clientHeight, head = slim ? 46 : 52;
    const col = Math.max(slim ? 62 : 112, (box - gut - end) / n), W = Math.max(box, Math.round(gut + col * n + end));
    G = { W, col, gut, full, head, H: full - head, half: Math.min(col * .84, (full - head) * .92), slim };
    el.inner.style.width = W + 'px'; el.inner.style.setProperty('--col', col + 'px'); el.inner.style.setProperty('--gut', gut + 'px');
    el.art.setAttribute('viewBox', `0 0 ${W} ${full}`);
    dune.setAttribute('d', wave(W, full - (slim ? 14 : 20), full + 2, 'dune'));
    cliff(); stars();
  }
  const X = i => to.rtl ? G.W - G.gut - G.col * (i + .5) : G.gut + G.col * (i + .5);
  const Y = m => G.head + G.H * (1 - lift(m, to.foot));

  /* The rock face at the edge is the ruler: a ledge for every grade */
  function cliff() {
    const w = G.gut - 3, wide = Math.ceil(w * 1.2), r = random('cliff'), pts = [[0, 0], [w * .4, 5], [w * .66, 18]], tags = [];
    let last = -99;
    to.mins.forEach((m, i) => { const y = Y(m); if (y - last < 15.4) return; last = y; pts.push([w * (.78 + r() * .08), y - 6], [w, y - 2], [w * .98, y + 2], [w * (.8 + r() * .08), y + 6]); tags.push(`<span dir="ltr" style="top:${y.toFixed(1)}px">${to.letters[i]}</span>`); });
    pts.push([w * .84, mix(last, G.full, .6)], [wide, G.full - 3], [0, G.full - 3]);
    el.cliff.style.width = wide + 'px';
    el.cliff.innerHTML = `<svg viewBox="0 0 ${wide} ${G.full}" aria-hidden="true"><path d="${path(pts)}"/><path class="lit" d="${path([[0, 0], [w * .4, 5], ...tags.map((_, i) => [w * (.16 + (i % 2) * .14), mix(24, G.full, (i + 1) / (tags.length + 1))]), [w * .3, G.full - 3], [0, G.full - 3]])}"/><path class="sand" d="M0 ${G.full}V${G.full - (G.slim ? 9 : 15)}Q${w * .5} ${G.full - (G.slim ? 17 : 27)} ${wide} ${G.full - (G.slim ? 13 : 19)}V${G.full}Z"/></svg>${tags.join('')}`;
    lines.setAttribute('d', to.mins.map(m => `M0 ${Y(m).toFixed(1)}H${G.W}`).join(''));
  }
  function stars() {
    const r = random('stars'), w = el.sky.clientWidth, h = el.ridge.offsetTop + G.full * .5;
    el.stars.setAttribute('viewBox', `0 0 ${w} ${h}`); el.stars.style.height = h + 'px';
    el.stars.innerHTML = [...Array(Math.round(clamp(w / 14, 26, 80)))].map(() => `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() ** 1.3 * h).toFixed(1)}" r="${(.6 + r() * 1.3).toFixed(1)}" opacity="${(.35 + r() * .65).toFixed(2)}"/>`).join('');
  }

  function sync() {
    const ids = new Set(to.courses.map(c => c.id));
    for (const [id, n] of nodes) if (!ids.has(id)) { n.g.remove(); n.flag.remove(); nodes.delete(id); now.delete(id); }
    for (const c of to.courses) if (!nodes.has(c.id)) {
      const g = svg('g', { class: 'hill' }), clip = svg('path', {}, svg('clipPath', { id: 'clip-' + c.id }, g)), body = svg('g', { 'clip-path': `url(#clip-${c.id})` }, g);
      const n = { g, clip, open: svg('rect', { fill: ROCK.open }, body), need: svg('rect', { fill: ROCK.need }, body), earned: svg('rect', { fill: ROCK.earned }, body), lines: svg('path', { class: 'strata' }, body), shade: svg('path', { fill: ROCK.shade }, body), glint: svg('path', { fill: ROCK.glint }, body), fold: svg('path', { fill: ROCK.fold }, body), rim: svg('path', { class: 'rim' }, g), trail: svg('path', { class: 'trail' }, g), tent: svg('g', { class: 'tent' }, g), flag: document.createElement('div') };
      svg('path', { d: 'M-11 1L0 -15L11 1Z', fill: '#fff6e6' }, n.tent); svg('path', { d: 'M0 -15L11 1H4Z', fill: '#e2c9a4' }, n.tent); svg('path', { d: 'M-3.500 1L0 -7L3.500 1Z', fill: '#2b100b' }, n.tent);
      Object.assign(n.flag, { className: 'flag', tabIndex: 0, id: 'f-' + c.id, innerHTML: '<b dir="ltr"></b>' }); n.flag.dataset.c = c.id;
      n.flag.setAttribute('role', 'slider'); n.flag.setAttribute('aria-orientation', 'vertical');
      nodes.set(c.id, n);
    }
    // Higher mountains stand behind lower ones
    [...to.courses].sort((a, b) => b.max - a.max).forEach(c => hills.append(nodes.get(c.id).g));
    to.courses.forEach((c, i) => { const n = nodes.get(c.id); if (el.flags.children[i] !== n.flag) el.flags.insertBefore(n.flag, el.flags.children[i] || null); });
  }

  function draw() {
    const base = G.full + 2, light = to.rtl ? -1 : 1, w = G.half * 1.25;
    to.courses.forEach((c, i) => {
      const n = nodes.get(c.id), v = now.get(c.id), x = X(i), top = Math.min(Y(v.max), base - 14), m = mountain({ x, half: G.half, top, base, seed: c.id, light }), d = path(m.outline);
      const camp = clamp(Y(v.got), top, base), flag = clamp(Y(v.to), top, base);
      const band = (r, a, b) => { r.setAttribute('x', x - w); r.setAttribute('width', w * 2); r.setAttribute('y', a); r.setAttribute('height', Math.max(0, b - a)); };
      n.clip.setAttribute('d', d); n.rim.setAttribute('d', d); n.shade.setAttribute('d', path(m.shade)); n.glint.setAttribute('d', path(m.glint)); n.fold.setAttribute('d', path(m.fold));
      band(n.open, top - 2, base); band(n.need, flag, Math.max(flag, camp)); band(n.earned, camp, base);
      n.lines.setAttribute('d', c.mins.map(k => `M${x - w} ${Y(k).toFixed(1)}h${w * 2}`).join(''));
      const way = camp - flag > 7 ? trail({ x, from: camp - 3, to: flag, width: m.width, light }) : null;
      n.trail.setAttribute('d', way ? path(way, false) : '');
      n.tent.setAttribute('transform', `translate(${(way ? way[0][0] : x - light * Math.min(m.width(camp) * .4, 30)).toFixed(1)} ${camp.toFixed(1)}) scale(${G.slim ? .8 : 1.15})`);
      n.tent.setAttribute('visibility', v.got > 0 ? 'visible' : 'hidden');
      n.flag.style.transform = `translate(${x.toFixed(1)}px,${flag.toFixed(1)}px)`;
    });
    const c = sky(air.light), h = el.sky.clientHeight, z = el.ridge.offsetTop, p = y => (y / h * 100).toFixed(1) + '%';
    el.sky.style.background = `linear-gradient(${c[0]},${c[1]} ${p(z)},${c[2]} ${p(z + G.head + G.H * .3)},${c[3]} ${p(z + G.full * .8)})`;
    el.sun.style.transform = `translateY(${(air.sink * el.sun.offsetHeight * .42).toFixed(1)}px)`;
    el.sky.style.setProperty('--dark', clamp(1 - air.light * 1.5).toFixed(2)); el.sky.style.setProperty('--day', clamp((air.light - .82) / .18).toFixed(2));
  }

  /** `ms` is how long the move takes; `step` starts each course a little after the one before; `rise` brings them all up out of the sand. */
  function show(view, { ms = 420, step = 0, rise = false } = {}) {
    const first = !to, resized = first || view.rtl !== to.rtl || view.courses.length !== to.courses.length || String(view.mins) !== String(to.mins) || String(view.letters) !== String(to.letters);
    to = view; sync(); if (resized) measure();
    for (const c of to.courses) { const n = nodes.get(c.id); n.g.classList.toggle('on', c.id === to.on); n.flag.classList.toggle('on', c.id === to.on); n.flag.classList.toggle('sure', c.sure); n.flag.classList.toggle('lock', !!c.lock); n.flag.firstElementChild.textContent = c.letter; }
    cancelAnimationFrame(raf);
    if (first || calm.matches) ms = 0;
    const start = new Map(to.courses.map(c => [c.id, { ...((!rise && now.get(c.id)) || { got: 0, max: 0, to: 0 }) }])), was = rise ? { light: 0, sink: 1 } : { ...air }, t0 = performance.now(), end = ms + step * to.courses.length;
    const at = t => {
      const f = k => ms ? 1 - (1 - clamp((t - k) / ms)) ** 3 : 1;
      to.courses.forEach((c, i) => { const s = start.get(c.id), e = f(i * step); now.set(c.id, { got: mix(s.got, c.got, e), max: mix(s.max, c.max, e), to: mix(s.to, c.to, e) }); });
      const e = ms ? 1 - (1 - clamp(t / end)) ** 2 : 1; air.light = first ? to.light : mix(was.light, to.light, e); air.sink = first ? to.sink : mix(was.sink, to.sink, e);
      draw();
    };
    if (!ms) return at(0);
    const tick = t => { at(Math.max(0, t - t0)); if (t - t0 < end) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }

  new ResizeObserver(() => { if (to) { measure(); draw(); } }).observe(el.range);
  return {
    show,
    flag: id => nodes.get(id)?.flag,
    /** The total at a height on the screen, and where a course's flag stands. */
    total: y => unlift(clamp(1 - (y - el.zone.getBoundingClientRect().top - G.head) / G.H), to.foot),
    footOfFlag: id => el.zone.getBoundingClientRect().top + Y(now.get(id).to),
    courseAt: x => { const r = el.inner.getBoundingClientRect(), a = to.rtl ? r.right - x : x - r.left; return to.courses[clamp(Math.floor((a - G.gut) / G.col), 0, to.courses.length - 1)]?.id; },
  };
}

/** The climb over several semesters, as an SVG string. `points` holds the GPA now and after each semester. */
export function longClimb({ width, height, points, goal, reach, rtl, text }) {
  const slim = width < 560, a = slim ? 26 : 60, z = slim ? 26 : 60, foot = height - 38, n = points.length - 1, lo = Math.min(...points, goal), hi = Math.max(...points, goal), span = Math.max(hi - lo, .05);
  const X = i => { const x = a + (width - a - z) * i / n; return rtl ? width - x : x; }, Y = v => 74 + (foot - 74 - height * .2) * (1 - (v - lo) / span);
  const top = points.map((v, i) => [X(i), Y(v)]), edge = [[rtl ? width : 0, Y(points[0]) + 26], ...top, [rtl ? 0 : width, Y(points[n]) + 8]], g = Y(goal).toFixed(1), every = (width - a - z) / n < 30 ? 2 : 1, wide = 26 + [...text.now].reduce((s, c) => s + (c > '\u2e80' ? 15 : 8.6), 0);
  const r = random('climb'), dots = [...Array(Math.round(width / 16))].map(() => `<circle cx="${(r() * width).toFixed(1)}" cy="${(r() * foot * .8).toFixed(1)}" r="${(.6 + r() * 1.2).toFixed(1)}" opacity="${(.25 + r() * .6).toFixed(2)}"/>`).join('');
  const label = (i, s, big) => { const x = clamp(X(i), 36, width - 36); return `<text x="${x}" y="${(Y(points[i]) - (big ? 58 : 24)).toFixed(1)}" text-anchor="middle" class="${big ? 'big' : ''}">${s}</text>`; };
  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${text.alt}">
  <g fill="#fff">${dots}</g>
  <path d="${path([[rtl ? width : 0, foot], ...edge, [rtl ? 0 : width, foot]])}" fill="#2f6cab"/><path d="${wave(width, foot - height * .19, foot, 'near')}" fill="#245890"/><path d="${wave(width, foot - height * .08, foot, 'nearer')}" fill="#1a4677"/>
  <path d="M0 ${g}H${width}" stroke="#ffd24a" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/>
  <path d="${path(top, false)}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>
  ${top.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i ? 5 : 8}" fill="${i && i >= reach && reach ? '#ffd24a' : '#fff'}"/>`).join('')}
  ${reach ? `<g transform="translate(${X(reach)} ${Y(points[reach])})"><path d="M0 0V-48" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M0 -48h${rtl ? -30 : 30}l${rtl ? 7 : -7} 9l${rtl ? -7 : 7} 9H0Z" fill="#ffd24a"/></g>` : ''}
  ${label(0, text.points[0])}${reach ? label(reach, text.points[reach], true) : label(n, text.points[n])}
  <rect y="${foot}" width="${width}" height="${height - foot}" fill="#0a2447"/>
  ${top.map((p, i) => (i && i % every) || (i && (rtl ? width - p[0] : p[0]) < wide) ? '' : `<text x="${i ? p[0].toFixed(1) : rtl ? width - 12 : 12}" y="${foot + 25}" text-anchor="${i ? 'middle' : 'start'}" class="tick">${i ? text.ticks[i] : text.now}</text>`).join('')}</svg>`;
}
