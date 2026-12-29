import { readFileSync } from 'node:fs';
import { chinese } from './zh/plugin.mjs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// The development extension's id, pinned by its manifest `key`
// (extension/dev-key/). Read at build time so the page can message it.
function devExtensionId(): string {
  try {
    return readFileSync(new URL('../extension/dev-key/extension-id.txt', import.meta.url), 'utf8').trim();
  } catch {
    return '';
  }
}

// The party server's address stays out of the repo: .env.local here, a
// Cloudflare Pages variable in production. Without it Listen Together can't
// make a party, so a production build stops instead of shipping that.
function requirePartyServer(mode: string): void {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_');
  // Au Lait has none of its own: a party then asks for a server's address.
  if (env.VITE_PARTY_SERVER_URL === undefined) {
    throw new Error('VITE_PARTY_SERVER_URL is not set (app/.env.local, or the Cloudflare Pages environment).');
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === 'build') requirePartyServer(mode);
  const site = process.env.AULAIT_SITE === '1';
  return {
    // The desktop app has the root. The site is served from a folder named for its repository,
    // which may be renamed: it finds out as it opens.
    base: site ? './' : '/',
    plugins: [mode !== 'test' && chinese(), react(), tailwindcss()],
    define: {
      // What the site says it is; the desktop app says so itself.
      __AULAIT_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf8')).version),
      DEV_EXTENSION_ID: JSON.stringify(devExtensionId()),
    },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    // AutoMix's analysis worker (playback/automix): essentia.js's 2021-era
    // Emscripten glue breaks under dep pre-bundling, and the worker is a module.
    optimizeDeps: { exclude: ['essentia.js'] },
    worker: { format: 'es' },
    server: {
      // The extension's externally_connectable and DNR rules name this origin
      // exactly, so the port must not drift to 5174 when 5173 is busy.
      port: 5173,
      strictPort: true,
    },
  };
});
