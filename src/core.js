/**
 * Grade maths with no dependencies and no page code.
 *
 * A scale is { max, grades: [{ g, min, points }], pass }, best grade first, ending with a
 * failing grade whose min is 0. `pass` names the lowest passing grade when it isn't the one
 * just above that. A course is { h, got, of, curve, t, lock }:
 * credit hours, marks earned so far, the marks those came out of (the course total
 * is 100), marks added by a curve, the index of the target grade, and whether the
 * planner must leave that target alone.
 */
const EPS = 1e-9;

/** Index of the lowest passing grade. */
export const passIndex = scale => scale.pass ? scale.grades.findIndex(g => g.g === scale.pass) : scale.grades.length - 2;

/** What is still needed to reach a total of `min` out of 100. */
export function need(got, of, min) {
  const rest = 100 - of, gap = min - got;
  if (gap <= EPS) return { status: 'safe', marks: 0, rest, share: 0 };
  if (gap > rest + EPS) return { status: 'no', marks: gap, rest, share: null };
  // Rounded up to a tenth, so the advice is never short of the grade.
  return { status: 'need', marks: Math.min(rest, Math.ceil(gap * 10 - 1e-6) / 10), rest, share: Math.min(1, gap / rest) };
}

/** Lowest total that earns grade `k` in this course, after its curve. */
export const gradeMin = (scale, k, course) => Math.max(0, scale.grades[k].min - (course?.curve || 0));

export const needFor = (scale, k, course) => need(course.got, course.of, gradeMin(scale, k, course));

/** Index of the best grade still reachable. The failing grade always is. */
export const bestReachable = (scale, course) => scale.grades.findIndex((_, k) => needFor(scale, k, course).status !== 'no');

/** Turn separate assessments [{ got, out, weight }] into marks earned and marks settled. */
export function fromParts(parts) {
  let got = 0, of = 0;
  for (const p of parts) if (p.out > 0 && p.weight > 0 && p.got != null) { got += p.got / p.out * p.weight; of += p.weight; }
  return { got: Math.round(got * 100) / 100, of: Math.round(of * 100) / 100 };
}

/** Semester result when each course ends on grade `picks[i]` (its target by default). */
export function semester(scale, courses, picks = courses.map(c => c.t)) {
  let hours = 0, points = 0;
  courses.forEach((c, i) => { if (c.h > 0) { hours += c.h; points += c.h * scale.grades[picks[i]].points; } });
  return { hours, points, gpa: hours ? points / hours : null };
}

export function cumulative(prevHours, prevGpa, sem) {
  const h = prevHours + sem.hours;
  return h ? (prevHours * prevGpa + sem.points) / h : null;
}

/** Semester GPA that brings the cumulative to `goal`. */
export function required(scale, prevHours, prevGpa, hours, goal) {
  if (!hours) return null;
  const gpa = (goal * (prevHours + hours) - prevHours * prevGpa) / hours;
  return { gpa, status: gpa > scale.max + EPS ? 'no' : gpa <= 0 ? 'safe' : 'need' };
}

/**
 * The easiest set of targets that reaches `goal`.
 *
 * First it makes the hardest single ask as small as possible: the largest share of
 * remaining marks needed in any course. Among the plans that tie on that, it takes the
 * one that needs the fewest marks in total. No course is planned below grade `floor`
 * (the lowest passing grade by default) unless nothing better is reachable. Locked
 * courses keep their target unless it is out of reach. Courses without credit hours
 * keep theirs too, and don't count. See docs/method.md.
 */
