import { bestReachable, climb, cumulative, fromParts, gradeMin, needFor, nextMove, passIndex, plan, required, semester, semestersTo } from './core.js';
import { LANGS, esc, guess, speaker } from './i18n.js';
import { SCALES } from './scales.js';
import { clamp, createScene, lift, longClimb } from './scene.js';
import { poster } from './poster.js';

const $ = s => document.querySelector(s), KEY = 'kam-ahtaj-2';
/* Reads 12.5, 12,5 and Arabic or Persian digits; null when it isn't a number */
const num = s => { const v = String(s).trim().replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[,٫،]/g, '.'); return v === '' || isNaN(v) ? null : +v; };
const uid = () => Math.random().toString(36).slice(2, 8);
const course = (n = '', h = 3, got = 0, of = 0, t = 1) => ({ id: uid(), n, h, got, of, t, curve: 0, lock: false, parts: [] });
const farFor = max => ({ goal: Math.round(max * 17.5) / 20, load: 15, avg: Math.round(max * 18.75) / 20 });
const example = lang => ({ lang, scale: 'sa-4', mins: null, ph: 62, pg: 3.21, goal: 3.25, floor: null, demo: true, sel: null, far: farFor(4), cs: [[3, 54, 60, 3], [4, 49, 60, 4], [3, 56, 60, 2], [3, 58, 60, 1], [3, 44, 50, 3]].map((a, i) => course(speaker(lang).words.demo[i], ...a)) });

let S = example(guess(navigator.languages || [navigator.language || 'en'])), say = speaker(S.lang), scene, host = {}, undo = null, note = null, timer;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage is off: carry on in memory */ } };
const scale = () => { const s = SCALES.find(x => x.id === S.scale) || SCALES[0]; return S.mins?.length === s.grades.length ? { ...s, grades: s.grades.map((g, i) => ({ ...g, min: S.mins[i] })) } : s; };
const name = c => c.n.trim() || say.text('course', { n: S.cs.indexOf(c) + 1 });
/* The target, or the best grade left when the target has slipped out of reach */
const aim = (sc, c) => Math.max(c.t, bestReachable(sc, c));
const aimed = sc => S.cs.map(c => ({ ...c, t: aim(sc, c) }));
const lowest = sc => S.floor ?? passIndex(sc);
const chosen = () => S.cs.find(c => c.id === S.sel) || S.cs[0];
const toast = key => { const e = $('#toast'); e.textContent = say.text(key); e.hidden = false; clearTimeout(timer); timer = setTimeout(() => e.hidden = true, 3200); };
const copy = s => (navigator.clipboard?.writeText(s) ?? Promise.reject()).then(() => toast('copied'), () => toast('noCopy'));
const changed = () => { undo = note = null; };
/* On GitHub Pages the address itself says which repository this is */
const repo = () => { const m = location.hostname.match(/^(.+)\.github\.io$/), p = location.pathname.split('/')[1]; return m && p && !p.includes('.') ? `https://github.com/${m[1]}/${p}` : ''; };

/* A long word gets smaller type before it has to break */
const ruler = document.createElement('canvas').getContext('2d');
function fit(b) {
  const room = b.parentElement.clientWidth - 6, key = `${b.textContent}|${room}`;
  if (b.dataset.fit === key) return;
  b.dataset.fit = key; b.style.fontSize = '';
  const s = getComputedStyle(b), size = parseFloat(s.fontSize); ruler.font = `${s.fontWeight} ${size}px ${s.fontFamily}`;
  const widest = /[\u2e80-\u9fff]/.test(b.textContent) ? 0 : Math.max(...b.textContent.split(/\s+/).map(w => ruler.measureText(w).width));
  if (widest > room) b.style.fontSize = `${size * Math.max(.76, room / widest)}px`;
}
const refit = () => document.querySelectorAll('#feet b').forEach(b => { delete b.dataset.fit; fit(b); });

