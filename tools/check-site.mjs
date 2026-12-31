// Stops the deploy when a page is broken or something is in it that must not be public.
// node tools/check-site.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { Script } from 'node:vm';

const SITE = new URL('../site/', import.meta.url);
const read = (file) => readFileSync(new URL(file, SITE), 'utf8');
const problems = [];
const D = new Function(`${read('data.js')};return D;`)();
const ABOUT = new Function(`${read('about.js')};return ABOUT;`)();
const files = readdirSync(SITE).filter((file) => /\.(html|js|css)$/.test(file));

const ids = new Set(D.projects.map((p) => p.id));
for (const id of Object.keys(ABOUT)) if (!ids.has(id)) problems.push(`about.js describes "${id}", which is not in the data`);
if (Object.keys(D.priv).join() !== Object.keys(D.years).join()) problems.push('data.js: the years do not match');
if (Object.keys(D).sort().join() !== 'days,priv,projects,updated,years') problems.push('data.js holds something unexpected');

for (const file of files) {
  const text = read(file);
  if (/\bgh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/.test(text)) problems.push(`${file}: a key is in the file`);
  if (/\d{4}-\d\d-\d\dT\d\d:\d\d/.test(text)) problems.push(`${file}: a clock time is in the file`);
  if (!file.endsWith('.html')) continue;

  // Every script must at least be readable, and every link to an own file must lead somewhere.
  for (const [, attributes, code] of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\bsrc=|type="(?:importmap|module|x-shader|text\/|application\/)/.test(attributes)) continue;
    try { new Script(code, { filename: file }); } catch (error) { problems.push(`${file}: ${error.message}`); }
  }
  for (const [, link] of text.matchAll(/(?:href|src)="([\w-]+\.(?:html|js|css|webp|png|svg))(?:#[^"]*)?"/g)) if (!existsSync(new URL(link, SITE))) problems.push(`${file}: ${link} is missing`);
  if (!text.includes('links.js')) problems.push(`${file}: links.js is missing, links to other sites would open in the same tab`);
  // Only these hosts may be loaded from, always with an exact version.
  for (const [, url] of text.matchAll(/(?:src|import)\s*(?:=|\()\s*["'](https:[^"']+)/g)) if (!/^https:\/\/cdn\.jsdelivr\.net\/npm\/(@[^/]+\/)?[^@/]+@\d+\.\d+\.\d+\//.test(url)) problems.push(`${file}: loads ${url}`);
}

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`${files.length} files are fine`);
