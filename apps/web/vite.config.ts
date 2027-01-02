import { createHash } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// GitHub gibt APP_VERSION und APP_COMMIT vor. Ohne sie bleibt der Bau auf jedem Rechner gleich.
const version = {
  version: process.env.APP_VERSION || `${pkg.version}-lokal`,
  commit: (process.env.APP_COMMIT ?? '').slice(0, 7),
  date: process.env.APP_VERSION ? new Date().toISOString().slice(0, 10) : '',
}
/** Kennung jedes Comic-Bilds aus seinem Inhalt. Sie hängt an der Adresse, damit ein geändertes Bild neu geladen wird. */
const bilder = Object.fromEntries(
  globSync('comics/**/*.{webp,png}', { cwd: 'public' })
    .map((f) => f.replaceAll('\\', '/'))
    .sort()
    .map((f) => [
      f,
      createHash('sha256')
        .update(readFileSync(`public/${f}`))
        .digest('hex')
        .slice(0, 8),
    ]),
)
export default defineConfig(({ mode }) => ({
  base: mode === 'demo' ? './' : '/',
  test: { include: ['src/**/*.test.ts'] },
  build: {
    outDir: mode === 'demo' ? 'dist-demo' : 'dist',
    chunkSizeWarningLimit: 1500,
    // Was sich selten ändert, liegt in eigenen Dateien. Ein Update lädt dann nur den geänderten Code.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'libs', test: /node_modules/ },
            {
              debugName: 'daten',
              name: (id: string) => /data\/(grammar|chars|audio|chats|tests)\.json$/.exec(id)?.[1] ?? null,
            },
          ],
        },
      },
    },
  },
  define: { __BILDER__: JSON.stringify(bilder) },
  plugins: [
    react(),
    {
      // Die Nummer steht im HTML und nicht im Code, sonst hätte jede Version neue Code-Dateien.
      name: 'version',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { name: 'version', content: JSON.stringify(version) },
          injectTo: 'head' as const,
        },
      ],
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(version) })
      },
    },
    mode !== 'demo' &&
      VitePWA({
        registerType: 'autoUpdate',
        useCredentials: true, // das Manifest liegt hinter der Anmeldung
        includeAssets: ['favicon.ico', 'icon-180.png'],
        workbox: {
          globPatterns: ['**/*.{js,css,html,woff2,png,webp,csv}'],
          globIgnores: ['strokes/**', 'audio/**', 'comics/**'],
          // Comics holt services/offline.ts nach dem Start. So halten sie Installation und Updates nicht auf.
          // Aufnahmen und Strichfolgen bleiben nach dem ersten Mal auf dem Gerät.
          runtimeCaching: [
            {
              urlPattern: /\/comics\/.*\.(webp|png)(\?.*)?$/,
              handler: 'CacheFirst',
              options: { cacheName: 'comics', cacheableResponse: { statuses: [200] } },
            },
            {
              urlPattern: /\/audio\/.*\.mp3$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'audio',
                rangeRequests: true,
                cacheableResponse: { statuses: [200] },
                expiration: { maxEntries: 3000 },
              },
            },
            {
              urlPattern: /\/strokes\/\d+\.json$/,
              handler: 'CacheFirst',
              options: { cacheName: 'strokes', cacheableResponse: { statuses: [200] } },
            },
          ],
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