/* ---- Numbers: runs on every change and never rewrites a field someone is typing in ---- */
let view;
function out(move) {
  const sc = scale(), cs = aimed(sc), G = sc.grades, ph = S.ph || 0, pg = S.pg || 0, last = G.length - 1;
  const sem = semester(sc, cs), cum = cumulative(ph, pg, sem), high = S.goal > sc.max || S.pg > sc.max, goal = !high && S.goal ? S.goal : null;
  const gap = goal !== null && cum !== null ? goal - cum : null, met = gap !== null && gap <= 1e-9, worst = cumulative(ph, pg, semester(sc, cs, cs.map(() => last)));
  const near = gap === null ? .7 : met ? 1 : clamp((cum - worst) / (goal - worst));

  const gpa = cum === null ? '–' : say.gpa(cum);
  $('#gpa').textContent = gpa; $('#sun').classList.toggle('long', gpa.length > 4);
  $('#ring').hidden = goal === null; $('#goalTag').textContent = goal === null ? '' : say.gpa(goal);
  $('#gap').innerHTML = high ? say.html('tooHigh', { max: say.gpa(sc.max) }) : goal === null ? say.html('noGoal') : gap === null ? '' : met ? say.html('there', { goal: say.gpa(goal) }) : say.html('short', { gap: say.gpa(Math.max(.01, goal - Math.round(cum * 100) / 100)), goal: say.gpa(goal) });
  const rq = goal === null ? null : required(sc, ph, pg, sem.hours, goal), have = sem.gpa === null ? '' : say.gpa(sem.gpa);
  $('#req').innerHTML = !have ? '' : rq?.status === 'need' ? say.html('needHave', { need: say.gpa(Math.ceil(rq.gpa * 100 - 1e-6) / 100), have }) : [rq && say.html(rq.status === 'no' ? 'noWay' : 'anyWay'), say.html('have', { have })].filter(Boolean).join(' ');

  $('#find').innerHTML = `<span>${say.html('find', { goal: goal === null ? '…' : say.gpa(goal) })}</span>`;
  $('#find').disabled = goal === null || !sem.hours; $('#undo').hidden = !undo; $('#note').innerHTML = note ? note() : '';
  const mv = nextMove(sc, cs, { prevHours: ph }), tip = $('#tip'); tip.hidden = !mv;
  if (mv) {
    const v = { course: name(S.cs[mv.course]), grade: G[mv.to].g, marks: say.count('marksN', mv.extra), gain: mv.gain < .005 ? say.num(Math.round(mv.gain * 1000) / 1000) : say.gpa(mv.gain) };
    $('#tipT').innerHTML = say.html(mv.extra <= 0 ? 'moveFree' : 'move', v); tip.dataset.c = S.cs[mv.course].id; tip.dataset.k = mv.to;
  }

  view = {
    rtl: say.dir === 'rtl', foot: clamp(G[passIndex(sc)].min - 10, 20, 70), mins: G.slice(0, -1).map(g => g.min), letters: G.slice(0, -1).map(g => g.g), light: met ? 1 : gap === null ? .5 : near ** 2 * .8, sink: met || gap === null ? 0 : Math.sqrt(1 - near), on: chosen().id,
    courses: S.cs.map((c, i) => ({ id: c.id, got: c.got, max: c.got + 100 - c.of, to: gradeMin(sc, cs[i].t, c), mins: G.slice(0, -1).map((_, k) => gradeMin(sc, k, c)), letter: G[cs[i].t].g, sure: needFor(sc, cs[i].t, c).status === 'safe', lock: c.lock })),
  };
  scene.show(view, move);

  S.cs.forEach((c, i) => {
    const k = cs[i].t, r = needFor(sc, k, c), li = $(`#feet [data-c="${c.id}"]`), f = scene.flag(c.id), words = r.status === 'safe' ? say.text('saySafe', { grade: G[k].g }) : say.text('say', { grade: G[k].g, marks: say.num(r.marks), rest: say.num(r.rest) });
    li.querySelector('b').textContent = name(c); fit(li.querySelector('b')); li.setAttribute('aria-pressed', c.id === chosen().id);
    li.querySelector('.nd').innerHTML = r.status === 'safe' ? `<strong class="ok">${say.html('safe')}</strong>` : `<strong>${say.num(r.marks)}</strong><small>${say.html('of', { rest: say.num(r.rest) })}</small>`;
    f.setAttribute('aria-label', say.text('target', { course: name(c) })); f.setAttribute('aria-valuemin', 0); f.setAttribute('aria-valuemax', last); f.setAttribute('aria-valuenow', last - k); f.setAttribute('aria-valuetext', words);
    if (c !== chosen()) return;
    $('#tg').textContent = G[k].g; $('#tn').textContent = words; $('#up').disabled = k <= bestReachable(sc, c); $('#dn').disabled = k >= last;
    $('#cap').innerHTML = k > c.t ? say.html('capped', { grade: G[c.t].g }) : '';
  });
  far(sc, ph + sem.hours, cum); save();
}

