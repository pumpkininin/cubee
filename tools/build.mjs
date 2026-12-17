// Copy the files the website needs into dist/ (tests, tools and docs are left out).
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const FILES = ['index.html', 'admin.html', 'styles.css', 'admin.css', 'src'];
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const f of FILES) cpSync(f, `dist/${f}`, { recursive: true });
console.log(`Built dist/ with ${FILES.join(', ')}`);
