import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command, isPreview }) => {
  const base = command === 'serve' && !isPreview ? '/' : '/gluten-free-helper/';
  return {
    base,
    plugins: [VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        id: base, start_url: base, scope: base,
        name: 'Безглютеновая кухня', short_name: 'Кухня без глютена', lang: 'ru',
        description: 'Рецепты по продуктам, покупки и готовка по шагам',
        theme_color: '#FDF8EF', background_color: '#FDF8EF', display: 'standalone',
        icons: [
          { src: 'icons/kitchen-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/kitchen-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,webp,woff2,png,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true
      }
    })]
  };
});
