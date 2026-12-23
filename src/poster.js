/* The plan as a picture to share: the same scene, drawn on a canvas. */
import { ROCK, lift, mountain, path, random, sky, trail, wave } from './scene.js';

const W = 1080, H = 1350, DISPLAY = 'Changa, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif', BODY = 'Cairo, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

/** Splits text into at most `max` lines that fit, by words or, where there are no spaces, by characters. */
function lines(c, text, width, max) {
  const units = /\s/.test(text) ? text.split(/(?<=\s)/) : [...text], out = [''];
  for (const u of units) { if (out.at(-1) && c.measureText(out.at(-1) + u.trimEnd()).width > width) out.push(''); out[out.length - 1] += u; }
  if (out.length > max) { out.length = max; let s = out[max - 1].trimEnd(); while (s && c.measureText(s + '…').width > width) s = s.slice(0, -1); out[max - 1] = s + '…'; }
  return out.map(s => s.trim());
}

/** `view` is what the scene shows; every string arrives ready to draw. Resolves to a PNG blob. */
export async function poster({ view, title, gpa, goal, courses, foot }) {
  const all = [title, gpa, goal, foot, ...courses.flatMap(x => [x.name, x.need, x.rest])].join('');
  await Promise.all([document.fonts.load(`800 60px Changa`, all), document.fonts.load(`700 30px Cairo`, all)]).catch(() => {});
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = canvas.getContext('2d'), n = courses.length, rtl = view.rtl, light = rtl ? -1 : 1;
  const shape = (d, fill) => { c.fillStyle = fill; c.fill(new Path2D(d)); };
  const write = (s, x, y, font, fill, align = 'center') => { c.font = font; c.fillStyle = fill; c.textAlign = align; c.direction = rtl ? 'rtl' : 'ltr'; c.fillText(s, x, y); };
  const zone = { top: 640, base: 1000 }, colors = sky(view.light), g = c.createLinearGradient(0, 0, 0, zone.base);
  [0, .5, .68, .96].forEach((p, i) => g.addColorStop(p, colors[i])); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const r = random('poster'), dark = Math.max(0, 1 - view.light * 1.5);
  c.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { c.globalAlpha = dark * (.3 + r() * .7); c.beginPath(); c.arc(r() * W, r() * 640, 1 + r() * 2, 0, 7); c.fill(); } c.globalAlpha = 1;

  c.font = `800 62px ${DISPLAY}`;
  lines(c, title, W - 144, 2).forEach((s, i) => write(s, rtl ? W - 72 : 72, 118 + i * 74, `800 62px ${DISPLAY}`, '#fff', rtl ? 'right' : 'left'));

  const R = 150, mid = 388, sun = { x: W / 2, y: mid + view.sink * R * .84 };
  if (view.light >= 1) for (const [k, a] of [[1.32, .2], [1.16, .35]]) { c.globalAlpha = a; c.fillStyle = '#fff1b8'; c.beginPath(); c.arc(W / 2, mid, R * k, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(sun.x, sun.y, R, 0, 7); c.fill();
  if (goal) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.setLineDash([2, 15]); c.lineCap = 'round'; c.beginPath(); c.arc(W / 2, mid, R + 12, 0, 7); c.stroke(); c.setLineDash([]); }
  c.textBaseline = 'middle'; write(gpa, sun.x, sun.y + 6, `800 ${gpa.length > 4 ? 92 : 112}px ${DISPLAY}`, '#0d2c54');
  if (goal) { c.font = `800 34px ${DISPLAY}`; const w = c.measureText(goal).width + 40; c.fillStyle = '#fff'; c.beginPath(); c.roundRect ? c.roundRect(W / 2 - w / 2, mid - R - 40, w, 50, 25) : c.rect(W / 2 - w / 2, mid - R - 40, w, 50); c.fill(); write(goal, W / 2, mid - R - 13, `800 34px ${DISPLAY}`, '#0d2c54'); }
  c.textBaseline = 'alphabetic';

  const ridge = (seed, y, tall, fill) => { const q = random(seed), pts = [[0, zone.base]]; for (let i = 0; i <= 9; i++) pts.push([W * i / 9, y - (i % 2 ? tall : 0) * (.5 + q() * .6)]); shape(path([...pts, [W, zone.base]]), fill); };
  ridge('a', 830, 170, 'rgba(16,50,96,.24)'); ridge('b', 900, 130, 'rgba(16,50,96,.3)');

  const side = 40, col = (W - side * 2) / n, half = Math.min(col * .84, 330), Y = m => zone.top + (zone.base - zone.top) * (1 - lift(m, view.foot)), X = i => rtl ? W - side - col * (i + .5) : side + col * (i + .5), small = Math.min(1, Math.max(.52, col / 190));
  view.courses.map((v, i) => ({ v, i })).sort((a, b) => b.v.max - a.v.max).forEach(({ v, i }) => {
    const x = X(i), base = zone.base + 4, top = Math.min(Y(v.max), base - 14), m = mountain({ x, half, top, base, seed: v.id, light }), camp = Y(v.got), flag = Y(v.to), w = half * 1.25;
    c.save(); c.clip(new Path2D(path(m.outline)));
    c.fillStyle = ROCK.open; c.fillRect(x - w, top - 2, w * 2, base - top); c.fillStyle = ROCK.need; c.fillRect(x - w, flag, w * 2, Math.max(0, camp - flag)); c.fillStyle = ROCK.earned; c.fillRect(x - w, camp, w * 2, base - camp);
    c.strokeStyle = ROCK.line; c.lineWidth = 2; for (const k of v.mins) { c.beginPath(); c.moveTo(x - w, Y(k)); c.lineTo(x + w, Y(k)); c.stroke(); }
    shape(path(m.shade), ROCK.shade); shape(path(m.glint), ROCK.glint); shape(path(m.fold), ROCK.fold); c.restore();
    if (camp - flag > 10) { c.strokeStyle = '#fff'; c.lineWidth = 5 * small + 1; c.setLineDash([1, 13]); c.lineCap = 'round'; c.stroke(new Path2D(path(trail({ x, from: camp - 4, to: flag, width: m.width, light }), false))); c.setLineDash([]); }
  });
  view.courses.forEach((v, i) => {
    const x = X(i), y = Y(v.to), s = .7 + small * .5, d = light, fh = 44 * s, fw = 66 * s, up = 78 * s;
    c.fillStyle = '#2b100b'; c.fillRect(x - 2.5, y - up, 5, up);
    shape(path([[x, y - up], [x + d * fw, y - up], [x + d * fw * .82, y - up + fh / 2], [x + d * fw, y - up + fh], [x, y - up + fh]]), v.sure ? '#fff' : '#ffd24a');
    c.textBaseline = 'middle'; c.direction = 'ltr'; c.font = `800 ${30 * s}px ${DISPLAY}`; c.fillStyle = '#2b100b'; c.textAlign = 'center'; c.fillText(v.letter, x + d * fw * .43, y - up + fh / 2 + 2); c.textBaseline = 'alphabetic';
  });

  shape(wave(W, zone.base - 22, H, 'sand'), '#f3b46b');
  courses.forEach((v, i) => {
    const x = X(i), room = col - 12, word = Math.max(...v.name.split(/\s+/).map(s => { c.font = `700 100px ${BODY}`; return c.measureText(s).width; }));
    // The longest word sets the size, so that a name breaks between words
    const f = Math.round(Math.max(30 * small * .66, Math.min(30 * small + 2, room / word * 100))); c.font = `700 ${f}px ${BODY}`;
    lines(c, v.name, room, 2).forEach((s, k) => write(s, x, 1056 + k * f * 1.3, `700 ${f}px ${BODY}`, '#2b100b'));
    write(v.need, x, 1190, `800 ${Math.round((v.rest ? 74 : 40) * small)}px ${DISPLAY}`, '#7a1f10');
    if (v.rest) write(v.rest, x, 1190 + 40 * small + 4, `600 ${Math.round(28 * small) + 2}px ${BODY}`, '#5b2f22');
  });
  write(foot, W / 2, 1308, `700 28px ${BODY}`, '#5b2f22');
  return new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('No picture')), 'image/png'));
}
