import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'prompt',
    injectRegister: false,
    manifest: {
      name: 'PixelFit Studio', short_name: 'PixelFit', description: 'Private image editing tools that run in your browser.',
      start_url: '/', scope: '/', display: 'standalone', background_color: '#fafbfe', theme_color: '#4f46e5',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest}'],
      globIgnores: ['**/ai/**', '**/ocr/**', '**/icons/**', '**/manifest.webmanifest'],
      maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
      navigateFallback: '/index.html',
      navigateFallbackDenylist: [/^\/offline\.html$/],
      cleanupOutdatedCaches: true,
      runtimeCaching: [{
        urlPattern: ({ url, request }) => request.method === 'GET' && url.origin === self.location.origin && (url.pathname.startsWith('/ai/') || url.pathname.startsWith('/ocr/')),
        handler: 'CacheFirst',
        options: { cacheName: 'pixelfit-ai-v1', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 8, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true } },
      }],
    },
  })],
})
