import test from 'node:test';
import assert from 'node:assert/strict';
import { SCALES, need, needFor, bestReachable, fromParts, semester, cumulative, required, plan, nextMove, passIndex, semestersTo, climb } from '../src/index.js';

const four = SCALES.find(s => s.id === 'sa-4'), five = SCALES.find(s => s.id === 'sa-5');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
const c = (h, got, of, t = 0, x = {}) => ({ h, got, of, t, curve: 0, lock: false, ...x });

test('marks needed from what is left', () => {
  assert.deepEqual(need(58, 60, 90), { status: 'need', marks: 32, rest: 40, share: 0.8 });
  assert.equal(need(48, 60, 90).status, 'no');
  assert.equal(need(50, 60, 90).marks, 40); // full marks still make it
  assert.equal(need(62, 70, 60).status, 'safe');
  assert.equal(need(89, 100, 90).status, 'no');
  assert.equal(need(90, 100, 90).status, 'safe');
});

test('advice is never short of the grade', () => {
  for (let got = 0; got <= 60; got += 0.25) for (const g of four.grades) {
    const n = need(got, 60, g.min);
    if (n.status === 'need') { assert.ok(got + n.marks >= g.min - 1e-9); assert.ok(n.marks <= n.rest); }
  }
});

test('a curve lowers every threshold', () => {
  assert.equal(needFor(four, 1, c(3, 58, 60)).marks, 32);
  assert.equal(needFor(four, 1, c(3, 58, 60, 0, { curve: 5 })).marks, 27);
});

test('best grade still reachable', () => {
  assert.equal(four.grades[bestReachable(four, c(3, 48, 60))].g, 'B+');
  assert.equal(four.grades[bestReachable(four, c(3, 5, 60))].g, 'F');
});

test('separate assessments add up by weight', () => {
  assert.deepEqual(fromParts([{ got: 8, out: 10, weight: 5 }, { got: 42, out: 60, weight: 25 }, { got: null, out: 10, weight: 5 }]), { got: 21.5, of: 30 });
  assert.deepEqual(fromParts([]), { got: 0, of: 0 });
});

test('GPA on both scales', () => {
  const list = [c(3, 0, 0, 2), c(4, 0, 0, 3), c(0, 0, 0, 0)];
  near(semester(four, list).gpa, (3 * 3.5 + 4 * 3) / 7);
  near(semester(five, list).gpa, (3 * 4.5 + 4 * 4) / 7);
  near(cumulative(60, 3.2, semester(four, list)), (192 + 22.5) / 67);
  assert.equal(semester(four, []).gpa, null);
  near(required(four, 60, 3.2, 15, 3.25).gpa, 3.45);
  assert.equal(required(four, 90, 2.5, 15, 3.5).status, 'no');
});

// Try every combination and keep the best by the same rule: smallest peak, then fewest marks.
function brute(scale, courses, { prevHours, prevGpa, goal, floor }) {
  let best = null;
  const allowed = c => {
    const can = scale.grades.map((_, k) => k).filter(k => needFor(scale, k, c).status !== 'no'), fine = can.filter(k => k <= floor);
    return c.lock && can.includes(c.t) ? [c.t] : fine.length ? fine : [can[0]];
  };
  const walk = (i, picks) => {
    if (i < courses.length) { for (const k of allowed(courses[i])) walk(i + 1, [...picks, k]); return; }
    if (cumulative(prevHours, prevGpa, semester(scale, courses, picks)) < goal - 1e-9) return;
    const asks = picks.map((k, j) => needFor(scale, k, courses[j])), peak = Math.max(...asks.map(a => a.share)), marks = asks.reduce((s, a) => s + a.marks, 0);
    if (!best || peak < best.peak - 1e-9 || (peak < best.peak + 1e-9 && marks < best.marks - 1e-6)) best = { peak, marks };
  };
  walk(0, []);
  return best;
}

