import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Every folder with its own index.html is a game, so a new game needs no change here.
const ignored = ['node_modules', 'dist', 'public'];
const games = readdirSync('.', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !ignored.includes(entry.name) && existsSync(`${entry.name}/index.html`))
  .map((entry) => `${entry.name}/index.html`);

// The browser keeps the landscapes of Star Patrol until one of the files that decide how they look changes.
const picturesHash = createHash('sha256');
for (const name of ['scenery', 'landmarks', 'levels', 'world']) picturesHash.update(readFileSync(`star-patrol/${name}.ts`));
const picturesVersion = picturesHash.digest('hex').slice(0, 12);

export default defineConfig(({ command }) => ({
  appType: 'mpa',
  // While developing the landscapes are always painted again, so a change shows at once.
  define: { PICTURES_VERSION: JSON.stringify(command === 'build' ? picturesVersion : '') },
  build: {
    rollupOptions: { input: ['index.html', ...games] },
  },
  plugins: [
    VitePWA({
      // A new version takes over once the app is closed, so it never interrupts a game.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      workbox: {
        globPatterns: ['**/*.{html,js,css,svg,png}'],
        // Every game has its own page; don't answer unknown addresses with the menu.
        navigateFallback: null,
      },
      manifest: {
        name: 'Games',
        short_name: 'Games',
        description: 'Classic games for your phone.',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#1b1230',
        theme_color: '#1b1230',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}));
