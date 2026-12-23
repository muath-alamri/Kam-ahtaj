#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { SCALES, need, plan } from '../src/index.js';

const HELP = `Usage:
  kam-ahtaj need --got 58 --of 60 [--scale sa-4]
      What every grade still needs, from the marks you have.
  kam-ahtaj plan semester.json
      The easiest targets that reach your goal. See docs/semester.example.json.
  kam-ahtaj scales
      The grading scales that are included.`;
const stop = m => { console.error(m); process.exit(1); };
const pick = id => SCALES.find(s => s.id === id) || stop(`Unknown scale "${id}". Try: ${SCALES.map(s => s.id).join(', ')}`);
const table = rows => rows.forEach(r => console.log(r.map((c, i) => String(c).padEnd(i ? 14 : 26)).join('').trimEnd()));
const ask = n => n.status === 'safe' ? 'secured' : n.status === 'no' ? 'out of reach' : `${n.marks} of ${n.rest}`;

let args;
try { args = parseArgs({ allowPositionals: true, options: { got: { type: 'string' }, of: { type: 'string' }, scale: { type: 'string', default: 'sa-4' }, help: { type: 'boolean', short: 'h' } } }); } catch (e) { stop(`${e.message}\n\n${HELP}`); }
const { values: v, positionals: [cmd, file] } = args;

if (v.help || !cmd) console.log(HELP);
else if (cmd === 'scales') table(SCALES.map(s => [s.id, s.name.en]));
else if (cmd === 'need') {
  const got = Number(v.got), of = Number(v.of);
  if (!(of >= 0 && of <= 100 && got >= 0 && got <= of)) stop('--got and --of must be numbers, with 0 <= got <= of <= 100.');
  table(pick(v.scale).grades.slice(0, -1).map(g => [g.g, ask(need(got, of, g.min))]));
} else if (cmd === 'plan') {
  if (!file) stop(HELP);
  let d; try { d = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { stop(`Could not read ${file}: ${e.message}`); }
  const s = pick(d.scale || 'sa-4'), courses = d.courses.map(c => ({ curve: 0, ...c, t: s.grades.findIndex(g => g.g === c.target), lock: !!c.lock && s.grades.some(g => g.g === c.target) }));
  const r = plan(s, courses, d);
  table(courses.map((c, i) => [c.name, s.grades[r.picks[i]].g, ask(need(c.got, c.of, Math.max(0, s.grades[r.picks[i]].min - c.curve)))]));
  console.log(r.status === 'ok' ? `\nGPA ${r.gpa.toFixed(2)}. No course needs more than ${Math.ceil(r.peak * 100 - 1e-6)}% of what is left.` : `\n${d.goal} is out of reach this semester. The best you can do is ${r.gpa.toFixed(2)}.`);
} else stop(HELP);
