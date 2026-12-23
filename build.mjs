// Baut _site: statische Dateien, alle Briefings und index.json (aus den Dateinamen).
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const contentDir = process.argv[2] ?? 'content';
const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.md$/;

rmSync('_site', { recursive: true, force: true });
cpSync('site', '_site', { recursive: true });
mkdirSync('_site/content', { recursive: true });

const plain = (md) =>
  md.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim();

const days = [];
for (const file of readdirSync(contentDir).sort().reverse()) {
  const date = file.match(DAY_FILE)?.[1];
  if (!date) continue;
  const md = readFileSync(`${contentDir}/${file}`, 'utf8');
  if (!md.trim()) continue;
  const sources = new Set([...md.matchAll(/https?:\/\/[^\s)>\]]+/g)].map((m) => m[0])).size;
  const summary = plain(md.match(/\*\*Heute in einem Satz:?\*\*:?\s*(.+)/)?.[1] ?? '');
  days.push({ date, sources, summary });
  writeFileSync(`_site/content/${file}`, md);
}

writeFileSync('_site/index.json', JSON.stringify({ days }));
console.log(`${days.length} Briefing(s) gebaut`);
