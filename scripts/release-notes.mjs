// Prints the notes for the version in package.json, taken from CHANGELOG.md.
// With a tag as argument (v1.2.0) it first checks that the tag names the same version.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** The text under "## 1.2.0", or null when there is no such heading or nothing under it. */
export function notes(changelog, version) {
  const parts = changelog.split(/^## /m).slice(1), own = parts.find(p => p.split(/\s/, 1)[0] === version);
  return own?.slice(own.indexOf('\n')).trim() || null;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), { version } = JSON.parse(read('package.json')), tag = process.argv[2], text = notes(read('CHANGELOG.md'), version);
  const stop = m => { console.error(m); process.exit(1); };
  if (tag && tag !== `v${version}`) stop(`The tag is ${tag}, but package.json says ${version}.`);
  if (!text) stop(`CHANGELOG.md has no notes for ${version}.`);
  console.log(text);
}
