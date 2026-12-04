import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { buildPrecacheList } from './src/pwa/precache'

/** Emits sw-manifest.json listing every build output file for the service worker. */
function precacheManifestPlugin(): Plugin {
  return {
    name: 'ghostline-precache-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const list = buildPrecacheList(Object.keys(bundle))
      this.emitFile({ type: 'asset', fileName: 'sw-manifest.json', source: JSON.stringify(list, null, 2) })
    },
  }
}

export default defineConfig({
  plugins: [react(), precacheManifestPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/reactflow') || id.includes('node_modules/@reactflow')) return 'vendor-reactflow'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react'
          return undefined
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './tests/setup.ts',
    css: { include: [/index\.css/] },
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx', 'tests/properties/**/*.test.ts'],
  },
})