/* ---- The semesters after this one ---- */
function far(sc, hours, gpa) {
  const f = S.far, box = $('#climb'), ok = f.goal > 0 && f.load > 0 && f.avg > 0 && f.goal <= sc.max && f.avg <= sc.max && gpa !== null, MANY = 12;
  const n = ok ? semestersTo({ hours, gpa, goal: f.goal, load: f.load, avg: f.avg }) : null, show = n === null || n === 0 ? 6 : Math.min(MANY, Math.max(4, n + 1)), pts = ok ? climb({ hours, gpa, load: f.load, avg: f.avg }, show) : [];
  $('#farOut').innerHTML = !ok ? (f.goal > sc.max || f.avg > sc.max ? say.html('tooHigh', { max: say.gpa(sc.max) }) : '') : n === 0 ? say.html('farNow') : n === null ? say.html('farNever', { goal: say.gpa(f.goal) }) : n > MANY ? say.html('farLong', { semesters: say.count('semestersN', MANY) }) : say.html('farIn', { semesters: say.count('semestersN', n), gpa: say.gpa(pts[n]) });
  box.innerHTML = ok ? longClimb({ width: box.clientWidth || 340, height: (box.clientWidth || 340) < 560 ? 250 : 330, points: pts, goal: f.goal, reach: n && n <= MANY ? n : 0, rtl: say.dir === 'rtl', text: { alt: esc($('#farOut').textContent), now: say.html('now').replace(/<\/?bdi>/g, ''), points: pts.map(say.gpa), ticks: pts.map((_, i) => say.num(i)) } }) : '';
  const steps = ok ? [...new Set([.25, .5, .75, 1].map(k => Math.min(sc.max, Math.ceil((f.goal + (sc.max - f.goal) * k) * 20 - 1e-6) / 20)))].filter(a => a > f.goal) : [], took = steps.map(a => semestersTo({ hours, gpa, goal: f.goal, load: f.load, avg: a })), top = Math.max(1, ...took.filter(Boolean));
  $('#what').hidden = !steps.length || n === 0;
  $('#rates').innerHTML = steps.map((a, i) => `<li><button type="button" data-v="${a}" aria-pressed="${Math.abs(a - f.avg) < 1e-9}"><b><bdi>${say.gpa(a)}</bdi></b><i style="width:${Math.max(4, took[i] / top * 100)}%"></i><span>${took[i] ? esc(say.count('semestersN', took[i])) : '–'}</span></button></li>`).join('');
}

