import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import path from 'path'
import { buildPrecacheList, REQUIRED_SHELL_FILES } from './src/pwa/precache'

/** Embeds the shell manifest in the worker so each release installs its own cache. */
function precacheManifestPlugin(): Plugin {
  return {
    name: 'ghostline-precache-manifest',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const worker = readFileSync(path.resolve(__dirname, 'src/pwa/sw.js'), 'utf8')
        const shellFiles = REQUIRED_SHELL_FILES.map((url) => {
          const file = bundle[url.slice(1)]
          return file?.type === 'asset'
            ? String(file.source)
            : readFileSync(path.resolve(__dirname, `public${url}`), 'utf8')
        })
        const manifest = JSON.stringify(buildPrecacheList(Object.keys(bundle), [worker, ...shellFiles]), null, 2)
        this.emitFile({ type: 'asset', fileName: 'sw-manifest.json', source: manifest })
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const PRECACHE = ${manifest}\n${worker}` })
      },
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

