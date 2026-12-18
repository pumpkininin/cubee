// Copy the files the website needs into dist/ (tests, tools and docs are left out).
//
// Every local CSS/JS reference gets ?v=<content hash>, in the HTML and in the JavaScript
// imports, so after a deploy browsers fetch matching new files instead of mixing new pages
// with old cached ones.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const FILES = ['index.html', 'algorithms.html', 'admin.html', 'timer.html', 'practice.html', 'styles.css', 'algorithms.css', 'admin.css', 'timer.css', 'practice.css', 'src'];
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const f of FILES) cpSync(f, `dist/${f}`, { recursive: true });

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const all = walk('dist').sort();
const hash = createHash('sha256');
for (const f of all) hash.update(f).update(readFileSync(f));
const v = hash.digest('hex').slice(0, 10);

let changed = 0;
for (const f of all) {
  const before = readFileSync(f, 'utf8');
  let after = before;
  if (f.endsWith('.html')) {
    after = after.replace(/(href|src)="((?!https?:|#|mailto:)[^"?#]+\.(?:css|js))"/g, `$1="$2?v=${v}"`);
  } else if (f.endsWith('.js')) {
    after = after.replace(/(from\s+|import\(\s*)(['"])(\.{1,2}\/[^'"?]+\.js)\2/g, `$1$2$3?v=${v}$2`);
  }
  if (after !== before) { writeFileSync(f, after); changed++; }
}
console.log(`Built dist/ (version ${v}, ${changed} files stamped)`);
