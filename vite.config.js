import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * PWA build step (no extra deps):
 *  - writes every hashed asset into dist/sw.js so the whole app (all views) is
 *    cached on install and works offline from the first visit;
 *  - derives the SW version from the asset list, so each deploy purges old caches
 *    without bumping anything by hand;
 *  - preloads the self-hosted font so text doesn't flash.
 */
function pwaBuild() {
  let outDir = 'dist'
  let assets = []
  return {
    name: 'phi-pwa-build',
    apply: 'build',
    configResolved(cfg) { outDir = cfg.build.outDir },
    generateBundle(_, bundle) {
      assets = Object.keys(bundle)
        .filter((f) => f.startsWith('assets/') && !f.endsWith('.map'))
        .map((f) => `/${f}`)
        .sort()
    },
    transformIndexHtml: {
      order: 'post',
      handler(_, ctx) {
        const font = Object.keys(ctx.bundle ?? {}).find((f) => f.endsWith('.woff2'))
        return font
          ? [{ tag: 'link', attrs: { rel: 'preload', href: `/${font}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' }]
          : []
      },
    },
    closeBundle() {
      const file = resolve(outDir, 'sw.js')
      const version = createHash('sha1').update(assets.join('|')).digest('hex').slice(0, 10)
      const src = readFileSync(file, 'utf8')
        .replace("'__BUILD_VERSION__'", JSON.stringify(version))
        .replace('/*__PRECACHE__*/[]', JSON.stringify(assets))
      writeFileSync(file, src)
    },
  }
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), pwaBuild()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // Firestore alone is ~450 kB minified; it's split, cached forever and precached by the SW
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'firebase-auth': ['firebase/app', 'firebase/auth'],
          'firebase-firestore': ['firebase/firestore'],
          'vue-core': ['vue', 'vue-router', 'pinia'],
          'icons': ['lucide-vue-next'],
        },
      },
    },
  },
})
