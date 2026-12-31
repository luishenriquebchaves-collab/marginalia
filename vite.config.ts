import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './', // funciona em qualquer endereço, inclusive usuario.github.io/nome
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // nunca recarrega sozinho no meio de uma sessão
      includeAssets: ['apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg}'], cleanupOutdatedCaches: true },
      manifest: {
        name: 'Marginália',
        short_name: 'Marginália',
        description: 'Inglês a partir do que eu gosto de ler',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        background_color: '#f3f5f2',
        theme_color: '#f3f5f2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node', setupFiles: ['tests/setup.ts'], include: ['tests/**/*.test.ts'] },
})
