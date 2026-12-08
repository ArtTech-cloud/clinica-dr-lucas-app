import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Base relativa para o build funcionar em qualquer hospedagem estática ou subpasta.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    // Service worker: guarda o app no aparelho para abrir rápido e sem internet,
    // e atualiza sozinho quando uma versão nova é publicada.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      // O manifesto continua em public/manifest.webmanifest.
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg,svg,woff,woff2,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Nunca guarda respostas da nuvem (dados e fotos dos pacientes) no cache do service worker.
        navigateFallbackDenylist: [/^\/__/],
      },
    }),
  ],
});
