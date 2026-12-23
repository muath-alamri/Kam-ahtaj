/** Returns a list of problems with one scale object; empty when it is fine. */
export function problems(s, file = '') {
  const out = [], bad = m => out.push(m);
  if (!/^[a-z0-9-]+$/.test(s.id || '')) bad('id must be lowercase letters, digits and hyphens');
  if (file && file !== `${s.id}.json`) bad(`file name must be ${s.id}.json`);
  if (!s.name?.en) bad('name.en is missing');
  if (!/^[A-Z]{2}$/.test(s.country || '')) bad('country must be a two-letter code');
  if (typeof s.fixed !== 'boolean') bad('fixed must be true or false');
  const g = s.grades || [];
  if (g.length < 2) bad('at least two grades are needed');
  if (g.at(-1)?.min !== 0) bad('the last grade must be the failing one, with min 0');
  g.forEach((x, i) => {
    if (!x.g || typeof x.min !== 'number' || typeof x.points !== 'number') bad(`grade ${i + 1} needs g, min and points`);
    if (i && !(x.min < g[i - 1].min)) bad(`${x.g}: min must be below ${g[i - 1].g}`);
    if (i && x.points > g[i - 1].points) bad(`${x.g}: points must not be above ${g[i - 1].g}`);
  });
  if (s.pass !== undefined && !(g.findIndex(x => x.g === s.pass) < g.length - 1 && g.some(x => x.g === s.pass))) bad('pass must be the letter of a passing grade');
  if (new Set(g.map(x => x.g)).size !== g.length) bad('two grades have the same letter');
  if (g[0]?.points !== s.max) bad('max must equal the points of the best grade');
  if (!s.sources?.length) bad('at least one source is needed');
  for (const x of s.sources || []) {
    if (!/^https:\/\//.test(x.url || '')) bad('a source needs an https url');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.checked || '')) bad('a source needs a checked date, YYYY-MM-DD');
    if (!x.name?.en) bad('a source needs a name in English');
  }
  return out;
}