/* ---- Structure: runs when courses, language or scale change ---- */
const DEC = 'inputmode="decimal" autocomplete="off"';
function feet() { $('#feet').innerHTML = S.cs.map(c => `<li><button type="button" data-c="${c.id}"><b></b><span class="nd"></span></button></li>`).join(''); }
function card() {
  const c = chosen(), w = k => say.html(k), own = c.parts.length > 0, field = (id, k, label, v, x = DEC) => `<label>${w(label)}<input id="${id}" data-k="${k}" value="${esc(v)}" ${x}></label>`;
  $('#card').innerHTML = `<label class="nm"><span class="sr">${w('name')}</span><input id="n" data-k="n" value="${esc(c.n)}" placeholder="${esc(name(c))}" maxlength="40" autocomplete="off"></label>
  <div class="aim"><button type="button" id="dn" data-a="dn" aria-label="${w('down')}">−</button><strong id="tg" dir="ltr"></strong><button type="button" id="up" data-a="up" aria-label="${w('up')}">+</button><p><span id="tn"></span> <em id="cap"></em></p></div>
  <label class="sw"><input type="checkbox" id="lk" data-k="lock" ${c.lock ? 'checked' : ''}><i></i>${w('lock')}</label>
  <div class="fs"><label>${w('hours')}<select id="h" data-k="h">${[...Array(13)].map((_, h) => `<option value="${h}" ${h === c.h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>${field('u', 'curve', 'curve', say.num(c.curve))}${field('g', 'got', 'got', say.num(c.got), DEC + (own ? ' readonly' : ''))}${field('o', 'of', 'outOf', say.num(c.of), DEC + (own ? ' readonly' : ''))}</div>
  <div class="pts"><h3>${w('parts')}</h3><p>${w('partsT')}</p>${own ? `<div class="pt hd" aria-hidden="true"><span>${w('part')}</span><span>${w('mark')}</span><span>${w('outOf')}</span><span>${w('weight')}</span></div>` : ''}
  ${c.parts.map((x, j) => `<div class="pt" data-p="${j}">${[['n', 'part', x.n, 'maxlength="30" autocomplete="off"'], ['got', 'mark', x.got, DEC], ['out', 'outOf', x.out, DEC], ['weight', 'weight', x.weight, DEC]].map(([k, l, v, a]) => `<input id="p${j}${k}" data-p="${k}" aria-label="${w(l)}" value="${v == null ? '' : esc(k === 'n' ? v : say.num(v))}" ${a}>`).join('')}<button type="button" data-a="pdel" data-j="${j}" aria-label="${w('delPart')}">×</button></div>`).join('')}
  <p class="err" id="err" role="alert"></p><div class="row"><button type="button" class="btn o" id="padd" data-a="padd">${w('addPart')}</button>${S.cs.length > 1 ? `<button type="button" class="btn t" data-a="del">${w('del')}</button>` : ''}</div></div>`;
}
/* Puts the fields into a sentence wherever this language wants them, and keeps punctuation beside its field */
function sentence(el, key, fields) {
  const bits = say.words[key].split(/(\{\w+\})/), nodes = [];
  for (let i = 0; i < bits.length; i++) {
    const f = bits[i][0] === '{' && fields[bits[i].slice(1, -1)];
    if (!f) { nodes.push(bits[i]); continue; }
    const mark = (bits[i + 1] || '').match(/^[\s\u00a0]*[.,;:?!؟،۔。，？、]+/)?.[0] || '';
    if (mark) bits[i + 1] = bits[i + 1].slice(mark.length);
    const s = document.createElement('span'); s.className = 'nb'; s.append(f, mark); nodes.push(s);
  }
  el.replaceChildren(...nodes);
}
const F = {};
function words() {
  const s = scale(), base = SCALES.find(x => x.id === s.id), region = (() => { try { const d = new Intl.DisplayNames([say.locale], { type: 'region' }); return c => d.of(c); } catch { return c => c; } })(), label = x => x[S.lang] || x.en;
  document.documentElement.lang = S.lang; document.documentElement.dir = say.dir; document.title = say.text('title');
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = say.text(e.dataset.t)); document.querySelectorAll('[data-l]').forEach(e => e.setAttribute('aria-label', say.text(e.dataset.l)));
  sentence($('#hero'), 'hero', { hours: F.ph, gpa: F.pg, goal: F.goal }); sentence($('#far'), 'far', { load: F.load, avg: F.avg, goal: F.fgoal });
  for (const [e, v] of [[F.ph, S.ph], [F.pg, S.pg], [F.goal, S.goal], [F.load, S.far.load], [F.avg, S.far.avg], [F.fgoal, S.far.goal]]) e.value = v == null ? '' : say.num(v);
  $('#lang').innerHTML = LANGS.map(l => `<option value="${l.code}" lang="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${l.name}</option>`).join('');
  $('#eg').hidden = !S.demo; $('#paste').placeholder = say.text('paste');
  const lands = [...new Set(SCALES.map(x => x.country))];
  $('#scale').innerHTML = lands.map(l => `<optgroup label="${esc(region(l))}">${SCALES.filter(x => x.country === l).map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${esc(label(x.name))}</option>`).join('')}</optgroup>`).join('');
  $('#src').innerHTML = `${say.html('source')}: ${base.sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(label(x.name))}</a>`).join(S.lang === 'zh' ? '、' : say.dir === 'rtl' ? '، ' : ', ')}`;
  $('#examples').hidden = base.fixed; $('#merr').textContent = '';
  $('#mins').innerHTML = s.grades.slice(0, -1).map((g, i) => `<label><span dir="ltr">${g.g}</span><input id="m${i}" value="${say.num(g.min)}" ${DEC}></label>`).join('');
  $('#floor').innerHTML = s.grades.slice(0, -1).map((g, i) => `<option value="${i}" ${i === lowest(s) ? 'selected' : ''}>${g.g}</option>`).join('');
  const r = repo(); $('#repo').hidden = !r; if (r) $('#repo').href = r;
  feet(); card(); out({ ms: 0 });
}
const redo = focus => { feet(); card(); out(); if (focus) document.getElementById(focus)?.focus({ preventScroll: true }); };

