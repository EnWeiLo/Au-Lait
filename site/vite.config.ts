import { fileURLToPath, URL } from 'node:url';

/** The introduction page. It borrows the player's drawing code and nothing else of it. */
export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('../app/src', import.meta.url)) } },
  define: { DEV_EXTENSION_ID: '""', __AULAIT_VERSION__: '""' },
  build: { outDir: 'dist', emptyOutDir: true, assetsDir: 'made', rolldownOptions: { treeshake: { moduleSideEffects: (id) => /site\/(index\.html|(?:main|show|shared|brew)\.ts|style\.css)/.test(id) } } },
};
