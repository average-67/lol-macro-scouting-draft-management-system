/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  build: { license: { fileName: 'licences.txt' } }, // the libraries in the bundle
  server: { proxy: { '/api': 'http://localhost:8100', '/logos': 'http://localhost:8100' } }, // the local API (uv run lol-draft serve)
  test: {
    environment: 'jsdom',
    // one jsdom per worker: 6 s in place of 54 s, and each file still runs on its own
    pool: 'vmThreads',
    globals: true,
    exclude: ['e2e/**', 'node_modules/**'],
  },
})
