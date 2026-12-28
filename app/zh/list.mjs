// Lists what could be shown and has no Chinese yet: node zh/list.mjs
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { walk } from './plugin.mjs';
const have = existsSync('zh/strings.json') ? JSON.parse(readFileSync('zh/strings.json', 'utf8')) : {};
const files = [];
const dir = (d) => readdirSync(d).forEach((n) => { const p = `${d}/${n}`; statSync(p).isDirectory() ? dir(p) : /\.tsx?$/.test(n) && !/\.test\.|vite-env/.test(n) && files.push(p); });
dir('src');
const found = new Map();
for (const f of files) {
  if (/aulait|automix\/(engine|analysis)|karaoke\/worker/.test(f)) continue;
  walk(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''), f, ({ kind, key, parents }) => {
    const k = key.trim();
    if (!/[A-Za-z]{2}/.test(k) || /^(https?:|data:|\/|\.|#|@|--|M\d)/.test(k) || /[[\]]|:\w+-|\w-\w+-\w|=>|\bvar\(|cubic-bezier|[;{}]\s*$/.test(k.replace(/\{\d+\}/g, ''))) return;
    if (kind !== 'jsx' && kind !== 'attr' && !(/^[A-Z{“"].*/.test(k))) return;
    if (/^[A-Z0-9_]+$/.test(k) && kind !== 'jsx') return;
    if (/^[A-Z][a-z]+[A-Z]\w*$/.test(k)) return;
    if (parents?.some((p) => p.type === 'NewExpression' && /Error|Regexp/i.test(p.callee.name ?? '') && !/Bridge/.test(p.callee.name)) ) return;
    if (parents?.some((p) => p.type === 'CallExpression' && /^(trackLog|console|log)$/.test(p.callee.object?.name ?? ''))) return;
    if (Object.hasOwn(have, key)) return;
    if (!found.has(key)) found.set(key, f.replace('src/', ''));
  });
}
let last = '';
for (const [k, f] of found) { if (f !== last) console.log(`# ${(last = f)}`); console.log(JSON.stringify(k)); }
console.error(found.size);
