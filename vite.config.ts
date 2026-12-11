import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'SK Express Desk — Brgy. San Teodoro',
        short_name: 'SK Desk',
        description: 'Offline document desk for the Office of the Sangguniang Kabataan',
        theme_color: '#0f2744',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        // PNGs are what Chrome/Edge check for the install prompt; the rounded icon is not maskable-safe, so purpose stays 'any'
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // .mjs = the pdf.js worker; it is ~1 MB so the default 2 MB cap is raised for safety
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  test: { environment: 'node' },
});
