import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { LANGS, guess, speaker } from '../src/i18n.js';
import { SCALES } from '../src/scales.js';
import { lift, mountain, sky, unlift } from '../src/scene.js';
import { problems } from '../scripts/check-scale.mjs';
import { check, report } from '../scripts/check-sources.mjs';
import { notes } from '../scripts/release-notes.mjs';

const root = new URL('..', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const run = (...a) => execFileSync(process.execPath, a, { cwd: root, encoding: 'utf8' });
const english = LANGS.find(l => l.code === 'en').text, holes = s => (s.match(/\{\w+\}/g) || []).sort();

test('every scale is valid and the generated files are current', () => {
  assert.equal(readdirSync(new URL('scales/', root)).length, SCALES.length);
  for (const s of SCALES) assert.deepEqual(problems(s), [], s.id);
  run('scripts/build-scales.mjs', '--check');
});

test('the checker catches common mistakes', () => {
  const s = structuredClone(SCALES[0]);
  s.grades[1].min = 99; s.sources = []; s.max = 5; s.pass = 'F';
  assert.equal(problems(s).length, 4);
});

test('every language has the same strings with the same values in them', () => {
  assert.deepEqual(readdirSync(new URL('src/lang/', root)).sort(), LANGS.map(l => `${l.code}.js`).sort());
  for (const l of LANGS) {
    assert.ok(l.name && l.locale && ['ltr', 'rtl'].includes(l.dir), l.code);
    assert.deepEqual(Object.keys(l.text).sort(), Object.keys(english).sort(), l.code);
    for (const [k, v] of Object.entries(l.text)) {
      const at = `${l.code}: ${k}`;
      if (Array.isArray(v)) assert.equal(v.length, english[k].length, at);
      else if (typeof v === 'object') { assert.ok(v.other, at); assert.ok(Object.values(v).every(Boolean), at); }
      else { assert.ok(v.trim(), at); assert.deepEqual(holes(v), holes(english[k]), at); }
    }
  }
});

test('counts read well for any number', () => {
  for (const l of LANGS) for (const k of ['marksN', 'semestersN']) for (const n of [0, 1, 2, 3, 5, 7.5, 11, 40, 100]) {
    const s = speaker(l.code).count(k, n);
    assert.ok(s && !/[{}]|undefined/.test(s), `${l.code} ${k} ${n}: ${s}`);
  }
});

test('the page uses every string, and only strings that exist', () => {
  const page = read('index.html');
  for (const [, k] of page.matchAll(/data-[tl]="(\w+)"/g)) assert.equal(typeof english[k], 'string', k);
  const code = read('src/app.js');
  for (const [, k] of code.matchAll(/say\.(?:text|html|count)\('(\w+)'/g)) assert.ok(english[k], k);
  for (const k of Object.keys(english)) assert.match(code + page, new RegExp(`['"]${k}['"]|\\.${k}\\b`), `${k} is never used`);
});

test('visitors get their own language, or English', () => {
  assert.equal(guess(['de-DE', 'fr-CA', 'en']), 'fr');
  assert.equal(guess(['zh-Hant-TW']), 'zh');
  assert.equal(guess(['de']), 'en');
});

test('a course name can not add markup', () => {
  assert.equal(speaker('en').html('target', { course: '<img src=x>' }), 'Target for <bdi>&lt;img src=x&gt;</bdi>');
});

test('the offline copy holds every file the page loads', () => {
  const files = new Function('self', `${read('sw.js')}; return FILES;`)({ addEventListener() {} });
  for (const f of files) assert.ok(existsSync(new URL(f === './' ? 'index.html' : f, root)), f);
  const code = readdirSync(new URL('src/', root), { recursive: true }).map(f => `src/${f}`.replaceAll('\\', '/')).filter(f => f.endsWith('.js') && f !== 'src/index.js');
  const linked = [...read('index.html').matchAll(/(?:href|src)="([\w./-]+\.(?:css|js|webmanifest|svg))"/g)].map(m => m[1]);
  for (const f of [...code, ...linked]) assert.ok(files.includes(f), `${f} is missing from sw.js`);
});

test('the scene places totals where they can be read back', () => {
  for (let m = 0; m <= 100; m += 2.5) assert.ok(Math.abs(unlift(lift(m, 50), 50) - m) < 1e-9);
  assert.equal(lift(100, 50), 1);
  for (const t of [0, .3, .6, .8, 1]) assert.equal(sky(t).filter(c => /^rgb\(\d+,\d+,\d+\)$/.test(c)).length, 4);
  const one = { x: 100, half: 60, top: 20, base: 200, seed: 'abc', light: 1 };
  assert.deepEqual(mountain(one).outline, mountain(one).outline);
  assert.notDeepEqual(mountain(one).outline, mountain({ ...one, seed: 'abd' }).outline);
});

test('the source check tells a missing page from a shy one', async () => {
  const scale = (id, ...urls) => ({ id, sources: urls.map(url => ({ url, name: { en: url } })) });
  const answers = { 'https://a.edu': 200, 'https://b.edu': 404, 'https://c.edu': 403, 'https://d.edu': 503, 'https://e.edu': 'ENOTFOUND', 'https://f.edu': 'ECONNRESET' };
  const get = async url => { const a = answers[url]; if (typeof a === 'string') throw Object.assign(new TypeError('fetch failed'), { cause: { code: a } }); return new Response('', { status: a }); };
  const pages = await check([scale('one', ...Object.keys(answers)), scale('two', 'https://b.edu')], get);
  assert.deepEqual(pages.map(p => p.state), ['ok', 'gone', 'unsure', 'unsure', 'gone', 'unsure']);
  assert.equal(report(pages), '- [ ] https://b.edu, used by `one` and `two`: https://b.edu\n- [ ] https://e.edu, used by `one`: https://e.edu');
  assert.equal(report(pages.slice(0, 1)), '');
});

test('a release takes its notes from the changelog', () => {
  const log = '# Changelog\n\n## 1.10.0\n\n- New\n\n## 1.1.0 (2027-01-02)\n\n- Old\n- Older\n';
  assert.equal(notes(log, '1.10.0'), '- New');
  assert.equal(notes(log, '1.1.0'), '- Old\n- Older');
  assert.equal(notes(log, '1.0.0'), null);
  const { version } = JSON.parse(read('package.json'));
  assert.ok(notes(read('CHANGELOG.md'), version), `no notes for ${version}`);
  assert.throws(() => run('scripts/release-notes.mjs', 'v0.0.1'));
});

test('the command line works', () => {
  assert.match(run('bin/kam-ahtaj.mjs', 'need', '--got', '58', '--of', '60'), /^A\s+32 of 40$/m);
  assert.match(run('bin/kam-ahtaj.mjs', 'plan', 'docs/semester.example.json'), /GPA 3\.2[5-9]/);
  assert.throws(() => run('bin/kam-ahtaj.mjs', 'need', '--got', '70', '--of', '60'));
});