export function plan(scale, courses, { prevHours = 0, prevGpa = 0, goal, floor = passIndex(scale) }) {
  const options = courses.map(c => {
    if (!(c.h > 0)) return [{ k: c.t, points: 0, marks: 0, share: 0 }];
    const all = scale.grades.map((g, k) => ({ k, points: Math.round(g.points * c.h * 1000), ...needFor(scale, k, c) })).filter(o => o.status !== 'no');
    const own = c.lock && all.find(o => o.k === c.t), fine = all.filter(o => o.k <= floor);
    return own ? [own] : fine.length ? fine : [all[0]];
  });
  const result = (status, picks) => {
    const sem = semester(scale, courses, picks), asks = picks.map((k, i) => options[i].find(o => o.k === k));
    return { status, picks, gpa: cumulative(prevHours, prevGpa, sem), semester: sem.gpa, peak: Math.max(0, ...asks.map(a => a.share)), marks: Math.round(asks.reduce((s, a) => s + a.marks, 0) * 10) / 10 };
  };
  const hours = courses.reduce((s, c) => s + (c.h > 0 ? c.h : 0), 0);
  const target = Math.max(0, Math.ceil((goal * (prevHours + hours) - prevHours * prevGpa) * 1000 - 1e-6));
  const top = options.map(o => o.reduce((a, b) => (b.points > a.points || (b.points === a.points && b.marks < a.marks) ? b : a)));
  if (top.reduce((s, o) => s + o.points, 0) < target) return result('no', top.map(o => o.k));

  // Smallest cap on the share that leaves every course an option and enough points in total.
  const within = (list, cap) => list.filter(o => o.share <= cap + EPS);
  const least = Math.max(0, ...options.map(list => Math.min(...list.map(o => o.share))));
  const caps = [...new Set(options.flat().map(o => o.share))].sort((a, b) => a - b);
  const cap = caps.find(p => p >= least - EPS && options.reduce((s, o) => s + Math.max(...within(o, p).map(x => x.points)), 0) >= target);

  // Fewest marks for the points: dynamic programming over points, capped at the target.
  let best = new Map([[0, { marks: 0, picks: [] }]]);
  for (const list of options) {
    const next = new Map();
    for (const [pts, s] of best) for (const o of within(list, cap)) {
      const key = Math.min(target, pts + o.points), marks = s.marks + o.marks, seen = next.get(key);
      if (!seen || marks < seen.marks - EPS) next.set(key, { marks, picks: [...s.picks, o.k] });
    }
    best = next;
  }
  return result('ok', best.get(target).picks);
}

/** The single upgrade that raises the cumulative most for each extra mark. */
export function nextMove(scale, courses, { prevHours = 0 }) {
  const hours = prevHours + courses.reduce((s, c) => s + (c.h > 0 ? c.h : 0), 0);
  let best = null;
  courses.forEach((c, i) => {
    if (c.lock || !(c.h > 0)) return;
    const from = needFor(scale, c.t, c);
    for (let k = c.t - 1; k >= 0; k--) {
      const to = needFor(scale, k, c), gain = c.h * (scale.grades[k].points - scale.grades[c.t].points) / hours, extra = to.marks - from.marks;
      if (to.status === 'no' || gain <= EPS) continue;
      const rate = extra <= 0 ? Infinity : gain / extra;
      if (!best || rate > best.rate) best = { course: i, to: k, extra: Math.round(extra * 10) / 10, gain, rate };
    }
  });
  return best;
}

/**
 * How many more semesters bring a GPA to `goal`, taking `load` hours each time and
 * averaging `avg`. 0 when it is there already, null when it never gets there.
 */
export function semestersTo({ hours, gpa, goal, load, avg }) {
  if (hours > 0 && gpa >= goal - EPS) return 0;
  if (!(load > 0) || avg < goal - EPS) return null;
  if (!(hours > 0)) return 1;
  if (avg <= goal + EPS) return null; // gets closer for ever, but never arrives
  return Math.max(1, Math.ceil(hours * (goal - gpa) / (load * (avg - goal)) - 1e-6));
}

/** The GPA after 0, 1, 2 ... n more semesters. */
export const climb = ({ hours, gpa, load, avg }, n) => [...Array(n + 1)].map((_, i) => hours + i * load > 0 ? (hours * gpa + i * load * avg) / (hours + i * load) : null);