/* ---- Changes ---- */
function select(id, focus) { if (id && id !== chosen().id) { S.sel = id; card(); out(); } if (focus) document.getElementById(focus)?.focus({ preventScroll: true }); }
function step(c, by) { const sc = scale(), k = clamp(aim(sc, c) + by, bestReachable(sc, c), sc.grades.length - 1); if (k !== c.t) { c.t = k; changed(); } out(); }
function typed(e) {
  const c = chosen(), d = e.target.dataset, v = num(e.target.value), err = $('#err');
  if (d.p) {
    const p = c.parts[+e.target.parentElement.dataset.p]; p[d.p] = d.p === 'n' ? e.target.value : v;
    const r = fromParts(c.parts), bad = r.of > 100 || c.parts.some(x => x.got < 0 || (x.out > 0 && x.got > x.out));
    err.textContent = bad ? say.text('badParts') : ''; if (!bad) { Object.assign(c, r); $('#g').value = say.num(r.got); $('#o').value = say.num(r.of); }
  } else if (d.k === 'n') c.n = e.target.value;
  else if (d.k === 'h') c.h = +e.target.value;
  else if (d.k === 'lock') { c.lock = e.target.checked; c.t = aim(scale(), c); }
  else if (d.k === 'curve') { if (v !== null && Math.abs(v) <= 50) c.curve = v; }
  else { const g = num($('#g').value), o = num($('#o').value), bad = o === null || o < 0 || o > 100 ? 'badOf' : g === null || g < 0 || g > o ? 'badGot' : ''; err.textContent = bad ? say.text(bad) : ''; if (!bad) { c.got = g; c.of = o; } }
  changed(); out();
}
function pressed(e) {
  const a = e.target.closest('[data-a]')?.dataset, c = chosen(); if (!a) return;
  if (a.a === 'up') step(c, -1);
  if (a.a === 'dn') step(c, 1);
  if (a.a === 'padd') { c.parts.push({ n: '', got: null, out: null, weight: null }); redo(`p${c.parts.length - 1}n`); }
  if (a.a === 'pdel') { c.parts.splice(+a.j, 1); if (c.parts.length) { const r = fromParts(c.parts); if (r.of <= 100) Object.assign(c, r); } changed(); redo('padd'); }
  if (a.a === 'del') { const i = S.cs.indexOf(c); S.cs.splice(i, 1); S.sel = S.cs[Math.max(0, i - 1)].id; changed(); redo('n'); }
}
const summary = () => { const sc = scale(); return [say.text('plan', { goal: S.goal ? say.gpa(S.goal) : '…' }), ...S.cs.map(c => { const k = aim(sc, c), r = needFor(sc, k, c); return `${name(c)}: ${r.status === 'safe' ? say.text('saySafe', { grade: sc.grades[k].g }) : say.text('say', { grade: sc.grades[k].g, marks: say.num(r.marks), rest: say.num(r.rest) })}`; }), say.text('result', { gpa: $('#gpa').textContent })].join('\n'); };
async function picture() {
  const sc = scale(), b = $('#pic'); b.disabled = true;
  try {
    const blob = await poster({ view, title: say.text('plan', { goal: S.goal ? say.gpa(S.goal) : '…' }), gpa: $('#gpa').textContent, goal: $('#goalTag').textContent, foot: [say.text('brand'), repo() && location.host + location.pathname].filter(Boolean).join('  ·  '),
      courses: S.cs.map(c => { const r = needFor(sc, aim(sc, c), c); return r.status === 'safe' ? { name: name(c), need: say.text('safe'), rest: '' } : { name: name(c), need: say.num(r.marks), rest: say.text('of', { rest: say.num(r.rest) }) }; }) });
    const file = new File([blob], 'kam-ahtaj.png', { type: 'image/png' }), img = $('#shot');
    URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(blob); img.alt = summary();
    $('#share').hidden = host.save || !navigator.canShare?.({ files: [file] });
    $('#share').onclick = () => navigator.share({ files: [file] }).catch(() => {});
    $('#keep').onclick = () => host.save ? host.save(blob, file.name) : Object.assign(document.createElement('a'), { href: img.src, download: file.name }).click();
    $('#box').showModal();
  } finally { b.disabled = false; }
}
/* Accepts only what the page itself could have saved */
function valid(v) {
  if (!v || !Array.isArray(v.cs) || !v.cs.length || v.cs.length > 40) return null;
  const n = (x, d, a = 0, z = 100) => typeof x === 'number' && x >= a && x <= z ? x : d, s = SCALES.find(x => x.id === v.scale) || SCALES[0], len = s.grades.length, f = farFor(s.max);
  return { lang: LANGS.some(l => l.code === v.lang) ? v.lang : S.lang, scale: s.id, mins: Array.isArray(v.mins) && v.mins.length === len && v.mins.every(x => typeof x === 'number') ? v.mins : null, ph: n(v.ph, null, 0, 400), pg: n(v.pg, null, 0, 20), goal: n(v.goal, null, 0, 20), floor: typeof v.floor === 'number' ? Math.round(n(v.floor, passIndex(s), 0, len - 2)) : null, demo: !!v.demo, sel: null,
    far: { goal: n(v.far?.goal, f.goal, 0, s.max), load: n(v.far?.load, f.load, 0, 60), avg: n(v.far?.avg, f.avg, 0, s.max) },
    cs: v.cs.map(c => { const of = n(c.of, 0); return { id: uid(), n: String(c.n ?? '').slice(0, 40), h: Math.round(n(c.h, 3, 0, 12)), of, got: n(c.got, 0, 0, of), t: Math.round(n(c.t, 1, 0, len - 1)), curve: n(c.curve, 0, -50, 50), lock: !!c.lock, parts: (Array.isArray(c.parts) ? c.parts : []).slice(0, 30).map(p => ({ n: String(p.n ?? '').slice(0, 30), got: n(p.got, null, 0, 1000), out: n(p.out, null, 0, 1000), weight: n(p.weight, null) })) }; }) };
}

