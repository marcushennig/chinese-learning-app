import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig(({ mode }) => ({
  base: mode === 'demo' ? './' : '/',
  test: { include: ['src/**/*.test.ts'] },
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist', chunkSizeWarningLimit: 1500 },
  plugins: [
    react(),
    mode !== 'demo' &&
      VitePWA({
        registerType: 'autoUpdate',
        useCredentials: true, // das Manifest liegt hinter der Anmeldung
        includeAssets: ['icon-180.png'],
        workbox: {
          globPatterns: ['**/*.{js,css,html,woff2,png,csv}'],
          maximumFileSizeToCacheInBytes: 8_000_000,
          navigateFallbackDenylist: [/^\/\.auth/, /^\/api/, /^\/login/, /^\/logout/],
        },
        manifest: {
          name: 'Hanzi',
          short_name: 'Hanzi',
          description: 'Chinesisch lesen und tippen',
          lang: 'de',
          display: 'standalone',
          start_url: '/',
          background_color: '#11171B',
          theme_color: '#11171B',
          icons: [192, 512].map((s) => ({
            src: `/icon-${s}.png`,
            sizes: `${s}x${s}`,
            type: 'image/png',
            purpose: 'any maskable' as const,
          })),
        },
      }),
  ],
}))
