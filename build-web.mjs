// Au Lait on the web: the introduction at the folder's root (site/), the player under play/, and the extension it needs.
//   node build-web.mjs [/BitChord/]
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? '/BitChord/';
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const run = (cwd, args, env = {}) => execFileSync('corepack', ['pnpm', 'exec', ...args], { cwd: at(cwd), stdio: 'inherit', env: { ...process.env, ...env } });

run('extension', ['wxt', 'build']);
run('extension', ['wxt', 'build', '-b', 'firefox']);
run('extension', ['node', 'scripts/publish-to-site.mjs']);
run('app', ['tsc', '-p', '.']);
run('app', ['vite', 'build', '--config', '../site/vite.config.ts']);
run('app', ['vite', 'build'], { AULAIT_BASE: `${base}play/`, VITE_PARTY_SERVER_URL: '' });
// Only the site hands the extension out; the desktop app is its own.
rmSync(at('app/public/downloads'), { recursive: true, force: true });

const out = at('dist-web/');
rmSync(out, { recursive: true, force: true });
// The page draws and nothing else: the machinery that came along with the drawing code stays behind.
cpSync(at('site/dist'), out, { recursive: true, filter: (from) => !from.endsWith('.wasm') });
cpSync(at('app/dist'), `${out}play`, { recursive: true });
// GitHub Pages answers an address it has no file for with this: the player, which knows its own pages.
cpSync(at('app/dist/index.html'), `${out}404.html`);
writeFileSync(`${out}.nojekyll`, '');
