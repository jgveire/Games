import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Every folder with its own index.html is a game, so a new game needs no change here.
const ignored = ['node_modules', 'dist', 'public'];
const games = readdirSync('.', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !ignored.includes(entry.name) && existsSync(`${entry.name}/index.html`))
  .map((entry) => `${entry.name}/index.html`);

export default defineConfig({
  appType: 'mpa',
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
});