test('the planner matches an exhaustive search', () => {
  let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  let solved = 0, impossible = 0;
  for (let i = 0; i < 600; i++) {
    const scale = i % 2 ? four : five;
    const courses = [...Array(2 + rnd(3))].map(() => { const of = 30 + rnd(60); return c(1 + rnd(4), Math.round(of * (65 + rnd(36)) / 100), of, rnd(9), { curve: rnd(4) ? 0 : rnd(8), lock: !rnd(5) }); });
    const o = { prevHours: rnd(100), prevGpa: scale.max * (55 + rnd(40)) / 100, floor: rnd(3) ? 7 : 3 + rnd(4) }; o.goal = Math.min(scale.max, Math.round((o.prevGpa + (rnd(40) - 25) / 100) * 100) / 100);
    const p = plan(scale, courses, o), b = brute(scale, courses, o);
    assert.equal(p.status === 'ok', !!b, JSON.stringify({ courses, o }));
    if (b) { solved++; near(p.peak, b.peak); assert.ok(Math.abs(p.marks - b.marks) < 0.051); assert.ok(p.gpa >= o.goal - 1e-9); } else impossible++;
  }
  assert.ok(solved > 200 && impossible > 50, `${solved} solved, ${impossible} impossible`);
});

test('an easy goal is never met by failing a course', () => {
  const p = plan(four, [c(3, 40, 60), c(3, 50, 60)], { prevHours: 100, prevGpa: 3.8, goal: 2.5 });
  assert.deepEqual(p.picks.map(k => four.grades[k].g), ['D', 'D']);
  const q = plan(four, [c(3, 40, 60), c(3, 50, 60)], { prevHours: 100, prevGpa: 3.8, goal: 2.5, floor: 3 });
  assert.deepEqual(q.picks.map(k => four.grades[k].g), ['B', 'B']);
});

test('a course without credit hours keeps its target', () => {
  const p = plan(four, [c(0, 10, 60, 1), c(3, 50, 60)], { prevHours: 30, prevGpa: 3, goal: 3 });
  assert.equal(p.picks[0], 1);
  assert.ok(p.peak < 1);
});

test('a failing grade that earns points is not a pass', () => {
  const metu = SCALES.find(s => s.id === 'metu');
  assert.equal(metu.grades[passIndex(metu)].g, 'DD');
  assert.equal(four.grades[passIndex(four)].g, 'D');
  const p = plan(metu, [c(3, 40, 60)], { prevHours: 100, prevGpa: 3.8, goal: 2 });
  assert.equal(metu.grades[p.picks[0]].g, 'DD');
});

test('semesters to a far goal', () => {
  const p = { hours: 78, gpa: 3.2, load: 15, avg: 3.8 }, n = semestersTo({ ...p, goal: 3.5 });
  assert.equal(n, 6);
  assert.ok(climb(p, n)[n] >= 3.5 && climb(p, n)[n - 1] < 3.5);
  assert.equal(semestersTo({ ...p, goal: 3.1 }), 0);
  assert.equal(semestersTo({ ...p, goal: 3.8 }), null);
  assert.equal(semestersTo({ ...p, goal: 3.9 }), null);
  assert.equal(semestersTo({ hours: 0, gpa: 0, load: 15, avg: 3.8, goal: 3.5 }), 1);
  for (let h = 10; h < 130; h += 7) for (let g = 2; g < 3.4; g += .13) {
    const q = { hours: h, gpa: g, load: 16, avg: 3.7 }, k = semestersTo({ ...q, goal: 3.4 }), y = climb(q, k);
    assert.ok(y[k] >= 3.4 - 1e-6 && y[k - 1] < 3.4);
  }
});

test('twelve courses are planned quickly', () => {
  const courses = [...Array(12)].map((_, i) => c(1 + i % 4, 40 + i, 60, 3)), t = performance.now();
  assert.equal(plan(four, courses, { prevHours: 60, prevGpa: 3, goal: 3.05 }).status, 'ok');
  assert.ok(performance.now() - t < 500);
});

test('an unreachable goal returns the best that can be done', () => {
  const p = plan(four, [c(3, 40, 60), c(3, 50, 60)], { prevHours: 90, prevGpa: 2.5, goal: 3.9 });
  assert.equal(p.status, 'no');
  assert.deepEqual(p.picks.map(k => four.grades[k].g), ['B', 'A']);
});

test('the next move is the cheapest upgrade', () => {
  const m = nextMove(four, [c(3, 58, 60, 2), c(4, 41, 60, 4)], { prevHours: 60 });
  assert.equal(m.course, 1); assert.equal(four.grades[m.to].g, 'B'); assert.equal(m.extra, 5);
  assert.equal(nextMove(four, [c(3, 58, 60, 0)], { prevHours: 60 }), null);
});
