// Opens every official source in scales/ and lists the ones that are gone.
// Universities move pages without warning, and a scale is only as good as its source.
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SCALES } from '../src/scales.js';

const GONE = new Set([404, 410]), LOST = new Set(['ENOTFOUND', 'ERR_INVALID_URL']);

/** 'ok', 'gone', or 'unsure' when the site refuses robots, is slow or has a problem of its own. */
export async function look(url, get = fetch) {
  try {
    const r = await get(url, { redirect: 'follow', signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; kam-ahtaj source check)' } });
    await r.body?.cancel();
    return r.ok ? 'ok' : GONE.has(r.status) ? 'gone' : 'unsure';
  } catch (e) { return LOST.has(e.cause?.code) ? 'gone' : 'unsure'; }
}

/** Tries each address twice before it calls it gone. */
export async function check(scales, get = fetch) {
  const pages = new Map();
  for (const s of scales) for (const x of s.sources) pages.set(x.url, { url: x.url, name: x.name.en, scales: [...(pages.get(x.url)?.scales || []), s.id] });
  return Promise.all([...pages.values()].map(async p => { let state = await look(p.url, get); if (state === 'gone') state = await look(p.url, get); return { ...p, state }; }));
}

export const report = pages => pages.filter(p => p.state === 'gone').map(p => `- [ ] ${p.name}, used by ${p.scales.map(s => `\`${s}\``).join(' and ')}: ${p.url}`).join('\n');

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const pages = await check(SCALES), text = report(pages);
  for (const p of pages) console.log(`${p.state.padEnd(7)} ${p.url}`);
  // Lets the monthly workflow read the list; see .github/workflows/sources.yml
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `gone<<END_OF_LIST\n${text}\nEND_OF_LIST\n`);
}