/** `data` puts back a state kept elsewhere. `options.save(blob, name)` replaces the browser's own download. */
export function start(data, options = {}) {
  host = options;
  for (const id of ['ph', 'pg', 'goal', 'load', 'avg', 'fgoal']) F[id] = document.getElementById(id);
  try { S = valid(JSON.parse(localStorage.getItem(KEY))) || S; } catch { /* unreadable: keep the example */ }
  if (data?.cs) S = { ...S, ...data };
  // A link can open in one language: ?lang=fr
  const asked = new URLSearchParams(location.search).get('lang');
  if (LANGS.some(l => l.code === asked)) { S.lang = asked; if (S.demo) S.cs.forEach((c, i) => { if (LANGS.some(l => l.text.demo.includes(c.n))) c.n = speaker(asked).words.demo[i] || c.n; }); try { history.replaceState(null, '', location.pathname); } catch { /* not allowed here */ } }
  say = speaker(S.lang);
  const E = id => document.getElementById(id), zone = E('zone'), flags = E('flags');
  scene = createScene({ sky: E('sky'), stars: E('stars'), sun: E('sun'), ridge: E('ridge'), range: E('range'), inner: E('inner'), zone, art: E('art'), flags, cliff: E('cliff') });
  words(); out({ ms: 800, step: 90, rise: true });

  const typedIn = (id, max, set) => F[id].oninput = e => { const v = num(e.target.value); set(v === null || v < 0 || v > max ? null : v); out(); };
  typedIn('ph', 400, v => { S.ph = v; changed(); }); typedIn('pg', 99, v => { S.pg = v; changed(); }); typedIn('goal', 99, v => { S.goal = v; changed(); });
  typedIn('load', 60, v => S.far.load = v); typedIn('avg', 99, v => S.far.avg = v); typedIn('fgoal', 99, v => S.far.goal = v);

  $('#lang').onchange = e => { const was = say.words.demo; S.lang = e.target.value; say = speaker(S.lang); if (S.demo) S.cs.forEach(c => { const i = was.indexOf(c.n); if (i >= 0) c.n = say.words.demo[i]; }); words(); $('#lang').focus(); };
  $('#find').onclick = () => {
    const sc = scale(), r = plan(sc, aimed(sc), { prevHours: S.ph || 0, prevGpa: S.pg || 0, goal: S.goal, floor: lowest(sc) }), old = S.cs.map(c => [c, c.t]), goal = S.goal;
    S.cs.forEach((c, i) => c.t = r.picks[i]); undo = old;
    note = r.status === 'no' ? () => say.html('foundNo', { goal: say.gpa(goal), gpa: say.gpa(r.gpa) }) : r.marks === 0 ? () => say.html('foundFree') : () => say.html('found', { share: say.share(r.peak), marks: say.count('marksN', r.marks) });
    out({ ms: 700, step: 90 });
  };
  $('#undo').onclick = () => { undo.forEach(([c, t]) => c.t = t); changed(); out({ ms: 500, step: 40 }); $('#find').focus(); };
  $('#floor').onchange = e => { S.floor = +e.target.value; changed(); out(); };
  $('#take').onclick = () => { const c = S.cs.find(x => x.id === $('#tip').dataset.c); c.t = +$('#tip').dataset.k; changed(); if (c === chosen()) out(); else select(c.id); };

  let held = null;
  flags.onpointerdown = e => { const f = e.target.closest('.flag'); if (!f || e.button) return; e.preventDefault(); f.focus({ preventScroll: true }); select(f.dataset.c); f.setPointerCapture(e.pointerId); f.classList.add('drag'); held = { f, c: chosen(), by: e.clientY - scene.footOfFlag(f.dataset.c) }; };
  flags.onpointermove = e => {
    if (!held) return;
    const sc = scale(), foot = view.foot, at = lift(scene.total(e.clientY - held.by), foot), top = bestReachable(sc, held.c); let k = top, near = 9;
    sc.grades.forEach((_, i) => { const d = Math.abs(lift(gradeMin(sc, i, held.c), foot) - at); if (i >= top && d < near) { near = d; k = i; } });
    if (k !== held.c.t) { held.c.t = k; changed(); out({ ms: 160 }); }
  };
  flags.onpointerup = flags.onpointercancel = () => { held?.f.classList.remove('drag'); held = null; };
  flags.onkeydown = e => { const f = e.target.closest('.flag'), by = { ArrowUp: -1, ArrowDown: 1, Home: 99, End: -99 }[e.key]; if (f && by) { e.preventDefault(); select(f.dataset.c); step(chosen(), by); } };
  flags.addEventListener('focusin', e => { const f = e.target.closest('.flag'); if (f && !held) select(f.dataset.c); });
  zone.onclick = e => { if (!e.target.closest('.flag')) select(scene.courseAt(e.clientX)); };
  $('#feet').onclick = e => { const b = e.target.closest('[data-c]'); if (b) select(b.dataset.c); };

  $('#card').oninput = typed; $('#card').onclick = pressed;
  $('#add').onclick = () => { const c = course(); S.cs.push(c); S.sel = c.id; changed(); redo('n'); };
  $('#wipe').onclick = () => { const c = course(); S = { ...S, ph: null, pg: null, goal: null, demo: false, cs: [c], sel: c.id }; changed(); words(); F.ph.focus(); };
  $('#copy').onclick = () => copy(summary()); $('#pic').onclick = picture; $('#shut').onclick = () => $('#box').close(); $('#box').onclick = e => { if (e.target === $('#box')) $('#box').close(); };
  $('#rates').onclick = e => { const v = e.target.closest('[data-v]')?.dataset.v; if (v) { S.far.avg = +v; F.avg.value = say.num(S.far.avg); out(); $(`#rates [data-v="${v}"]`)?.focus(); } };
  $('#scale').onchange = e => {
    const a = scale(), z = SCALES.find(x => x.id === e.target.value), to = g => { const same = z.grades.findIndex(x => x.g === g.g); return same >= 0 ? same : z.grades.findIndex(x => x.min <= g.min); };
    S.cs.forEach(c => c.t = to(a.grades[c.t])); S.scale = z.id; S.mins = S.floor = null; if (z.max !== a.max) { S.far = farFor(z.max); if (S.demo) { S.pg = Math.round(S.pg / a.max * z.max * 100) / 100; S.goal = Math.round(S.goal / a.max * z.max * 100) / 100; } }
    changed(); words(); $('#scale').focus();
  };
  $('#mins').oninput = () => { const v = [...document.querySelectorAll('#mins input')].map(x => num(x.value)), ok = v.every((x, i) => x !== null && x > 0 && x <= 100 && (!i || x < v[i - 1])); $('#merr').textContent = ok ? '' : say.text('badMins'); if (ok) { S.mins = [...v, 0]; changed(); out(); } };
  $('#reset').onclick = () => { S.mins = null; changed(); words(); };
  $('#save').onclick = () => copy(JSON.stringify(S));
  $('#restore').onclick = () => { let v = null; try { v = valid(JSON.parse($('#paste').value)); } catch { /* not JSON */ } $('#lerr').textContent = v ? '' : say.text('badData'); if (v) { S = v; say = speaker(S.lang); changed(); $('#paste').value = ''; words(); toast('restored'); } };
  new ResizeObserver(() => { const sc = scale(), sem = semester(sc, aimed(sc)); far(sc, (S.ph || 0) + sem.hours, cumulative(S.ph || 0, S.pg || 0, sem)); refit(); }).observe($('#climb'));
  document.fonts?.addEventListener?.('loadingdone', refit);
}
export const state = () => S;
