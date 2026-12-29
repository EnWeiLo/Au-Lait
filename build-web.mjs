// Au Lait on the web: the introduction at the folder's root (site/), the player under play/, and the extension it needs.
// None of it knows the folder it is served from, so the repository can be renamed.
//   node build-web.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const run = (cwd, args, env = {}) => execFileSync('corepack', ['pnpm', 'exec', ...args], { cwd: at(cwd), stdio: 'inherit', env: { ...process.env, ...env } });

run('extension', ['wxt', 'build']);
run('extension', ['wxt', 'build', '-b', 'firefox']);
run('extension', ['node', 'scripts/publish-to-site.mjs']);
run('app', ['tsc', '-p', '.']);
run('app', ['vite', 'build', '--config', '../site/vite.config.ts']);
run('app', ['vite', 'build'], { AULAIT_SITE: '1', VITE_PARTY_SERVER_URL: '' });
// Only the site hands the extension out; the desktop app is its own.
rmSync(at('app/public/downloads'), { recursive: true, force: true });

const out = at('dist-web/');
rmSync(out, { recursive: true, force: true });
// The page draws and nothing else: the machinery that came along with the drawing code stays behind.
cpSync(at('site/dist'), out, { recursive: true, filter: (from) => !from.endsWith('.wasm') });
cpSync(at('app/dist'), `${out}play`, { recursive: true });
// GitHub Pages answers an address it has no file for with this: on to the player, which knows its own pages.
writeFileSync(`${out}404.html`, `<!doctype html>
<html lang="zh-Hant-TW">
<meta charset="utf-8" />
<meta name="robots" content="noindex, nofollow" />
<title>Au Lait</title>
<style>html { background: #000 }</style>
<script>
  var at = location.pathname.match(/^\\/([^/]+)\\/(?:play\\/)?(.*)$/);
  location.replace(at ? '/' + at[1] + '/play/?to=' + encodeURIComponent(at[2] + location.search + location.hash) : '/');
</script>
</html>
`);
writeFileSync(`${out}.nojekyll`, '');
